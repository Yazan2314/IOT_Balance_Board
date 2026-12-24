"""Patients, results, notes, goals and weekly progress.

Everything is saved first in one file on this PC (clinic.json), so the app works without internet.
When Firebase is connected, every change is also copied to the cloud.
This file has no board code and no web code, so it can be tested alone (tests/test_store.py).
"""
import json, threading, time, uuid
from datetime import date, timedelta
from pathlib import Path

# What the therapist may choose. The first value of each list is not special: see DEFAULTS.
CHOICES = {
    "game": {"size": [0.18, 0.13, 0.09],        # radius of the circle (1 = half of the board)
             "wait": [15, 10, 6],               # speed: seconds to reach each circle
             "time": [30, 60, 90],              # seconds
             "hold": [1, 1.5, 2.5]},            # seconds to stay in the circle
    "voice": {"zone": [30, 20, 12],             # radius of the target zone in mm
              "time": [30, 60, 120]}}           # seconds
DEFAULTS = {"game": {"size": 0.13, "wait": 10, "time": 60, "hold": 1.5},
            "voice": {"zone": 20, "time": 60}}
# The numbers that get an average for every week (the 5 cards of the therapist screen)
WEEKLY = {"test": ["steadiness", "speed_mm_s", "area_mm2", "left_leg"],
          "game": ["circles", "reach_left", "reach_right", "reach_front", "reach_back"],
          "voice": ["in_zone", "cues"]}
GOALS = {"sessions": "exercises this week", "steadiness": "steadiness score",
         "circles": "circles in one game"}


def steadiness(speed_mm_s):
    """Score 0-100 from the sway speed. OUR OWN scale, not a medical one:
    5 mm/s or less = 100, and every extra 1 mm/s costs 2 points."""
    return round(max(0, min(100, 100 - 2 * (speed_mm_s - 5))))


def week_start(day):
    """The Sunday of this week."""
    return day - timedelta(days=(day.weekday() + 1) % 7)


def average(values):
    values = [v for v in values if v is not None]
    return round(sum(values) / len(values), 1) if values else None


def weekly(sessions, today, weeks=6):
    """One line per week, oldest first. The last line is this week."""
    newest = {}                    # games are compared only with games of the same difficulty
    for s in sorted(sessions, key=lambda s: s["time"]):
        newest[s["kind"]] = s.get("difficulty")
    out = []
    for back in range(weeks - 1, -1, -1):
        first = week_start(today) - timedelta(days=7 * back)
        days = [(first + timedelta(days=i)).isoformat() for i in range(7)]
        mine = [s for s in sessions if s["time"][:10] in days]

        def values(kind, key):
            return [s["metrics"].get(key) for s in mine
                    if s["kind"] == kind and s.get("difficulty") == newest.get(kind)]
        week = {"week": first.isoformat(), "count": len(mine),
                "days": [sum(s["time"][:10] == d for s in mine) for d in days],      # Sunday to Saturday
                "tests": len(values("test", "steadiness"))}
        for kind, keys in WEEKLY.items():
            for key in keys:
                week[key] = average(values(kind, key))
        out.append(week)
    return out


def goal_progress(goal, sessions, today):
    """How far the patient is this week from the goal."""
    if not goal:
        return None
    first = week_start(today).isoformat()
    mine = [s for s in sessions if s["time"][:10] >= first]
    if goal["kind"] == "sessions":
        now = len(mine)
    else:
        kind, key = {"steadiness": ("test", "steadiness"), "circles": ("game", "circles")}[goal["kind"]]
        now = max([s["metrics"].get(key) or 0 for s in mine if s["kind"] == kind], default=0)
    return {"now": now, "target": goal["target"], "text": GOALS[goal["kind"]],
            "note": goal.get("note", ""), "date": goal["date"], "done": now >= goal["target"]}


class Store:
    def __init__(self, path=None, cloud=None):
        """path=None keeps everything in memory (simulated data must never be saved)."""
        self.path = Path(path) if path else None
        self.cloud = cloud
        self.cloud_error = ""
        self.lock = threading.RLock()
        self.sync_lock = threading.Lock()
        self.data = {"patients": {}, "sessions": {}, "dirty": [], "active": ""}
        if self.path and self.path.exists():
            self.data.update(json.loads(self.path.read_text(encoding="utf-8")))

    # ---------- saving ----------
    def _save(self, item=None):
        if item:
            item["updated"] = time.time()
            if item["id"] not in self.data["dirty"]:
                self.data["dirty"].append(item["id"])       # still has to go to the cloud
        if self.path:                                       # write a copy first: never half a file
            part = self.path.with_suffix(".tmp")
            part.write_text(json.dumps(self.data), encoding="utf-8")
            part.replace(self.path)

    def sync(self, pull=False):
        """Copy the changes to the cloud. pull=True also brings what other PCs saved."""
        if not self.cloud:
            return
        with self.sync_lock:
            try:
                with self.lock:
                    todo = [(i, json.loads(json.dumps(self._find(i)))) for i in self.data["dirty"] if self._find(i)]
                for i, item in todo:
                    self.cloud.put(item)
                    with self.lock:
                        if self._find(i)["updated"] == item["updated"]:     # not changed meanwhile
                            self.data["dirty"].remove(i)
                            self._save()
                if pull:
                    for item in self.cloud.all():
                        with self.lock:
                            mine = self._find(item["id"])
                            if not mine or item["updated"] > mine["updated"]:
                                self.data["sessions" if "kind" in item else "patients"][item["id"]] = item
                    with self.lock:
                        self._save()
                self.cloud_error = ""
            except Exception as e:
                self.cloud_error = f"{type(e).__name__}: {e}"[:200]

    def _find(self, i):
        return self.data["patients"].get(i) or self.data["sessions"].get(i)

    # ---------- patients ----------
    def patients(self):
        with self.lock:
            return sorted((dict(p) for p in self.data["patients"].values()), key=lambda p: p["name"].lower())

    def roster(self, today=None):
        """The list of patients: name, day of the last exercise ("" = none) and number of exercises in this week."""
        first = week_start(today or date.today()).isoformat()
        rows = {p["id"]: {"id": p["id"], "name": p["name"], "last": "", "week": 0} for p in self.patients()}
        with self.lock:
            for s in self.data["sessions"].values():
                row, day = rows.get(s["patient_id"]), s["time"][:10]
                if row:
                    row["last"] = max(row["last"], day)
                    row["week"] += day >= first
        return list(rows.values())

    def patient(self, i):
        with self.lock:
            if i not in self.data["patients"]:
                raise ValueError("Unknown patient.")
            return self.data["patients"][i]

    def add_patient(self, name, select=True):
        """select=False: the patient who is exercising now stays the active one."""
        name = " ".join(str(name).split())[:60]
        with self.lock:
            if not name:
                raise ValueError("Write a name or a code.")
            if any(p["name"].lower() == name.lower() for p in self.data["patients"].values()):
                raise ValueError("This name already exists.")
            p = {"id": uuid.uuid4().hex[:12], "name": name, "goal": None,
                 "difficulty": json.loads(json.dumps(DEFAULTS))}
            self.data["patients"][p["id"]] = p
            if select:
                self.data["active"] = p["id"]
            self._save(p)
            return p

    def select(self, i):
        with self.lock:
            if i:
                self.patient(i)
            self.data["active"] = i
            self._save()

    def active(self):
        with self.lock:
            return self.data["patients"].get(self.data["active"])

    def set_difficulty(self, i, game, values):
        with self.lock:
            p = self.patient(i)
            if game not in CHOICES or set(values) != set(CHOICES[game]) or \
                    any(v not in CHOICES[game][k] for k, v in values.items()):
                raise ValueError("This difficulty is not possible.")
            p["difficulty"][game] = dict(values)
            self._save(p)

    def set_goal(self, i, kind, target, note="", today=None):
        with self.lock:
            p = self.patient(i)
            if not kind:
                p["goal"] = None
            else:
                target = int(target)
                if kind not in GOALS or not 1 <= target <= 100:
                    raise ValueError("The goal must be a number from 1 to 100.")
                p["goal"] = {"kind": kind, "target": target, "note": str(note).strip()[:200],
                             "date": (today or date.today()).isoformat()}
            self._save(p)

    # ---------- results ----------
    def add_session(self, patient_id, kind, metrics, difficulty=None, trail=None, when=None):
        if kind not in ("test", "game", "voice"):
            raise ValueError("Unknown exercise.")
        with self.lock:
            if patient_id:
                self.patient(patient_id)
            numbers = {k: v for k, v in metrics.items()
                       if v is None or (isinstance(v, (int, float)) and not isinstance(v, bool))}
            s = {"id": uuid.uuid4().hex[:12], "patient_id": patient_id or "", "kind": kind,
                 "time": when or time.strftime("%Y-%m-%d %H:%M"), "metrics": numbers,
                 "difficulty": difficulty, "note": "", "trail": trail or []}
            self.data["sessions"][s["id"]] = s
            self._save(s)
            return s

    def set_note(self, i, note):
        with self.lock:
            s = self.data["sessions"].get(i)
            if not s:
                raise ValueError("Unknown result.")
            s["note"] = str(note).strip()[:1000]
            self._save(s)

    def sessions(self, patient_id):
        """All results of one patient, oldest first."""
        with self.lock:
            mine = [dict(s) for s in self.data["sessions"].values() if s["patient_id"] == (patient_id or "")]
        return sorted(mine, key=lambda s: (s["time"], s["updated"]))

    def summary(self, i, today=None):
        """Everything the screens show about one patient, until this day (the report can be for an older day)."""
        today = today or date.today()
        p, mine = self.patient(i), [s for s in self.sessions(i) if s["time"][:10] <= today.isoformat()]
        return {"patient": p, "weeks": weekly(mine, today), "goal": goal_progress(p["goal"], mine, today),
                "sessions": [{k: v for k, v in s.items() if k != "trail"} for s in mine]}


class FirebaseCloud:
    """The copy in Firestore. Tests stay in Yaman's collection `test_results`, so his history page shows them."""
    PLACE = {"test": "test_results", "game": "exercise_results", "voice": "exercise_results"}

    def __init__(self, db):
        self.db = db

    def put(self, item):
        doc = dict(item)
        if "kind" in doc:
            doc.update(doc["metrics"])        # the cloud history page reads the numbers from the top level
            doc["trail"] = [{"x": x, "y": y} for x, y in doc["trail"]]     # Firestore: no list inside a list
        place = self.PLACE[doc["kind"]] if "kind" in doc else "patients"
        self.db.collection(place).document(doc["id"]).set(doc, timeout=15)

    def all(self):
        for place in ("patients", "test_results", "exercise_results"):
            for d in self.db.collection(place).stream(timeout=15):
                doc = d.to_dict() or {}
                if "updated" not in doc:      # old tests from before there were patients
                    continue
                if "kind" in doc:
                    doc["trail"] = [[p["x"], p["y"]] for p in doc.get("trail", [])]
                    doc = {k: doc.get(k) for k in ("id", "patient_id", "kind", "time", "metrics",
                                                   "difficulty", "note", "trail", "updated")}
                yield doc
