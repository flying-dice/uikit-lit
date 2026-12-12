#!/usr/bin/env python3
"""Run the Kit's CI: the steps GitHub Actions runs, in the same order, here.

    npm run ci                         every job, cheapest step first; stops at the first failure
    npm run ci -- --job check          the Projects (web) check job only
    npm run ci -- --job storybook      the Storybook build only
    npm run ci -- --docker             run the browser tests in the official Playwright image

The workflows call this script, so a green local run is a green CI run. The Kit declares its CI
environment once: Node in .nvmrc, Python (which runs this script) in .python-version, and the
browser engine in package-lock.json (playwright-core). The UIKit probe (probe.yml) needs Xcode and
iOS simulators on GitHub's macOS runners, so it is not part of this script.
"""

import argparse
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
IN_CI = os.environ.get("GITHUB_ACTIONS") == "true"

# (step, job, command). Browser steps need Linux browsers: on Windows, run them in WSL 2 or with --docker.
STEPS = [
    ("install", "both", ["npm", "ci"]),
    ("app css", "check", ["npm", "run", "projects:check-css"]),
    ("kit typecheck", "check", ["npm", "run", "typecheck"]),
    ("app typecheck", "check", ["npx", "--no-install", "tsc", "-p", "examples/projects/web/tsconfig.json", "--noEmit"]),
    ("projects tests", "check", ["npm", "run", "projects:test"]),
    ("kit tests", "check", ["npm", "test"]),
    ("browsers", "check", ["npx", "--no-install", "playwright-core", "install", "chromium", "webkit"]),
    ("workspace focus", "check", ["npm", "run", "test:workspace-focus"]),
    ("fleet app", "check", ["npm", "run", "test:fleet-app"]),
    ("storybook", "storybook", ["npm", "run", "build-storybook"]),
]
BROWSER_STEPS = {"browsers", "workspace focus", "fleet app"}


class Skip(Exception):
    """The step does not run here; the message says why."""


class Failed(Exception):
    """The step ran and failed; the message says how."""


def say(text=""):
    print(text, flush=True)


def npm_env():
    env = dict(os.environ)
    if sys.platform == "win32":
        # The Kit's npm scripts use POSIX shell syntax (VAR=value, > /dev/null); Git for Windows has bash.
        bash = shutil.which("bash")
        if bash is None:
            raise Failed("the Kit's npm scripts need a POSIX shell: install Git for Windows, or run in WSL 2")
        env["npm_config_script_shell"] = bash
    return env


def run(command, *, retries=1, env=None):
    executable = shutil.which(command[0]) or command[0]
    say("$ " + " ".join(command))
    for attempt in range(1, retries + 1):
        code = subprocess.run([executable, *command[1:]], cwd=ROOT, env=env).returncode
        if code == 0:
            return
        if attempt < retries:
            say(f"  exited {code}; retrying in {5 * attempt}s ({attempt}/{retries - 1})")
            time.sleep(5 * attempt)
    raise Failed(f"{' '.join(command[:4])} exited {code}")


def declared(name):
    path = ROOT / name
    return path.read_text(encoding="utf-8").strip().lstrip("v") if path.is_file() else None


def env_step():
    notes, mismatch = [], []
    python, want = f"{sys.version_info.major}.{sys.version_info.minor}", declared(".python-version")
    notes.append(f"python {platform.python_version()} (.python-version {want or 'missing'})")
    if want and python != want:
        mismatch.append(f"python {python} is not .python-version {want}")
    try:
        node = subprocess.run(["node", "--version"], capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        raise Failed("node is not on PATH; install the version in .nvmrc")
    want = declared(".nvmrc")
    notes.append(f"node {node} (.nvmrc {want or 'missing'})")
    if want and node.lstrip("v").split(".")[0] != want.split(".")[0]:
        mismatch.append(f"node {node} is not .nvmrc {want}")
    if mismatch and IN_CI:
        raise Failed("; ".join(mismatch))
    return "; ".join(notes) + ("; WARNING: " + "; ".join(mismatch) if mismatch else "")


def in_docker(command):
    """Run a browser step in the Playwright image that matches the locked playwright-core."""
    lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
    version = lock["packages"]["node_modules/playwright-core"]["version"]
    image = f"mcr.microsoft.com/playwright:v{version}-noble"
    if subprocess.run(["docker", "image", "inspect", image], capture_output=True).returncode != 0:
        run(["docker", "pull", image], retries=3)
    user = ["--user", f"{os.getuid()}:{os.getgid()}"] if hasattr(os, "getuid") else []
    # Mount the repo at its own path: Vite strips the root from HTML paths with a plain replace, so a short
    # root such as /work breaks harness/web/workspace-focus.html.
    run(["docker", "run", "--rm", "--init", "--ipc=host", *user, "-e", "HOME=/tmp", "-e", "CI",
         "-v", f"{ROOT}:{ROOT}", "-w", str(ROOT), image, *command])
    return f"in {image}"


def summary(results, started):
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    dirty = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    lines = [f"Ran {'in CI' if IN_CI else 'locally'}: uikit-lit at {commit or 'unknown'}"
             f"{' plus uncommitted changes' if dirty else ''}, {platform.system()} {platform.machine()}, {time.time() - started:.0f}s"]
    for name, status, note, seconds in results:
        timing = f"{seconds:4.0f}s" if seconds is not None else "     "
        lines.append(f"  {status:<8} {name:<17} {timing}  {note}".rstrip())
    text = "\n".join(lines)
    say("\n" + text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as file:
            file.write("```\n" + text + "\n```\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--job", choices=("all", "check", "storybook"), default="all")
    parser.add_argument("--docker", action="store_true", help="run the browser steps in the Playwright image the lockfile pins")
    parser.add_argument("--with-deps", action="store_true", help="let Playwright install the browsers' system packages (needs root; CI passes it)")
    args = parser.parse_args()

    started, results, failed = time.time(), [], False
    plan = [("env", None)] + [(name, command) for name, job, command in STEPS if args.job in ("all", job) or job == "both"]
    for name, command in plan:
        if failed:
            results.append((name, "skipped", "an earlier step failed", None))
            continue
        say(f"\n== {name}")
        began = time.time()
        try:
            if command is None:
                note = env_step()
            elif name in BROWSER_STEPS and args.docker:
                if name == "browsers":
                    raise Skip("the Playwright image has the browsers")
                note = in_docker(command)
            elif name in BROWSER_STEPS and sys.platform == "win32":
                raise Skip("CI runs the browser tests on Linux: run npm run ci in WSL 2 (or add --docker)")
            else:
                if name == "browsers" and args.with_deps:
                    command = command[:4] + ["--with-deps"] + command[4:]
                run(command, retries=3 if name in ("install", "browsers") else 1, env=npm_env())
                note = ""
            results.append((name, "pass", note, time.time() - began))
        except Skip as reason:
            results.append((name, "skipped", str(reason), None))
        except Failed as error:
            results.append((name, "FAIL", str(error), time.time() - began))
            failed = True
            if name in BROWSER_STEPS and sys.platform == "linux" and not IN_CI:
                say("  If a browser could not start, its system libraries are missing: rerun with --docker.")
    summary(results, started)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
