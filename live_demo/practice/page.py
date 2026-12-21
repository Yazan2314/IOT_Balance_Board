"""Assemble one offline page for both transports. No frontend build tools."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def build_page(demo=False):
    def read(name):
        return (ROOT / name).read_text(encoding="utf-8")
    return (read("index.html").replace("/* STYLE */", read("style.css"))
            .replace("/* MODEL */", read("model.js"))
            .replace("/* UI */", read("ui.js"))
            .replace("/* PRACTICE */", read("practice.js"))
            .replace('data-demo="no"', 'data-demo="yes"' if demo else 'data-demo="no"'))


def standalone():
    """Build a portable simulator without a board, server or network."""
    return build_page(True).replace('<html lang="en"', '<html lang="en" data-standalone')


if __name__ == '__main__':
    Path("Physio_Board_Demo.html").write_bytes(standalone().encode("utf-8"))
