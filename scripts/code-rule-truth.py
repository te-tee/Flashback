"""Checks the replay against what the Python code really says. python3 scripts/code-rule-truth.py <clones> <replay.json> <out.json>

Method: docs/code-rule-method.md. Reads files from git, parses them, never runs them."""
import ast, functools, json, subprocess, sys, warnings
from pathlib import Path

warnings.filterwarnings("ignore")
root, replay, out = Path(sys.argv[1]), json.load(open(sys.argv[2])), sys.argv[3]


def git(project, *args):
    r = subprocess.run(["git", *args], cwd=root / project, capture_output=True)
    return r.stdout.decode("utf8", "replace") if r.returncode == 0 else None


@functools.lru_cache(maxsize=4000)
def calls(project, sha, path):
    """Every requests.get/post call in the file at that commit; None when Python can't parse it."""
    src = git(project, "show", f"{sha}:{path}")
    if src is None:
        return None
    try:
        tree = ast.parse(src)
    except (SyntaxError, ValueError):
        return None
    found = []
    for n in ast.walk(tree):
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and isinstance(n.func.value, ast.Name) and n.func.value.id == "requests" and n.func.attr in ("get", "post"):
            names = [k.arg for k in n.keywords]
            url = n.args[0] if n.args else next((k.value for k in n.keywords if k.arg == "url"), None)
            found.append(dict(verb=f"requests.{n.func.attr}(", line=n.lineno, end=n.end_lineno, timeout="timeout" in names, kwargs=None in names, url=ast.dump(url) if url is not None else None))
    return found


def fixed_later(project, f, call):
    log = git(project, "log", "--reverse", "--no-merges", "--format=%H %cs", "-Gtimeout", f"{f['sha']}..HEAD", "--", f["path"]) or ""
    for row in log.splitlines():
        sha, date = row.split()
        for c in calls(project, sha, f["path"]) or []:
            if c["verb"] == call["verb"] and c["url"] == call["url"] and c["timeout"]:
                return dict(sha=sha, date=date)
    return None


summary, details = {}, {}
for project, r in replay.items():
    s = dict(head=r["head"], commits=r["commits"], msPerCommit=r["msPerCommit"], commitsStopped=0, stops=0, right=0, wrong=0, unparsed=0, slipped=0, addedWithoutTimeout=0, fixedLater=0)
    rows = []
    s["commitsStopped"] = len({f["sha"] for f in r["found"] if f["flagged"]})
    for f in r["found"]:
        cs = calls(project, f["sha"], f["path"])
        if cs is None:
            s["unparsed"] += bool(f["flagged"])
            continue
        bare = [c for c in cs if c["verb"] == f["verb"] and not c["timeout"] and not c["kwargs"]]
        s["addedWithoutTimeout"] += sum(c["line"] in f["added"] for c in bare)
        if not f["flagged"]:
            s["slipped"] += sum(c["line"] in f["added"] for c in bare)
            continue
        s["stops"] += 1
        call = next((c for c in bare if c["line"] <= f["flagged"] <= c["end"]), None)
        if not call:
            s["wrong"] += 1
            rows.append({**f, "right": False})
            continue
        s["right"] += 1
        fix = fixed_later(project, f, call)
        s["fixedLater"] += bool(fix)
        rows.append({**f, "right": True, "fixed": fix})
    summary[project], details[project] = s, rows
    print(project, s, flush=True)
total = {k: sum(s[k] for s in summary.values()) for k in ("commits", "commitsStopped", "stops", "right", "wrong", "unparsed", "slipped", "addedWithoutTimeout", "fixedLater")}
print("total", total)
json.dump(dict(total=total, projects=summary, details=details), open(out, "w"), indent=1)
