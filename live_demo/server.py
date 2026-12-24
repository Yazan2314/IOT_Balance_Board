"""Physio-Board server (4 load cells).
Reads the ESP32 over USB and shows the web app at http://localhost:8765

Run:   double-click start.cmd    (it also installs and builds what is missing)
or:    python server.py          (the real board)
       python server.py --fake   (no board: simulated person. Nothing is saved, nothing goes to the cloud)
       --port 8770               (another port than 8765)
       --open                    (also open the app in the browser)

Start at / : the main menu of the web app (folder web). The old and technical pages are in OLD_PAGES.
"""
import json, math, random, re, socket, sys, threading, time, webbrowser
from collections import deque
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
import serial
import store as clinic

PORT_NAME = "COM4"    # fallback only: find_port() picks the ESP32's USB chip (CP210x) by itself


def find_port():
    """The COM number changes with the USB socket, so look for the CP210x chip of the ESP32."""
    from serial.tools import list_ports
    for p in list_ports.comports():
        if "CP210" in (p.description or "") or p.vid == 0x10C4:
            return p.device
    return PORT_NAME
HERE = Path(__file__).parent
FAKE = "--fake" in sys.argv
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8765


def open_app():
    if "--open" in sys.argv:
        webbrowser.open(f"http://localhost:{PORT}")


# Only one server can use the board. If it is already running, we only open the app.
try:
    socket.create_connection(("127.0.0.1", PORT), 0.5).close()
    print(f"The server is already running: http://localhost:{PORT}")
    open_app()
    sys.exit()
except OSError:
    pass                         # nobody answers: we are the first

# ---------- Firebase connection ----------
FIREBASE_KEY = (
    Path.home()
    / "AppData" / "Local" / "PhysioBoard"
    / "firebase-service-account.json"
)

firebase_db = None

if not FAKE:                     # simulated results must never go to the real database
    try:
        import firebase_admin
        from firebase_admin import credentials, firestore
        firebase_cred = credentials.Certificate(str(FIREBASE_KEY))
        firebase_app = firebase_admin.initialize_app(firebase_cred)
        firebase_db = firestore.client(firebase_app)
        print(f"[Firebase] Connected to project: {firebase_app.project_id}")
    except Exception as e:
        print(f"[Firebase] Not connected, results are saved only on this PC: {e}")

# ---------- patients and results ----------
# clinic.json = health data: stays on this PC (in .gitignore). store.py copies it to Firebase.
db = clinic.Store(None if FAKE else HERE / "clinic.json",
                  clinic.FirebaseCloud(firebase_db) if firebase_db else None)


if FAKE:                         # example patients, only in memory, so "last week" can be shown without a board
    import fake_data
    fake_data.fill(db)


def cloud_sync():
    """Bring the results of the other PCs once, then try every 20 s to send what is still waiting."""
    db.sync(pull=True)
    while True:
        time.sleep(20)
        if db.data["dirty"]:
            db.sync()


def cloud_send():
    threading.Thread(target=db.sync, daemon=True).start()


pull = {"thread": None, "done": 0.0}


def cloud_pull(wait=8, new=False):
    """Bring what the other PCs saved, with the same sync as at the start. The list of patients asks for it.
    Without internet we wait only a few seconds, then the app goes on with the copy on this PC.
    new=True: also when we did it a moment ago."""
    def work():
        db.sync(pull=True)
        if not db.cloud_error:
            pull["done"] = time.time()
    if not db.cloud:
        return "off"
    if not new and time.time() - pull["done"] < 5:                      # just done: do not read everything again
        return "saved"
    if not (pull["thread"] and pull["thread"].is_alive()):  # never two at the same time
        pull["thread"] = threading.Thread(target=work, daemon=True)
        pull["thread"].start()
    pull["thread"].join(wait)
    return "Firebase does not answer." if pull["thread"].is_alive() else db.cloud_error or "saved"


# ---------- the two screens ----------
# The therapist screen gives a command, the patient screen asks for it ~2x per second and does it.
# used = when somebody opened this patient screen or chose an exercise on it. Two are open: only the one used last counts.
screen = {"seen": 0.0, "used": 0, "live": {}, "command": {"id": int(time.time()), "page": "home", "action": "stop"}}

CAL = HERE / "cal.json"          # only stores the board size now
NAMES = ["FL", "FR", "BL", "BR"]
SWAY_WINDOW = 10.0    # seconds of CoP used for sway numbers

# ---------- settings: distance between cell centres (mm) ----------
cfg = {"width_mm": 400.0, "length_mm": 300.0}   # width = left-right, length = front-back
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

SEG = re.compile(r"(\d) (FL|FR|BL|BR): (.*?)(?=\s{3}|$)")
RAW = re.compile(r"raw (-?\d+)")


def parse_line(line):
    found = False
    for m in SEG.finditer(line):
        i = int(m.group(1)) - 1
        if not 0 <= i < 4:
            continue
        found = True
        text, c = m.group(3), cells[i]
        r = RAW.search(text)
        if r:
            c["raw"] = int(r.group(1))
            if c["zero"] is None:
                c["zero"] = c["raw"]
            c["status"] = "ok"
        elif "NO SIGNAL" in text:
            c["status"] = "NO SIGNAL"
        elif "FULL SCALE" in text:
            c["status"] = "FULL SCALE"
    if found:
        link["status"], link["t"] = "ok", time.time()
        auto_zero()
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
FEET_MM = 170         # distance between the feet (see /stand)
test = {"state": "idle", "reason": "", "t0": 0.0, "last": 0.0, "rows": [], "patient": ""}   # idle/ready/running/done/stopped


def test_start():
    if time.time() - link["t"] > MAX_GAP_S or any(c["status"] != "ok" for c in cells):
        return "No good data from the board. Check the cable and the 4 cells."
    if not compute()["on_board"]:
        return "Stand on the board first."
    with lock:
        if test["state"] in ("ready", "running"):
            return "A test is already running."
        now = time.time()
        test.update(state="ready", reason="", t0=now, last=now, rows=[],
                    patient=(db.active() or {"id": ""})["id"])      # the result belongs to this patient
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


def test_finish():
    rows = test["rows"]
    s = sway_numbers([row[:3] for row in rows])
    if s is None:
        return test_stop("Not enough measurements.")
    n = len(rows)
    left_pct = sum(r[3] for r in rows) / n
    # weight on the left leg: the cells are far apart, but the feet only FEET_MM
    left_leg = max(0, min(100, 50 + (left_pct - 50) * cfg["width_mm"] / FEET_MM))
    db.add_session(test["patient"], "test", {
        "steadiness": clinic.steadiness(s["speed_mm_s"]),
        "left_leg": round(left_leg, 1),
        "left_pct": round(left_pct, 1),
        "front_pct": round(sum(r[4] for r in rows) / n, 1),
        "speed_mm_s": round(s["speed_mm_s"], 1),
        "area_mm2": round(s["area_mm2"]),
        "path_mm": round(s["path_mm"]),
        "rate_hz": round((n - 1) / s["seconds"], 1)},    # real measurements per second
        trail=s["trail"])
    cloud_send()                 # in the background, so the test page does not wait
    test.update(state="done", rows=[])


def test_status():
    with lock:
        now = time.time()
        if test["state"] in ("ready", "running") and now - test["last"] > MAX_GAP_S:
            test_stop("The board stopped sending data.")
        t = now - test["t0"] - READY_S
        left = -t if test["state"] == "ready" else TEST_S - t
        # the drawing is only needed for the newest result
        who = db.active()
        mine = [r for r in db.sessions(who["id"] if who else "") if r["kind"] == "test"]
        old = [{"time": r["time"], **r["metrics"]} for r in mine]
        return {"state": test["state"], "reason": test["reason"], "left": max(0, left),
                "results": old, "trail": mine[-1]["trail"] if mine else [],
                "patient": who["name"] if who else "",
                "on_board": compute()["on_board"], "cfg": cfg,
                "cells_ok": all(c["status"] == "ok" for c in cells), "fake": FAKE,
                "age": now - link["t"]}


# ---------- serial readers ----------
def reader():
    while True:
        try:
            ser = serial.Serial()
            ser.port, ser.baudrate, ser.timeout = find_port(), 115200, 1
            ser.dtr = False
            ser.rts = False
            ser.open()
            link["status"] = "ok"
            while True:
                if cmd:
                    ser.write(cmd.pop().encode())
                parse_line(ser.readline().decode(errors="ignore"))
        except Exception as e:
            link["status"] = f"serial error: {e}"
            time.sleep(1)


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
        w = 70 if on else 0
        share = [(1 - x) * (1 + y), (1 + x) * (1 + y), (1 - x) * (1 - y), (1 + x) * (1 - y)]
        parts = []
        for i in range(4):
            kg = w * share[i] / 4
            raw = int(rest[i] + kg * per_kg[i] + random.gauss(0, 150))
            parts.append(f"{i+1} {NAMES[i]}: {raw - rest[i]} (raw {raw})")
        parse_line("   ".join(parts))
        time.sleep(0.2)


# ---------- web ----------
class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, body, ctype="application/json"):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())

    def send_app(self, path):
        """One built file of the new web app. /app/patient -> web/out/patient.html"""
        file = (APP / (path or "index.html")).resolve()
        if not file.suffix:
            file = file.with_suffix(".html")
        part = file.stem.split(".")
        if part[0] == "__next" and len(part) > 2 and not file.exists():   # built on Windows: a.b.c.txt is saved as a.b/c.txt
            file = file.with_name(".".join(part[:2])).joinpath(*part[2:-1], part[-1] + ".txt")
        if not file.is_file() or APP not in file.parents:          # never a file outside of web/out
            return self.send_error(404, "Not found. Was the app built? See README")
        self.send(file.read_bytes(), APP_TYPES.get(file.suffix, "application/octet-stream"))

    def send_old(self, name):
        """An old or technical page. The line on top says that it is not a part of the app.
        We add it here and not in the files, because the ESP32 uses some of the same files."""
        line = ('<div style="height:40px"><p style="position:absolute;top:0;right:0;z-index:9999;margin:0;padding:10px 16px;background:#0c2b24;'
                'color:#fff;font:16px/20px sans-serif">Old technical page. <a href="/app" style="color:#dce78a">Go to the main menu</a></p></div>')
        page = (HERE / name).read_text(encoding="utf-8").replace('href="/"', 'href="/app/live-data"')     # their link to the live numbers
        self.send(re.sub(r"<body[^>]*>", lambda m: m.group() + line, page, count=1).encode(), "text/html; charset=utf-8")

    def move(self, to):
        """The browser goes to another address."""
        self.send_response(302)
        self.send_header("Location", to)
        self.end_headers()

    def do_HEAD(self):
        """The app asks if a page exists, without its text. Only for /app: HEAD must never start a test or set zero."""
        if self.path.startswith("/app"):
            self.do_GET()
        else:
            self.send_error(405)

    def do_POST(self):
        # Only our own pages can send JSON, so another website cannot change the results.
        size = int(self.headers.get("Content-Length") or 0)
        if self.headers.get("Content-Type") != "application/json" or size > 100000:
            return self.send_error(400)
        try:
            self.send({"error": "", **do_api(self.path, json.loads(self.rfile.read(size)))})
        except ValueError as e:                       # also: broken JSON
            self.send({"error": str(e)})
        except (KeyError, TypeError):
            self.send({"error": "Something is missing in the request."})

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path in MOVED:
            self.move(MOVED[u.path] + ("?" + u.query if u.query else ""))
        elif u.path in OLD_PAGES:
            self.send_old(OLD_PAGES[u.path])
        elif u.path == "/lexend.woff2":               # the font of the app, for the old live page
            self.send((HERE / "lexend.woff2").read_bytes(), "font/woff2")
        elif u.path == "/app" or u.path.startswith("/app/"):       # the new web app (folder web, after `npm run build`)
            self.send_app(unquote(u.path[5:]))
        elif u.path in ("/cues.js", "/common.js", "/words.js"):
            self.send((HERE / u.path[1:]).read_bytes(), "text/javascript; charset=utf-8")
        elif u.path == "/style.css":
            self.send((HERE / "style.css").read_bytes(), "text/css; charset=utf-8")
        elif u.path == "/api/state":                  # what the therapist screen shows all the time
            who = db.active()
            self.send({"patients": [{"id": p["id"], "name": p["name"]} for p in db.patients()],
                       "active": who["id"] if who else "", "choices": clinic.CHOICES, "goals": clinic.GOALS,
                       "live": screen["live"], "screen_open": time.time() - screen["seen"] < 4, "fake": FAKE,
                       "cloud": "off" if not db.cloud else db.cloud_error or
                                ("waiting" if db.data["dirty"] else "saved")})
        elif u.path == "/api/patients":               # the list of patients, first brought from Firebase
            cloud = cloud_pull()
            self.send({"patients": db.roster(), "cloud": cloud, "fake": FAKE})
        elif u.path == "/api/patient":                # ?id=  one patient. &date=2026-12-22: until this day (report)
            try:
                self.send(db.summary(q.get("id", ""), date.fromisoformat(q["date"]) if "date" in q else None))
            except ValueError as e:
                self.send({"error": str(e)})
        elif u.path == "/api/cloud-history":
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
        elif u.path == "/tare":                       # set zero: the board must be empty
            busy = test["state"] in ("ready", "running")
            if not busy:
                for c in cells:
                    c["zero"] = c["raw"]
                cop_hist.clear()
            self.send({"error": "Wait until the test is finished." if busy else ""})
        elif u.path == "/test/start":
            self.send({"error": test_start()})
        elif u.path == "/test/stop":
            with lock:
                if test["state"] in ("ready", "running"):
                    test_stop("Stopped.")
            self.send({"error": ""})
        elif u.path == "/test/status":
            self.send(test_status())
        else:
            self.send_error(404)


APP = (HERE.parent / "web" / "out").resolve()
APP_TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
             ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".ico": "image/x-icon"}
# The app has its own page for these: only one therapist and one patient workflow.
MOVED = {"/": "/app", "/therapist": "/app/therapist", "/patient": "/app/patient", "/report": "/app/summary"}
# Not in the menus of the app, but still useful for the team.
OLD_PAGES = {"/live": "index.html", "/voice": "voice.html", "/check": "check.html", "/test": "test.html", "/game": "game.html", "/game3d": "game3d.html",
             "/3d": "board3d.html", "/stand": "stand.html", "/cloud-history": "cloud_history.html"}


def do_api(path, d):
    """All changes come here (POST). Wrong input raises ValueError, and the page shows its text."""
    if path == "/api/patient-screen":                 # the patient screen: "I am open, this is my state"
        who, used = db.active(), d.get("used", 0)
        other = used < screen["used"] and time.time() - screen["seen"] < 4      # another one was used later and is still open
        if not other:
            screen.update(seen=time.time(), used=used, live=d.get("live") or {})
        return {"command": screen["command"], "active": who["id"] if who else "", "other": other}
    if path == "/api/command":
        if d["page"] not in ("home", "test", "game", "voice") or d["action"] not in ("start", "stop"):
            raise ValueError("Unknown command.")
        screen["command"] = {"id": screen["command"]["id"] + 1, "page": d["page"], "action": d["action"]}
        return {}
    if path == "/api/patient/add":
        cloud_pull(new=True)                          # first look if another PC already has this name
        out = {"id": db.add_patient(d["name"], d.get("select", True))["id"]}
    elif path == "/api/patient/select":
        db.select(d["id"])
        return {}
    elif path == "/api/patient/difficulty":
        out = db.set_difficulty(d["id"], d["game"], d["values"])
    elif path == "/api/patient/goal":
        out = db.set_goal(d["id"], d["kind"], d.get("target", 0), d.get("note", ""))
    elif path == "/api/session/add":                  # result of a game or of the voice exercise
        if d["kind"] == "test":
            raise ValueError("The test is saved by the server.")
        out = {"id": db.add_session(d["patient"], d["kind"], d["metrics"], d["difficulty"])["id"]}
    elif path == "/api/session/note":
        out = db.set_note(d["id"], d["note"])
    else:
        raise ValueError("Unknown address.")
    cloud_send()
    return out or {}


threading.Thread(target=fake_reader if FAKE else reader, daemon=True).start()
if db.cloud:
    threading.Thread(target=cloud_sync, daemon=True).start()
print(f"Open http://localhost:{PORT}" + ("   (FAKE data)" if FAKE else ""))
ThreadingHTTPServer.request_queue_size = 64      # a page asks for many files at once; with the usual 5 some could get lost
server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
open_app()
server.serve_forever()
