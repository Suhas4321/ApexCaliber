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


def aliases(tree):
    """Module-level type aliases such as `CustId = Annotated[int, Path(ge=0)]`."""
    out = {}
    for n in tree.body:
        if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name):
            v = ast.unparse(n.value)
            if v.startswith("Annotated["):
                out[n.targets[0].id] = v
    return out


def models(tree):
    """Pydantic models in the example, including ones that subclass another model."""
    out = {}
    for n in tree.body:
        if not isinstance(n, ast.ClassDef):
            continue
        bases = [ast.unparse(b) for b in n.bases]
        if not any(b in ("BaseModel", "pydantic.BaseModel") or b in out for b in bases):
            continue
        fields = {}
        for b in bases:
            fields.update(out.get(b, {}))
        for st in n.body:
            if isinstance(st, ast.AnnAssign) and isinstance(st.target, ast.Name):
                fields[st.target.id] = ast.unparse(st.annotation)
        out[n.name] = fields
    return out


def is_int(ann):
    return re.search(r"\bint\b", ann) is not None


def good_value(ann):
    a = ann.lower()
    if is_int(a):
        return 1
    if "float" in a:
        return 1.0
    if "bool" in a:
        return True
    if a.startswith(("list", "set", "tuple")):
        return []
    if a.startswith("dict"):
        return {}
    return "x"


def bad_value(ann, kind):
    a = ann.lower()
    if kind == "wrong":
        return "abc" if (is_int(a) or "float" in a or "bool" in a) else [1, 2]
    if kind == "nonascii":
        return NONASCII if "str" in a else ("é" if is_int(a) else NONASCII)
    if kind == "huge":
        return HUGE if (is_int(a) or "float" in a) else "x" * 5000
    return None


def as_param(v):
    return "true" if v is True else str(v)


def requests_for(code):
    tree = ast.parse(code)
    ms, al = models(tree), aliases(tree)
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
            path_types, body_model, query, headers, listbody = {}, None, {}, {}, None
            pos = fn.args.args
            nd = len(pos) - len(fn.args.defaults)
            for arg in pos + fn.args.kwonlyargs:
                ann = ast.unparse(arg.annotation) if arg.annotation else ""
                ann = al.get(ann, ann)
                if arg in pos:
                    i = pos.index(arg)
                    d = fn.args.defaults[i - nd] if i >= nd else None
                else:
                    d = fn.args.kw_defaults[fn.args.kwonlyargs.index(arg)]
                dflt = ast.unparse(d) if d is not None else ""
                if arg.arg in pnames:
                    path_types[arg.arg] = ann
                    continue
                if "Depends" in dflt or "Depends" in ann:
                    continue
                if "Header(" in dflt or "Header(" in ann:
                    m = re.search(r"alias=['\"]([^'\"]+)['\"]", dflt + ann)
                    headers[m.group(1) if m else arg.arg.replace("_", "-")] = "k1"
                    continue
                base = re.sub(r"^Annotated\[([^,\]]+).*", r"\1", ann)
                if base in ms:
                    body_model = ms[base]
                elif base.startswith(("list", "dict")) and "Query(" not in dflt + ann:
                    listbody = base
                elif ann and not base.startswith(("Request", "Response", "BackgroundTasks", "Session")):
                    query[arg.arg] = ann

            def good_path():
                return re.sub(r"{(\w+)(?::\w+)?}", lambda m: "1" if is_int(path_types.get(m.group(1), "")) else "x", path)

            def base_req(path_value):
                r = {"method": method, "path": path_value}
                if headers:
                    r["headers"] = dict(headers)
                if body_model is not None:
                    r["body"] = {f: good_value(a) for f, a in body_model.items()}
                if listbody:
                    r["body"] = []
                if query:
                    r["params"] = {f: as_param(good_value(a)) for f, a in query.items()}
                return r

            for kind in ("empty", "wrong", "nonascii", "huge"):
                if kind == "empty":
                    p = good_path()
                else:
                    sub = {"wrong": "abc", "nonascii": NONASCII, "huge": "9" * 40}[kind]
                    p = re.sub(r"{(\w+)(?::\w+)?}", sub, path)
                req = {"method": method, "path": p}
                if body_model is not None:
                    req["body"] = {} if kind == "empty" else {k: bad_value(a, kind) for k, a in body_model.items()}
                if headers:
                    req["headers"] = dict(headers)
                if listbody:
                    req["body"] = {"empty": [], "wrong": "abc", "nonascii": [NONASCII], "huge": ["x" * 5000]}[kind]
                if query:
                    req["params"] = {k: ("" if kind == "empty" else str(bad_value(a, kind))) for k, a in query.items()}
                reqs.append((f"{method} {path} {kind}", req))
            # One field at a time out of SQLite's 64-bit range, both signs, everything else valid.
            ints = [("body", k) for k, a in (body_model or {}).items() if is_int(a)]
            ints += [("params", k) for k, a in query.items() if is_int(a)]
            for where, k in ints:
                for sign, v in (("+", HUGE), ("-", -HUGE)):
                    req = base_req(good_path())
                    req[where][k] = v if where == "body" else str(v)
                    reqs.append((f"{method} {path} huge{sign} {k}", req))
            for k in pnames:
                if is_int(path_types.get(k, "")):
                    for sign, v in (("+", HUGE), ("-", -HUGE)):
                        p = re.sub(r"{(\w+)(?::\w+)?}", lambda m: str(v) if m.group(1) == k else ("1" if is_int(path_types.get(m.group(1), "")) else "x"), path)
                        reqs.append((f"{method} {path} huge{sign} path {k}", base_req(p)))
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
        sc = {"name": f"{len(lab['scenarios']):03d} {name}"[:80], "steps": [{"request": req, "expect": {"status_in": ok_codes}}]}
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
