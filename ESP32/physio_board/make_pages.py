"""Puts the web pages inside the firmware: writes pages.h.
Run it again after changing home.html, test.html or game.html, then upload the firmware."""
from pathlib import Path
here = Path(__file__).parent
demo = next(p / "live_demo" for p in here.parents if (p / "live_demo").exists())   # same files as on the PC
out = "// Made by make_pages.py - do not edit here\n#pragma once\n"
for name, file in [("HOME_PAGE", here / "home.html"), ("TEST_PAGE", demo / "test.html"), ("GAME_PAGE", demo / "game.html"),
                   ("CHECK_PAGE", demo / "check.html")]:
    out += f'const char {name}[] PROGMEM = R"=====({file.read_text(encoding="utf-8")})=====";\n'
(here / "pages.h").write_text(out, encoding="utf-8")
print("pages.h written")
