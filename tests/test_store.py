"""Tests for live_demo/store.py. No board and no internet needed.
Run from the repo folder:   python -m unittest discover -s tests
"""
import sys, tempfile, unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "live_demo"))
import store

TODAY = date(2026, 12, 22)        # a Tuesday; this week starts on Sunday 2026-12-20


class FakeCloud:
    """Works like Firebase, but in memory. `online=False` = no internet."""
    def __init__(self):
        self.docs, self.online = {}, True

    def put(self, item):
        if not self.online:
            raise ConnectionError("no internet")
        self.docs[item["id"]] = item

    def all(self):
        return list(self.docs.values())


class StoreTest(unittest.TestCase):
    def setUp(self):
        self.s = store.Store()
        self.a = self.s.add_patient("Patient A")["id"]
        self.b = self.s.add_patient("Patient B")["id"]

    def test_results_of_patients_stay_separate(self):
        self.s.add_session(self.a, "test", {"steadiness": 80})
        self.s.add_session(self.b, "test", {"steadiness": 40})
        self.assertEqual([x["metrics"]["steadiness"] for x in self.s.sessions(self.a)], [80])
        self.assertEqual([x["metrics"]["steadiness"] for x in self.s.sessions(self.b)], [40])

    def test_names(self):
        for bad in ("", "   ", "patient a"):
            with self.assertRaises(ValueError):
                self.s.add_patient(bad)

    def test_list_of_patients(self):
        db = store.Store()
        a, b = db.add_patient("Zoe")["id"], db.add_patient("adam")["id"]
        for when in ("2026-12-14 10:00", "2026-12-22 10:00", "2026-12-20 10:00"):       # Dec 20 is a Sunday: a new week
            db.add_session(a, "test", {"steadiness": 70}, when=when)
        db.add_session("", "test", {"steadiness": 70})                                  # a result of nobody
        self.assertEqual(db.roster(date(2026, 12, 24)), [{"id": b, "name": "adam", "last": "", "week": 0},
                                                         {"id": a, "name": "Zoe", "last": "2026-12-22", "week": 2}])

    def test_steadiness_score(self):
        self.assertEqual([store.steadiness(v) for v in (3, 5, 15, 55, 90)], [100, 100, 80, 0, 0])

    def test_this_week_and_last_week(self):
        for when, score in (("2026-12-13 09:00", 50), ("2026-12-19 23:59", 60),      # last week
                            ("2026-12-20 00:01", 70), ("2026-12-22 10:00", 80)):     # this week
            self.s.add_session(self.a, "test", {"steadiness": score}, when=when)
        weeks = self.s.summary(self.a, TODAY)["weeks"]
        now = weeks[-1]
        self.assertEqual((now["week"], now["count"], now["tests"], now["steadiness"]), ("2026-12-20", 2, 2, 75))
        self.assertEqual(now["days"], [1, 0, 1, 0, 0, 0, 0])                         # Sunday and Tuesday
        self.assertEqual((now["circles"], now["in_zone"], now["left_leg"]), (None, None, None))
        self.assertEqual((weeks[-2]["count"], weeks[-2]["steadiness"]), (2, 55))

    def test_weekly_averages_for_the_cards(self):
        self.s.add_session(self.a, "test", {"speed_mm_s": 10, "left_leg": 40}, when="2026-12-21 10:00")
        self.s.add_session(self.a, "test", {"speed_mm_s": 20, "left_leg": 46}, when="2026-12-22 10:00")
        self.s.add_session(self.a, "game", {"reach_left": 30.5, "reach_right": 60}, when="2026-12-22 11:00")
        now = self.s.summary(self.a, TODAY)["weeks"][-1]
        self.assertEqual((now["speed_mm_s"], now["left_leg"], now["reach_left"]), (15, 43, 30.5))

    def test_report_of_an_older_day_does_not_see_later_results(self):
        self.s.add_session(self.a, "test", {"steadiness": 50}, when="2026-12-20 10:00")
        self.s.add_session(self.a, "test", {"steadiness": 90}, when="2026-12-22 10:00")
        old = self.s.summary(self.a, date(2026, 12, 21))
        self.assertEqual((len(old["sessions"]), old["weeks"][-1]["steadiness"]), (1, 50))

    def test_example_patients(self):
        import fake_data
        fake_data.fill(self.s, TODAY)
        self.assertEqual(self.s.active()["name"], "Example 1")
        weeks = self.s.summary(self.s.active()["id"], TODAY)["weeks"]
        self.assertEqual((weeks[-2]["speed_mm_s"], weeks[-1]["speed_mm_s"]), (25, 14))

    def test_games_are_compared_only_with_the_same_difficulty(self):
        easy, hard = {"size": 0.18}, {"size": 0.09}
        self.s.add_session(self.a, "game", {"circles": 20}, easy, when="2026-12-14 10:00")
        self.s.add_session(self.a, "game", {"circles": 6}, hard, when="2026-12-15 10:00")
        self.s.add_session(self.a, "game", {"circles": 9}, hard, when="2026-12-21 10:00")
        weeks = self.s.summary(self.a, TODAY)["weeks"]
        self.assertEqual((weeks[-2]["circles"], weeks[-1]["circles"]), (6, 9))

    def test_goal(self):
        self.s.set_goal(self.a, "sessions", 2, "Walk without the stick", TODAY)
        self.s.add_session(self.a, "test", {}, when="2026-12-19 10:00")              # last week: not counted
        self.s.add_session(self.a, "game", {"circles": 5}, when="2026-12-21 10:00")
        g = self.s.summary(self.a, TODAY)["goal"]
        self.assertEqual((g["now"], g["target"], g["done"]), (1, 2, False))
        self.s.set_goal(self.a, "circles", 5, today=TODAY)
        self.assertTrue(self.s.summary(self.a, TODAY)["goal"]["done"])
        self.s.set_goal(self.a, "", 0)
        self.assertIsNone(self.s.summary(self.a, TODAY)["goal"])
        for bad in (0, 101):
            with self.assertRaises(ValueError):
                self.s.set_goal(self.a, "sessions", bad)

    def test_difficulty_belongs_to_one_patient(self):
        hard = {"size": 0.09, "wait": 6, "time": 90, "hold": 2.5}
        self.s.set_difficulty(self.a, "game", hard)
        self.assertEqual(self.s.patient(self.a)["difficulty"]["game"], hard)
        self.assertEqual(self.s.patient(self.b)["difficulty"]["game"], store.DEFAULTS["game"])
        with self.assertRaises(ValueError):
            self.s.set_difficulty(self.a, "game", dict(hard, time=5000))

    def test_notes(self):
        i = self.s.add_session(self.a, "test", {"steadiness": 80})["id"]
        self.s.set_note(i, "  Leaned to the left  ")
        self.assertEqual(self.s.sessions(self.a)[0]["note"], "Leaned to the left")

    def test_file_is_read_again_after_restart(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "clinic.json"
            one = store.Store(path)
            i = one.add_patient("דנה")["id"]
            one.add_session(i, "test", {"steadiness": 80})
            two = store.Store(path)
            self.assertEqual(two.active()["name"], "דנה")
            self.assertEqual(len(two.sessions(i)), 1)

    def test_cloud_gets_the_results_after_the_internet_is_back(self):
        cloud = FakeCloud()
        one = store.Store(cloud=cloud)
        cloud.online = False
        i = one.add_patient("Patient A")["id"]
        one.add_session(i, "test", {"steadiness": 80})
        one.sync()
        self.assertIn("no internet", one.cloud_error)
        self.assertEqual((len(cloud.docs), len(one.data["dirty"])), (0, 2))          # nothing is lost
        cloud.online = True
        one.sync()
        self.assertEqual((len(cloud.docs), one.data["dirty"], one.cloud_error), (2, [], ""))
        other_pc = store.Store(cloud=cloud)
        other_pc.sync(pull=True)
        self.assertEqual(len(other_pc.sessions(i)), 1)

    def test_firebase_format(self):
        saved = {}

        class Doc:
            def __init__(self, place, i): self.key = (place, i)
            def set(self, doc, timeout): saved[self.key] = doc
            def to_dict(self): return saved[self.key]

        class Db:
            def collection(self, place):
                class C:
                    document = staticmethod(lambda i: Doc(place, i))
                    stream = staticmethod(lambda timeout: [Doc(*k) for k in list(saved) if k[0] == place])
                return C
        saved[("test_results", "old")] = {"time": "2026-12-17 16:20", "left_pct": 40}        # Yaman's old test
        one = store.Store(cloud=store.FirebaseCloud(Db()))
        i = one.add_patient("Patient A")["id"]
        s = one.add_session(i, "test", {"left_pct": 55.0, "steadiness": 80}, trail=[[1.0, 2.0]])
        one.sync()
        doc = saved[("test_results", s["id"])]
        self.assertEqual((doc["left_pct"], doc["trail"]), (55.0, [{"x": 1.0, "y": 2.0}]))
        two = store.Store(cloud=store.FirebaseCloud(Db()))
        two.sync(pull=True)
        self.assertEqual(two.cloud_error, "")
        self.assertEqual(two.sessions(i)[0], one.sessions(i)[0])


if __name__ == "__main__":
    unittest.main()
