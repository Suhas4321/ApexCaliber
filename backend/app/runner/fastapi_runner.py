"""`fastapi_lab` runner: checks a learner's FastAPI app against declarative scenarios.

Parent side (this file): static checks, then one subprocess per run (python -I, rlimits, process-group
kill, same machinery as python_runner). The subprocess (lab_harness.py) sends requests to the app in
process with httpx.ASGITransport, so no sockets are used. Like the other runners this is resource
isolation for your own machine, NOT a security sandbox; hosted mode refuses all runs in the router.

Result shape matches the other runners: one entry in `results` per check, scenarios first, then rules
(`Lab.check_names()`), so `tests` made from the lab line up by index.
"""

from __future__ import annotations

import ast
import json
import re
import sys
import tempfile
import subprocess
from pathlib import Path
from typing import Any

from app.config import settings
from app.runner.lab_durable import detect_nondeterminism
from app.runner.practical_runner import PRACTICAL_FORBIDDEN_BUILTINS, PRACTICAL_FORBIDDEN_DUNDERS
from app.runner.python_runner import _fatal, _kill_process_group, _limits

HARNESS = Path(__file__).with_name("lab_harness.py")
PER_SCENARIO_TIMEOUT = 3  # seconds, enforced inside the harness with an alarm

# Import allow-list: the lab has nothing to do with files, processes or the network. `requests` and `redis`
# are stand-ins provided by the harness (blocking sleep / in-memory Redis), never the real packages.
ALLOWED_IMPORTS = frozenset({
    "__future__", "abc", "annotated_types", "anyio", "asyncio", "base64", "collections", "contextlib", "dataclasses",
    "datetime", "decimal", "durable_log", "enum", "fastapi", "functools", "hashlib", "hmac", "http", "httpx", "itertools",
    "json", "labclock", "labdb", "logging", "math", "mvcc", "pydantic", "random", "re", "redis", "replica", "requests", "secrets", "sqlalchemy",
    "starlette", "time", "typing", "typing_extensions", "uuid",
})
FORBIDDEN_SUBMODULES = frozenset({"http.client", "http.server", "http.cookiejar"})

BLOCKING_CALLS = ("time.sleep", "requests.", "urllib.", "httpx.get", "httpx.post", "httpx.put", "httpx.delete",
                  "httpx.patch", "httpx.request", "httpx.head", "httpx.stream")


def _security_error(message: str, node: ast.AST | None = None) -> dict[str, Any]:
    return {"type": "SecurityError", "message": message, "line": getattr(node, "lineno", 1)}


def check_source(code: str) -> dict[str, Any] | None:
    """A compile-style error dict when the code may not run in the lab, else None."""
    try:
        tree = ast.parse(code, "<user_code>")
    except SyntaxError as exc:
        return {"type": "SyntaxError", "message": exc.msg, "line": exc.lineno, "offset": exc.offset}
    for node in ast.walk(tree):
        names: list[str] = []
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            if node.level:
                return _security_error("Relative imports are not allowed in the lab", node)
            if any(a.name in ("create_engine", "create_async_engine") for a in node.names):
                return _security_error("Direct database connection creation is not allowed; use `labdb.engine`", node)
            names = [node.module or ""]
        for name in names:
            if name.split(".")[0] not in ALLOWED_IMPORTS or any(name == f or name.startswith(f + ".") for f in FORBIDDEN_SUBMODULES):
                return _security_error(f"Import of '{name}' is not allowed in the lab", node)
        if isinstance(node, ast.Attribute):
            if node.attr in PRACTICAL_FORBIDDEN_DUNDERS:
                return _security_error(f"Access to restricted attribute '{node.attr}' is not allowed", node)
            dotted_attr = _dotted(node)
            if (
                node.attr in ("create_engine", "create_async_engine")
                or dotted_attr == "sqlite3.connect"
                or dotted_attr.endswith(".sqlite3.connect")
            ):
                return _security_error("Direct database connection creation is not allowed; use `labdb.engine`", node)
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and node.value in ("create_engine", "create_async_engine"):
            return _security_error("Direct database connection creation is not allowed; use `labdb.engine`", node)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and \
                (node.func.id in PRACTICAL_FORBIDDEN_BUILTINS or node.func.id in ("__import__", "globals", "locals", "vars")):
            return _security_error(f"Call to restricted builtin '{node.func.id}()' is not allowed", node)
        if isinstance(node, ast.Call):
            called = _dotted(node.func)
            if (
                called in ("create_engine", "create_async_engine")
                or called.endswith((".create_engine", ".create_async_engine"))
                or called == "sqlite3.connect"
            ):
                return _security_error("Direct database connection creation is not allowed; use `labdb.engine`", node)
    return None


def _dotted(node: ast.AST) -> str:
    parts = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    if isinstance(node, ast.Name):
        parts.append(node.id)
    return ".".join(reversed(parts))


def _const(node: ast.AST) -> Any:
    try:
        return ast.literal_eval(node)
    except (ValueError, SyntaxError):
        return None


def rule_blocking_call_in_async(tree: ast.AST) -> str | None:
    """A blocking call (time.sleep, requests.*, sync httpx, urllib) directly inside an `async def`."""
    for fn in ast.walk(tree):
        if not isinstance(fn, ast.AsyncFunctionDef):
            continue
        stack = list(fn.body)
        while stack:  # do not descend into nested plain `def`s: those may be handed to a thread
            node = stack.pop()
            if isinstance(node, (ast.FunctionDef, ast.Lambda)):
                continue
            if isinstance(node, ast.Call):
                name = _dotted(node.func)
                if any(name == b or (b.endswith(".") and name.startswith(b)) for b in BLOCKING_CALLS):
                    return f"line {node.lineno}: `{name}()` blocks the event loop inside `async def {fn.name}`"
            stack.extend(ast.iter_child_nodes(node))
    return None


def rule_cors_wildcard_credentials(tree: ast.AST) -> str | None:
    """CORSMiddleware with allow_origins containing "*" and allow_credentials=True."""
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        is_cors = any(_dotted(a).endswith("CORSMiddleware") for a in node.args) or _dotted(node.func).endswith("CORSMiddleware")
        if not is_cors:
            continue
        kw = {k.arg: _const(k.value) for k in node.keywords if k.arg}
        origins = kw.get("allow_origins") or []
        if "*" in origins and kw.get("allow_credentials") is True:
            return f"line {node.lineno}: allow_origins=['*'] together with allow_credentials=True"
    return None


def rule_nondeterministic_call_in_workflow(tree: ast.AST) -> str | None:
    """Reject clock/sleep/random calls inside `async def wf(ctx, ...)` workflow bodies."""
    return detect_nondeterminism(tree)


RULES = {
    "blocking_call_in_async": rule_blocking_call_in_async,
    "cors_wildcard_credentials": rule_cors_wildcard_credentials,
    "nondeterministic_call_in_workflow": rule_nondeterministic_call_in_workflow,
}


def run_rules(code: str, rules: list[str]) -> list[dict[str, Any]]:
    tree = ast.parse(code)
    out = []
    for i, name in enumerate(rules):
        problem = RULES[name](tree)
        out.append({"rule": name, "passed": problem is None, "message": problem or ""})
    return out


def run_fastapi_lab(code: str, lab: dict[str, Any]) -> dict[str, Any]:
    names = [s["name"] for s in lab["scenarios"]] + [f"rule: {r}" for r in lab.get("rules", [])]
    fake_tests = [{"expected": True} for _ in names]

    err = check_source(code)
    if err is not None:
        return {"compile_error": err, "fatal_error": None, "results": [], "trace": None}

    payload = {"code": code, "lab": lab, "scenario_timeout": PER_SCENARIO_TIMEOUT}
    wall_timeout = PER_SCENARIO_TIMEOUT * (len(lab["scenarios"]) + 1) + 5
    with tempfile.TemporaryDirectory(prefix="pf-lab-") as tmp:
        payload_path, result_path = Path(tmp) / "payload.json", Path(tmp) / "result.json"
        payload_path.write_text(json.dumps(payload))
        proc: subprocess.Popen | None = None
        try:
            proc = subprocess.Popen(
                [sys.executable, "-I", str(HARNESS), str(payload_path), str(result_path)],
                cwd=tmp,
                env={"PATH": "/usr/bin:/bin", "PYTHONHASHSEED": "0", "PYTHONIOENCODING": "utf-8"},
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                preexec_fn=_limits(settings.run_memory_mb, int(wall_timeout) + 1),
            )
            _, stderr_text = proc.communicate(timeout=wall_timeout)
        except subprocess.TimeoutExpired:
            if proc is not None:
                _kill_process_group(proc)
                proc.wait(timeout=1.0)
            return _fatal(fake_tests, "TimeLimitExceeded", "Your code took too long to run.")
        except subprocess.SubprocessError as exc:
            if proc is not None:
                _kill_process_group(proc)
            return _fatal(fake_tests, "RunnerError", f"Failed to start code runner: {exc}")
        finally:
            if proc is not None and proc.poll() is None:
                _kill_process_group(proc)
        if not result_path.exists():
            tail = (stderr_text or "").strip().splitlines()
            return _fatal(fake_tests, "RunnerError", f"Lab runner failed ({tail[-1] if tail else f'exit {proc.returncode}'})")
        result = json.loads(result_path.read_text())

    if result.get("compile_error") or result.get("fatal_error"):
        return result
    for i, r in enumerate(run_rules(code, lab.get("rules", []))):
        problems = []
        if not r["passed"]:
            m = re.match(r"^line (\d+): (.*)$", r["message"])
            line_no = int(m.group(1)) if m else 1
            msg = m.group(2) if m else r["message"]
            problems = [{"kind": "rule", "rule": r["rule"], "line": line_no, "message": msg}]
        result["results"].append({
            "index": len(lab["scenarios"]) + i, "passed": r["passed"], "expected": True,
            "actual": True if r["passed"] else r["message"], "error": None,
            "problems": problems, "heartbeat": None, "stdout": "", "runtime_ms": 0, "http": [],
        })
    return result
