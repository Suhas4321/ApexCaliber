"""Export shared Python slot-parsing test vectors to `frontend/src/lib/__fixtures__/lab-slots.json`.

Usage (from repo root):
  backend/.venv/bin/python scripts/export_lab_slot_vectors.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.content_schema import lab_scaffold, lab_slots, lab_with_slot  # noqa: E402

OUT_PATH = ROOT / "frontend/src/lib/__fixtures__/lab-slots.json"

FIXTURES: list[dict[str, str]] = [
    {
        "name": "no_slots",
        "code": "from fastapi import FastAPI\n\napp = FastAPI()\n",
    },
    {
        "name": "single_slot",
        "code": (
            "from fastapi import FastAPI\napp = FastAPI()\n\n"
            "@app.get('/ok')\n"
            "# TODO-BEGIN core\n"
            "async def ok():\n"
            "    return {'ok': True}\n"
            "# TODO-END core\n"
        ),
    },
    {
        "name": "three_slots",
        "code": (
            "# TODO-BEGIN setup\n"
            "CACHE = {}\n"
            "# TODO-END setup\n\n"
            "# TODO-BEGIN route\n"
            "@app.get('/items')\n"
            "def items():\n"
            "    return []\n"
            "# TODO-END route\n\n"
            "# TODO-BEGIN cleanup\n"
            "def clear():\n"
            "    CACHE.clear()\n"
            "# TODO-END cleanup\n"
        ),
        "replace_slot": "route",
        "replacement": "@app.get('/items')\ndef items():\n    return list(CACHE.values())",
    },
    {
        "name": "crlf",
        "code": "app = FastAPI()\r\n# TODO-BEGIN core\r\n    pass\r\n# TODO-END core\r\n",
    },
    {
        "name": "tabs",
        "code": "def register(app):\n\t# TODO-BEGIN handler\n\t@app.get('/ping')\n\tdef ping():\n\t\treturn 'pong'\n\t# TODO-END handler\n",
    },
    {
        "name": "slot_at_eof",
        "code": "x = 1\n# TODO-BEGIN core\ny = 2\n# TODO-END core",
    },
    {
        "name": "slot_at_bof",
        "code": "# TODO-BEGIN top\nIMPORTED = True\n# TODO-END top\napp = None\n",
    },
    {
        "name": "empty_body",
        "code": "app = FastAPI()\n# TODO-BEGIN core\n# TODO-END core\n",
    },
    {
        "name": "markers_inside_string_literal",
        "code": (
            "banner = 'example: # TODO-BEGIN fake and # TODO-END fake'\n"
            "app = FastAPI()\n"
            "# TODO-BEGIN core\n"
            "pass\n"
            "# TODO-END core\n"
        ),
    },
    {
        "name": "prefixed_comment_ignored",
        "code": (
            "# note: # TODO-BEGIN ignored\n"
            "# note: # TODO-END ignored\n"
            "x = 0\n"
        ),
    },
    {
        "name": "underscored_id_and_trailing_spaces",
        "code": "    # TODO-BEGIN rate_limit_2   \n    limit = 5\n    # TODO-END rate_limit_2\t\n",
    },
    {
        "name": "inner_blank_lines",
        "code": (
            "app = FastAPI()\n"
            "# TODO-BEGIN core\n"
            "a = 1\n\n"
            "b = 2\n"
            "# TODO-END core\n"
            "c = 3\n"
        ),
    },
]


def build_vectors() -> list[dict[str, object]]:
    out: list[dict[str, object]] = []
    for item in FIXTURES:
        code = item["code"]
        slots = lab_slots(code)
        scaffold = lab_scaffold(code)
        slot_to_replace = item.get("replace_slot") or (next(iter(slots)) if slots else None)
        replacement = item.get("replacement", "replaced = True")
        with_slot = (
            lab_with_slot(code, slot_to_replace, replacement)
            if slot_to_replace is not None
            else code
        )
        out.append({
            "name": item["name"],
            "code": code,
            "slots": slots,
            "scaffold": scaffold,
            "replace_slot": slot_to_replace,
            "replacement": replacement,
            "with_slot": with_slot,
        })
    return out


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(build_vectors(), indent=2) + "\n")
    print(f"wrote {len(FIXTURES)} vectors to {OUT_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
