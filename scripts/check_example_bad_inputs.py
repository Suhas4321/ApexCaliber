"""Send bad inputs to every backend lesson's annotated example through the real lab runner.

Rule 4 of the owner's seven rules: a code sample must never answer 500 on a bad input.
For each route in each `annotated_example`, this sends an empty body, wrong types,
non-ASCII text and a 40-digit number (body fields, query fields and int path params).
Any status from 200 to 599 passes except 500, and a crash fails.

Usage (repo root):  python scripts/check_example_bad_inputs.py [lesson-id ...]
With no ids it checks every lesson under content/backend that has an annotated_example.
SQLite schemas and seed rows for examples that need them are in
scripts/data/example_bad_input_fixtures.json.
"""
import ast, json, sys, re
from pathlib import Path
import yaml
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.runner.fastapi_runner import run_fastapi_lab
from app.content_schema import Lab

SCHEMAS = json.loads((ROOT / "scripts/data/example_bad_input_fixtures.json").read_text())
# Routes that answer 500 on purpose to teach error handling: (lesson id, "METHOD path").
PLANNED_500 = {("backend-m1-asgi-lifecycle", "GET /checkout/fail")}


def examples():
    out = {}
    for p in sorted((ROOT / "content/backend").rglob("*.lesson.yaml")):
        d = yaml.safe_load(p.read_text())
        ex = d.get("annotated_example")
        if ex:
            out[d["id"]] = "\n".join(line["code"] for line in ex["lines"])
    return out
NONASCII = "é✓日本"
HUGE = 10 ** 40


def models(tree):
    out = {}
    for n in tree.body:
        if isinstance(n, ast.ClassDef) and any(getattr(b, "id", "") == "BaseModel" for b in n.bases):
            fields = {}
            for s in n.body:
                if isinstance(s, ast.AnnAssign) and isinstance(s.target, ast.Name):
                    fields[s.target.id] = ast.unparse(s.annotation)
            out[n.name] = fields
    return out


def bad_value(ann, kind):
    a = ann.lower()
    if kind == "wrong":
        return "abc" if ("int" in a or "float" in a or "bool" in a) else [1, 2]
    if kind == "nonascii":
        return NONASCII if "str" in a else ("é" if "int" in a else NONASCII)
    if kind == "huge":
        return HUGE if ("int" in a or "float" in a) else "x" * 5000
    return None


def requests_for(code):
    tree = ast.parse(code)
    ms = models(tree)
    reqs = []
    for fn in ast.walk(tree):
        if not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        for dec in fn.decorator_list:
            if not (isinstance(dec, ast.Call) and isinstance(dec.func, ast.Attribute) and dec.func.attr in ("get", "post", "put", "patch", "delete")):
                continue
            if not dec.args or not isinstance(dec.args[0], ast.Constant):
                continue
            method, path = dec.func.attr.upper(), dec.args[0].value
            pnames = re.findall(r"{(\w+)(?::\w+)?}", path)
            body_model, query, headers, listbody = None, {}, {}, None
            for arg in fn.args.args + fn.args.kwonlyargs:
                ann = ast.unparse(arg.annotation) if arg.annotation else ""
                if arg.arg in pnames:
                    continue
                dflt = None
                kw = fn.args.kw_defaults if arg in fn.args.kwonlyargs else []
                pos = fn.args.args
                i = pos.index(arg) if arg in pos else -1
                nd = len(pos) - len(fn.args.defaults)
                if i >= nd and i >= 0:
                    dflt = ast.unparse(fn.args.defaults[i - nd])
                if dflt and "Header(" in dflt:
                    m = re.search(r"alias=['\"]([^'\"]+)['\"]", dflt)
                    headers[m.group(1) if m else arg.arg.replace("_", "-")] = "k1"
                    continue
                if ann in ms:
                    body_model = ms[ann]
                elif ann.startswith(("list", "dict")):
                    listbody = ann
                elif ann and not ann.startswith(("Request", "Response", "BackgroundTasks", "Annotated[Session", "Session", "Depends")) and "Depends" not in ann and "Header" not in ann:
                    query[arg.arg] = ann
            for kind in ("empty", "wrong", "nonascii", "huge"):
                p = re.sub(r"{(\w+)(?::\w+)?}", (NONASCII if kind == "nonascii" else ("abc" if kind == "wrong" else ("9" * 40 if kind == "huge" else "x"))), path)
                if kind == "empty":
                    p = re.sub(r"{(\w+)(?::\w+)?}", "x", path)
                req = {"method": method, "path": p}
                if body_model is not None:
                    req["body"] = {} if kind == "empty" else {k: bad_value(a, kind) for k, a in body_model.items()}
                if headers:
                    req["headers"] = dict(headers)
                if listbody:
                    req["body"] = {"empty": [], "wrong": "abc", "nonascii": [NONASCII], "huge": ["x" * 5000]}[kind]
                if query and kind != "empty":
                    req["params"] = {k: str(bad_value(a, kind)) for k, a in query.items()}
                if query and kind == "empty":
                    req["params"] = {k: "" for k in query}
                reqs.append((f"{method} {path} {kind}", req))
            ok_path = re.sub(r"{(\w+)(?::\w+)?}", "x", path)
            ints = [("body", k) for k, a in (body_model or {}).items() if "int" in a.lower()]
            ints += [("params", k) for k, a in query.items() if "int" in a.lower()]
            for where, k in ints:
                req = {"method": method, "path": ok_path}
                if headers:
                    req["headers"] = dict(headers)
                if body_model is not None:
                    req["body"] = {f: (1 if "int" in a.lower() else ("x" if "str" in a.lower() else None)) for f, a in body_model.items()}
                if query:
                    req["params"] = {f: ("1" if "int" in a.lower() else "x") for f, a in query.items() if "bool" not in a.lower()}
                req[where][k] = HUGE if where == "body" else str(HUGE)
                reqs.append((f"{method} {path} huge {k}", req))
            for k in pnames:
                if any(f"{k}: int" in ast.unparse(a) for a in fn.args.args):
                    reqs.append((f"{method} {path} huge path {k}", {"method": method, "path": path.replace("{" + k + "}", str(HUGE)).replace("{", "").replace("}", ""), **({"headers": dict(headers)} if headers else {})}))
    return reqs


def fixtures_for(code):
    fx = []
    if re.search(r"^import labdb|from labdb", code, re.M) or "labdb." in code:
        fx.append("sqlite")
    if "redis" in code or "labclock" in code:
        fx.append("fake_redis")
    for name in ("mvcc", "replica", "durable_log"):
        if re.search(rf"^(import|from) {name}\b", code, re.M):
            fx.append(name)
    return fx


def run(lid, code):
    reqs = requests_for(code)
    prelude = (SCHEMAS.get(lid) or {}).get("prelude")
    if prelude:
        code = prelude + "\n" + code
    if not reqs:
        print(f"{lid}: no routes")
        return 0
    lab = {"domain": "bad input check", "fixtures": fixtures_for(code), "scenarios": []}
    sch = SCHEMAS.get(lid)
    if sch:
        lab["schema_sql"] = sch.get("schema")
        lab["seed_sql"] = sch.get("seed")
    for name, req in reqs:
        planned = any(name.startswith(r + " ") or name == r for l, r in PLANNED_500 if l == lid)
        ok_codes = list(range(200, 600)) if planned else [s for s in range(200, 600) if s != 500]
        sc = {"name": name[:80], "steps": [{"request": req, "expect": {"status_in": ok_codes}}]}
        if "replica" in lab["fixtures"]:
            sc["replica"] = {"followers": ["f1"]}
        lab["scenarios"].append(sc)
    lab = Lab.model_validate(lab).model_dump(mode="json")
    res = run_fastapi_lab(code, lab)
    bad = 0
    if res.get("compile_error") or res.get("fatal_error"):
        print(f"{lid}: RUNNER {res.get('compile_error') or res.get('fatal_error')}")
        return 1
    for (name, _), r in zip(reqs, res["results"]):
        ok = r.get("passed")
        bad += not ok
        h = (r.get("http") or [{}])[-1]
        detail = f"{h.get('status')} {str(h.get('body'))[:90]}" + ("" if ok else f" err={str(r.get('error'))[:200]}")
        print(f"  {'ok ' if ok else 'BAD'} {name} -> {detail}")
    print(f"{lid}: {len(reqs)} requests, {bad} bad")
    return bad


if __name__ == "__main__":
    all_ex = examples()
    ids = sys.argv[1:] or list(all_ex)
    unknown = [i for i in ids if i not in all_ex]
    if unknown:
        sys.exit(f"no annotated_example for: {', '.join(unknown)}")
    total = sum(run(i, all_ex[i]) for i in ids)
    print(f"{len(ids)} examples, {total} bad requests")
    sys.exit(1 if total else 0)
