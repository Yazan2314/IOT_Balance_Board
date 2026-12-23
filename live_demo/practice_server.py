"""Physio Board, server of the supervised practice pages (the main app uses server.py).
Run with --fake for a local demonstration or --bench for the old engineering tools."""
import json, math, random, re, sys, threading, time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from practice.page import build_page

FAKE = "--fake" in sys.argv
BENCH = "--bench" in sys.argv
if not FAKE and __name__ == "__main__":
    import serial

PORT_NAME = "COM4"    # fallback only: find_port() picks the ESP32's USB chip (CP210x) by itself


def find_port():
    """The COM number changes with the USB socket, so look for the CP210x chip of the ESP32."""
    from serial.tools import list_ports
    for p in list_ports.comports():
        if "CP210" in (p.description or "") or p.vid == 0x10C4:
            return p.device
    return PORT_NAME
HERE = Path(__file__).parent
# ---------- Firebase connection ----------
FIREBASE_KEY = (
    Path.home()
    / "AppData" / "Local" / "PhysioBoard"
    / "firebase-service-account.json"
)

firebase_db = None

def connect_cloud():
    global firebase_db, firestore
    import firebase_admin
    from firebase_admin import credentials, firestore
    firebase_cred = credentials.Certificate(str(FIREBASE_KEY))
    firebase_app = firebase_admin.initialize_app(firebase_cred)
    firebase_db = firestore.client(firebase_app)
    print(f"[Firebase] Connected to project: {firebase_app.project_id}")


if BENCH and not FAKE:
    try:
        connect_cloud()
    except Exception as e:
        print(f"[Firebase] Cloud uploads disabled. {e}")

CAL = HERE / "cal.json"          # only stores the board size now
NAMES = ["FL", "FR", "BL", "BR"]
SWAY_WINDOW = 10.0    # seconds of CoP used for sway numbers
# ---------- settings: distance between cell centres (mm) ----------
cfg = {"width_mm": 640.0, "length_mm": 230.0}   # width = left-right, length = front-back
if CAL.exists():
    old = json.loads(CAL.read_text())
    cfg.update({k: v for k, v in old.items() if k in cfg})


def save_cfg():
    if not FAKE:
        CAL.write_text(json.dumps(cfg, indent=1))


cells = [{"raw": None, "zero": None, "status": "waiting"} for _ in range(4)]
link = {"status": "connecting", "t": 0.0}
cop_hist = deque()     # (t, x_mm, y_mm)
cmd = []
lock = threading.Lock()

# The screen needs a position, a new sample ID and a way to notice even a short
# interruption between polls. Publish them together so frames cannot mix.
frame = {"sample": 0, "at": None, "breaks": 0, "on": False, "ok": False, "point": None}
frame_lock = threading.Lock()


def publish(r=None):
    now = time.monotonic()
    with frame_lock:
        good = r is not None and r["total"] is not None
        on = good and r["on_board"]
        if not on or (frame["at"] is not None and now - frame["at"] > 0.55):
            frame["breaks"] += 1
        frame.update(sample=frame["sample"] + 1, at=now, on=on, ok=good,
                     point=r["cop"] if on else None)


def practice_frame():
    with frame_lock:
        result = frame.copy()
    at = result["at"]
    result["at"] = round(at * 1000) if at is not None else 0
    result["age"] = int((time.monotonic() - at) * 1000) if at is not None else 9999
    return result


SEG = re.compile(r"(\d) (FL|FR|BL|BR): (.*?)(?=\s{3}|$)")
RAW = re.compile(r"(-?\d+) \(raw (-?\d+)\)")


def parse_line(line):
    parts = SEG.findall(line.strip())
    if not parts:  # boot messages
        return
    if [(n, name) for n, name, _ in parts] != list(zip("1234", NAMES)):
        publish()
        return
    for c, (_, _, value) in zip(cells, parts):
        match = RAW.fullmatch(value)
        if match and -8388608 < int(match[2]) < 8388607:
            c["raw"] = int(match[2])
            if c["zero"] is None:
                # The firmware already zeroed at boot. Attaching USB later
                # must not silently count a loaded deck as empty.
                c["zero"] = c["raw"] - int(match[1])
            c["status"] = "ok"
        else:
            c["status"] = "FULL SCALE" if "FULL SCALE" in value else "NO SIGNAL"
    link["status"], link["t"] = "ok", time.time()
    if all(c["status"] == "ok" for c in cells):
        auto_zero()
    publish(compute())
    if BENCH:
        add_cop_sample()


# ---------- math (no calibration: load is in HX711 counts) ----------
ON_BOARD = 30000      # total counts above this = someone is on the board (about a few kg)
ZERO_FOLLOW = 0.05    # how fast the zero follows slow drift while the board is empty


def cell_load(i):
    """Load on one corner in counts. abs(): some cells count down when pressed."""
    c = cells[i]
    if c["status"] != "ok" or c["raw"] is None:
        return None
    return abs(c["raw"] - c["zero"])


def auto_zero():
    """Nobody on the board -> slowly move each zero to the current reading (removes drift)."""
    if compute()["on_board"]:
        return
    for c in cells:
        if c["status"] == "ok" and c["raw"] is not None:
            c["zero"] += (c["raw"] - c["zero"]) * ZERO_FOLLOW


def compute():
    load = [cell_load(i) for i in range(4)]
    out = {"load": load, "total": None, "left_pct": None, "front_pct": None,
           "cop": None, "on_board": False}
    if any(v is None for v in load):
        return out
    fl, fr, bl, br = load
    total = fl + fr + bl + br
    out["total"] = total
    if total < ON_BOARD:
        return out
    out["on_board"] = True
    W, L = cfg["width_mm"], cfg["length_mm"]
    out["left_pct"] = 100 * (fl + bl) / total
    out["front_pct"] = 100 * (fl + fr) / total
    out["cop"] = [(W / 2) * ((fr + br) - (fl + bl)) / total,
                  (L / 2) * ((fl + fr) - (bl + br)) / total]
    return out


def add_cop_sample():
    r = compute()
    now = time.time()
    with lock:
        test_sample(now, r)
        if r["cop"]:
            cop_hist.append((now, *r["cop"]))
        while cop_hist and now - cop_hist[0][0] > SWAY_WINDOW:
            cop_hist.popleft()


def sway():
    with lock:
        h = list(cop_hist)
    return sway_numbers(h)


def sway_numbers(h):
    """Sway numbers from a list of (time, x_mm, y_mm)."""
    if len(h) < 5:
        return None
    path = sum(math.dist(a[1:], b[1:]) for a, b in zip(h, h[1:]))
    dur = h[-1][0] - h[0][0] or 1
    n = len(h)
    mx = sum(p[1] for p in h) / n
    my = sum(p[2] for p in h) / n
    sxx = sum((p[1] - mx) ** 2 for p in h) / n
    syy = sum((p[2] - my) ** 2 for p in h) / n
    sxy = sum((p[1] - mx) * (p[2] - my) for p in h) / n
    det = max(sxx * syy - sxy * sxy, 0)
    area = math.pi * 5.991 * math.sqrt(det)          # 95% confidence ellipse, mm^2
    return {"path_mm": path, "speed_mm_s": path / dur, "area_mm2": area,
            "seconds": dur, "trail": [[round(p[1], 1), round(p[2], 1)] for p in h]}


# ---------- 30-second balance test ----------
READY_S = 3           # time to stand still before recording starts
TEST_S = 30           # recording time
MAX_GAP_S = 1.5       # no data for longer than this = test is not valid
RESULTS = HERE / "results.json"      # health data: stays on this PC (in .gitignore)
results = json.loads(RESULTS.read_text()) if BENCH and RESULTS.exists() else []
test = {"state": "idle", "reason": "", "t0": 0.0, "last": 0.0, "rows": []}   # idle/ready/running/done/stopped


def test_start():
    if time.time() - link["t"] > MAX_GAP_S or any(c["status"] != "ok" for c in cells):
        return "No good data from the board. Check the cable and the 4 cells."
    if not compute()["on_board"]:
        return "Stand on the board first."
    with lock:
        if test["state"] in ("ready", "running"):
            return "A test is already running."
        now = time.time()
        test.update(state="ready", reason="", t0=now, last=now, rows=[])
    return ""


def test_stop(reason):
    test.update(state="stopped", reason=reason, rows=[])


def test_sample(now, r):
    """Called for every new measurement (lock is held)."""
    if test["state"] not in ("ready", "running"):
        return
    if now - test["last"] > MAX_GAP_S:
        return test_stop("The board stopped sending data.")
    test["last"] = now
    if r["total"] is None:
        return test_stop("A load cell lost its signal.")
    if not r["on_board"]:
        return test_stop("You stepped off the board.")
    t = now - test["t0"] - READY_S
    if t < 0:
        return
    if t < TEST_S:
        test["state"] = "running"
        test["rows"].append((now, *r["cop"], r["left_pct"], r["front_pct"]))
        return
    test_finish()

def upload_result_to_firebase(result):
    if firebase_db is None:
        return

    try:
        cloud_result = dict(result)

        # Firestore Standard does not support nested arrays.
        # Convert [[x, y], ...] into [{"x": x, "y": y}, ...].
        cloud_result["trail"] = [
            {"x": point[0], "y": point[1]}
            for point in result.get("trail", [])
        ]

        doc_ref = firebase_db.collection("test_results").document()
        doc_ref.set(cloud_result)

        print(f"[Firebase] Uploaded test result: {doc_ref.id}")

    except Exception as e:
        print(f"[Firebase] Upload failed: {e}")
def test_finish():
    rows = test["rows"]
    s = sway_numbers([row[:3] for row in rows])
    if s is None:
        return test_stop("Not enough measurements.")
    n = len(rows)
    results.append({
        "time": time.strftime("%Y-%m-%d %H:%M"),
        "left_pct": round(sum(r[3] for r in rows) / n, 1),
        "front_pct": round(sum(r[4] for r in rows) / n, 1),
        "speed_mm_s": round(s["speed_mm_s"], 1),
        "area_mm2": round(s["area_mm2"]),
        "path_mm": round(s["path_mm"]),
        "rate_hz": round((n - 1) / s["seconds"], 1),     # real measurements per second
        "trail": s["trail"]})
    RESULTS.write_text(json.dumps(results))

    # Upload in the background so the test interface is not blocked.
    threading.Thread(
        target=upload_result_to_firebase,
        args=(results[-1].copy(),),
        daemon=True
    ).start()

    test.update(state="done", rows=[])


def test_status():
    with lock:
        now = time.time()
        if test["state"] in ("ready", "running") and now - test["last"] > MAX_GAP_S:
            test_stop("The board stopped sending data.")
        t = now - test["t0"] - READY_S
        left = -t if test["state"] == "ready" else TEST_S - t
        # the drawing is only needed for the newest result
        old = [{k: v for k, v in r.items() if k != "trail"} for r in results]
        return {"state": test["state"], "reason": test["reason"], "left": max(0, left),
                "results": old, "trail": results[-1]["trail"] if results else [],
                "on_board": compute()["on_board"], "cfg": cfg,
                "cells_ok": all(c["status"] == "ok" for c in cells), "fake": FAKE,
                "age": now - link["t"]}


# ---------- serial readers ----------
def reader():
    while True:
        ser = serial.Serial()
        try:
            ser.port, ser.baudrate, ser.timeout = find_port(), 115200, 1
            ser.dtr = False
            ser.rts = False
            ser.open()
            for c in cells:
                c["zero"] = None
            link["status"] = "ok"
            while True:
                if cmd:
                    ser.write(cmd.pop().encode())
                parse_line(ser.readline().decode(errors="ignore"))
        except Exception as e:
            publish()
            link["status"] = f"serial error: {e}"
            time.sleep(1)
        finally:
            if ser.is_open:
                ser.close()


def fake_reader():
    """Simulated 70 kg person, a bit more weight on the right leg, slow sway."""
    rest = [1540000, 1210000, 980000, 1330000]
    per_kg = [21000, 20500, 21500, 20800]
    t0 = time.time()
    while True:
        t = time.time() - t0
        on = (t % 60) > 4                        # steps off for 4 s every 60 s
        x = 0.25 + 0.15 * math.sin(t * 0.7) + random.gauss(0, 0.02)   # -1 left .. +1 right
        y = 0.1 * math.sin(t * 1.1) + random.gauss(0, 0.02)          # -1 back .. +1 front
        if not BENCH:
            # A centred load. Demo controls move the marker in the browser.
            x, y, on = 0, 0, True
            per_kg = [21000] * 4
        w = 70 if on else 0
        share = [(1 - x) * (1 + y), (1 + x) * (1 + y), (1 - x) * (1 - y), (1 + x) * (1 - y)]
        parts = []
        for i in range(4):
            kg = w * share[i] / 4
            raw = int(rest[i] + kg * per_kg[i] + random.gauss(0, 150))
            parts.append(f"{i+1} {NAMES[i]}: {raw - rest[i]} (raw {raw})")
        parse_line("   ".join(parts))
        time.sleep(0.1)


# ---------- web ----------
class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, body, ctype="application/json"):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if not BENCH:
            if u.path in ("/", "/patient", "/therapist"):
                self.send(self.server.practice_page, "text/html; charset=utf-8")
            elif u.path == "/practice-data":
                self.send(practice_frame())
            elif u.path == "/favicon.ico":
                self.send_response(204)
                self.end_headers()
            else:
                self.send_error(404)
            return
        if u.path == "/api/cloud-history":
            if firebase_db is None:
                self.send({"error": "Firebase is not connected."})
                return

            try:
                docs = (
                    firebase_db.collection("test_results")
                    .order_by("time", direction=firestore.Query.DESCENDING)
                    .stream()
                )

                cloud_results = []
                for doc in docs:
                    result = doc.to_dict() or {}
                    result["id"] = doc.id
                    cloud_results.append(result)

                self.send({"results": cloud_results})

            except Exception as e:
                print(f"[Firebase] Cloud history read failed: {e}")
                self.send({"error": "Could not load cloud history from Firebase."})

        elif u.path == "/data":
            r = compute()
            r.update(cells=cells, link=link, age=time.time() - link["t"], cfg=cfg,
                     sway=sway(), fake=FAKE)
            self.send(r)
        elif u.path == "/size":                       # ?w=mm&l=mm  distance between cell centres
            cfg["width_mm"], cfg["length_mm"] = float(q["w"]), float(q["l"])
            save_cfg()
            cop_hist.clear()
            self.send({"ok": True})
        elif u.path == "/check":                      # balance check: eyes open + closed (main feature)
            self.send((HERE / "check.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path == "/tare":                       # set zero: the board must be empty
            busy = test["state"] in ("ready", "running")
            if not busy:
                for c in cells:
                    c["zero"] = c["raw"]
                cop_hist.clear()
            self.send({"error": "Wait until the test is finished." if busy else ""})
        elif u.path == "/test":                       # 30-second balance test (short version)
            self.send((HERE / "test.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path == "/cloud-history":
            self.send((HERE / "cloud_history.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path == "/test/start":
            self.send({"error": test_start()})
        elif u.path == "/test/status":
            self.send(test_status())
        elif u.path == "/game":
            self.send((HERE / "game.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path == "/stand":
            self.send((HERE / "stand.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path == "/game3d":
            self.send((HERE / "game3d.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path == "/3d":
            self.send((HERE / "board3d.html").read_bytes(), "text/html; charset=utf-8")
        else:                                         # live numbers. Go Back belongs to the main app; here: links to the old tools
            tools = " ".join(f'<a class="back" href="{p}">{p[1:]}</a>' for p in ("/check", "/test", "/game", "/cloud-history"))
            page = (HERE / "index.html").read_text(encoding="utf-8")
            self.send(re.sub(r'<a class="back".*?</a>', tools, page, count=1).encode(), "text/html; charset=utf-8")


def make_server(port=8765):
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.practice_page = build_page(FAKE).encode()
    return server


if __name__ == "__main__":
    server = make_server()
    threading.Thread(target=fake_reader if FAKE else reader, daemon=True).start()
    print("Open http://localhost:8765" + ("   (simulation)" if FAKE else ""))
    server.serve_forever()
