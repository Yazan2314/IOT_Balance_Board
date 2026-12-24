"""The addresses of the server, with simulated data. No board, no Firebase, nothing is saved.
Run from the repository root: python -m unittest discover -s tests"""
import json, subprocess, sys, time, unittest
from http.client import HTTPConnection
from pathlib import Path

SERVER = Path(__file__).resolve().parents[1] / "live_demo" / "server.py"
PORT = 8797


def ask(method, path, data=None):
    c = HTTPConnection("127.0.0.1", PORT, timeout=10)
    c.request(method, path, None if data is None else json.dumps(data), {"Content-Type": "application/json"} if data is not None else {})
    r = c.getresponse()
    return r.status, r.getheader("Location"), r.read().decode()


class Addresses(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = subprocess.Popen([sys.executable, str(SERVER), "--fake", "--port", str(PORT)], stdout=subprocess.DEVNULL)
        for _ in range(50):                      # wait until it answers
            try:
                ask("GET", "/data")
                return
            except OSError:
                time.sleep(0.1)

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait()

    def test_old_addresses_move_to_the_app(self):
        for old, new in {"/": "/app", "/therapist": "/app/therapist", "/patient": "/app/patient",
                         "/report?patient=1&date=2026-12-22": "/app/summary?patient=1&date=2026-12-22"}.items():
            self.assertEqual(ask("GET", old)[:2], (302, new))

    def test_technical_pages_say_that_they_are_old(self):
        for path in ("/live", "/voice", "/check", "/test", "/game", "/game3d", "/3d", "/stand", "/cloud-history"):
            status, _, page = ask("GET", path)
            self.assertEqual(status, 200)
            self.assertIn("Old technical page", page)
            self.assertNotIn('href="/"', page)           # "live numbers" on these pages opens Live Data

    def test_the_list_of_patients_shows_the_last_exercise(self):
        patients = json.loads(ask("GET", "/api/patients")[2])["patients"]
        one = next(p for p in patients if p["name"] == "Example 1")
        self.assertGreater(one["week"], 0)
        self.assertRegex(one["last"], r"^\d{4}-\d\d-\d\d$")

    def test_head_never_starts_something(self):
        self.assertEqual(ask("HEAD", "/test/start")[0], 405)
        self.assertEqual(json.loads(ask("GET", "/test/status")[2])["state"], "idle")

    def test_two_patient_screens(self):
        """Only the one that was used last counts, so an exercise is never done and saved twice."""
        def screen(used, page):
            return json.loads(ask("POST", "/api/patient-screen", {"used": used, "live": {"page": page}})[2])["other"]
        self.assertFalse(screen(1, "test"))
        self.assertFalse(screen(2, "game"))              # opened later
        self.assertTrue(screen(1, "test"))               # the first one must be quiet
        self.assertEqual(json.loads(ask("GET", "/api/state")[2])["live"]["page"], "game")
        self.assertFalse(screen(3, "voice"))             # somebody chose an exercise on the first one

    def test_a_second_server_does_not_start(self):
        done = subprocess.run([sys.executable, str(SERVER), "--fake", "--port", str(PORT)], capture_output=True, text=True, timeout=10)
        self.assertIn("already running", done.stdout)

    def test_a_new_patient_of_the_therapist_does_not_become_active(self):
        before = json.loads(ask("GET", "/api/state")[2])["active"]
        new = json.loads(ask("POST", "/api/patient/add", {"name": "Test A", "select": False})[2])["id"]
        self.assertEqual(json.loads(ask("GET", "/api/state")[2])["active"], before)
        self.assertIn(new, [p["id"] for p in json.loads(ask("GET", "/api/patients")[2])["patients"]])
        self.assertIn("already exists", ask("POST", "/api/patient/add", {"name": " test a "})[2])
        self.assertEqual(json.loads(ask("POST", "/api/patient/add", {"name": "Test B"})[2])["id"],
                         json.loads(ask("GET", "/api/state")[2])["active"])      # on the patient screen it does


if __name__ == "__main__":
    unittest.main()
