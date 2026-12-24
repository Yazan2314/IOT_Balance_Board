"""Starts everything. Double-click start.cmd, or run: python start.py
1. installs the Python packages, only if one is missing
2. builds the web app, only if its code is newer than the last build (for example after git pull)
3. starts the server and opens the app in the browser
Extra words go to the server, for example: python start.py --fake"""
import shutil, subprocess, sys
from importlib.util import find_spec
from pathlib import Path

HERE = Path(__file__).parent
WEB = HERE / "web"


def run(*command, folder=HERE):
    print(">", *command, flush=True)
    if subprocess.run(command, cwd=folder).returncode:
        sys.exit("This step did not work. Read the lines above.")


def newest(*places):
    """The time of the newest file in these files and folders. 0 = nothing there."""
    files = [f for p in places for f in ([p] if p.is_file() else p.rglob("*"))]
    return max((f.stat().st_mtime for f in files), default=0)


def build_app():
    npm, built = shutil.which("npm"), newest(WEB / "out" / "index.html")
    if built > newest(WEB / "src", WEB / "package.json", WEB / "next.config.ts"):
        return
    if not npm and not built:
        sys.exit("Node.js is missing. Install it from https://nodejs.org, then start again.")
    if not npm:
        return print("The app changed, but Node.js is missing. You see the old version.")
    if newest(WEB / "package-lock.json") > newest(WEB / "node_modules" / ".package-lock.json"):
        run(npm, "install", folder=WEB)
    run(npm, "run", "build", folder=WEB)


if not all(find_spec(name) for name in ("serial", "firebase_admin")):
    run(sys.executable, "-m", "pip", "install", "-r", "requirements.txt")
build_app()
print("Nobody may stand on the board now. The app runs as long as this window is open.", flush=True)
try:
    subprocess.run([sys.executable, HERE / "live_demo" / "server.py", "--open", *sys.argv[1:]])
except KeyboardInterrupt:
    pass
