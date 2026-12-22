#!/usr/bin/env python3
"""Run every Python snippet in content/python/ and compare what it prints with what the lesson says.

In a lesson, a snippet's output is the last block of comment lines, after an empty line:

    print("tea")

    # tea

A snippet that ends in an error lists the last line of the traceback, e.g. ``# ValueError: no stock``.
A python snippet without such a block fails the check, so no output is claimed without being run.

Run: backend/.venv/bin/python scripts/check_python_figures.py
"""
import contextlib
import io
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]


def figures(node, where=""):
    if isinstance(node, dict):
        if node.get("kind") == "code" and node.get("lang") == "python":
            yield where, node["code"]
        for key, value in node.items():
            yield from figures(value, f"{where}.{key}" if where else key)


def run(code: str) -> str:
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        try:
            exec(compile(code, "<snippet>", "exec"), {"__name__": "snippet"})
        except Exception as error:  # the lesson may show an error on purpose
            print(f"{type(error).__name__}: {error}")
    return "\n".join(line.rstrip() for line in out.getvalue().rstrip().split("\n"))


def main() -> int:
    bad = count = 0
    for path in sorted((ROOT / "content/python").glob("*/*.lesson.yaml")):
        for where, code in figures(yaml.safe_load(path.read_text())):
            count += 1
            blocks = code.rstrip().split("\n\n")
            lines = blocks[-1].split("\n")
            if len(blocks) < 2 or not all(line.startswith("#") for line in lines):
                print(f"{path.stem} {where}: no output block")
                bad += 1
                continue
            said = "\n".join(line[1:].removeprefix(" ").rstrip() for line in lines)
            real = run(code)
            if said != real:
                print(f"{path.stem} {where}:\n--- lesson says\n{said}\n--- Python prints\n{real}")
                bad += 1
    print(f"{count} snippets, {bad} wrong")
    return 1 if bad or not count else 0


if __name__ == "__main__":
    sys.exit(main())
