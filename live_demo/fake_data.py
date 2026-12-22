"""Example patients for `python server.py --fake`. Invented numbers, only in memory: never saved, never in the cloud."""
from datetime import date, timedelta
from store import DEFAULTS, steadiness, week_start

# name, exercises each week (goal), goal in own words, last week, this week
# week = sway speed (mm/s), sway area (mm2), left leg (%), reach left/right/front/back (mm), circles, time in zone (%), cues
PEOPLE = [
    ("Example 3 (new)", 3, "", None, (30, 980, 62, 61, 35, 30, 22, 4, 35, 9)),
    ("Example 2", 3, "Play football again", (19, 590, 56, 60, 52, 37, 28, 6, 52, 7), (22, 640, 54, 58, 55, 36, 30, 6, 48, 8)),
    ("Example 1", 5, "Walk to the shop without a stick", (25, 760, 34, 30, 66, 38, 25, 7, 56, 7), (14, 410, 41, 44, 68, 41, 27, 9, 78, 3)),
]


def fill(db, today=None):
    today = today or date.today()
    sunday = week_start(today)
    for name, goal, words, last, now in PEOPLE:
        i = db.add_patient(name)["id"]                 # the last one added is the chosen patient
        db.set_goal(i, "sessions", goal, words)
        for first_day, week in ((sunday - timedelta(days=7), last), (sunday, now)):
            if not week:
                continue
            speed, area, leg, left, right, front, back, circles, zone, cues = week
            db.add_session(i, "test", {"steadiness": steadiness(speed), "speed_mm_s": speed, "area_mm2": area, "left_leg": leg},
                           when=f"{first_day} 09:00")
            db.add_session(i, "game", {"circles": circles, "missed": 2, "left_leg": leg, "reach_left": left, "reach_right": right,
                                       "reach_front": front, "reach_back": back}, DEFAULTS["game"], when=f"{first_day} 09:10")
            second = min(first_day + timedelta(days=1), today)
            db.add_session(i, "voice", {"in_zone": zone, "cues": cues, "longest_s": 12}, DEFAULTS["voice"], when=f"{second} 09:20")
