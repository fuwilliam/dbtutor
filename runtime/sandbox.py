"""The learner's workspace: files, a small shell whose main command is dbt, and exercise checks."""
import io, json, os, re, shlex, shutil, sys
from contextlib import redirect_stdout, redirect_stderr
from pathlib import Path
if sys.platform == "emscripten": import shims  # noqa: F401
import duckdb
from dbt.cli.main import dbtRunner
from dbt.adapters.duckdb.connections import DuckDBConnectionManager

HOME = Path(os.environ.get("DBTUTOR_HOME", "/")).resolve()
ROOT, BASE, CHECK = HOME / "project", HOME / "base", str(HOME / "tmp" / "check")
DB = "roastery.duckdb"
history = []
os.environ.update(DBT_PROFILES_DIR=str(ROOT), DBT_PROJECT_DIR=str(ROOT))

class Tee(io.TextIOBase):
    def __init__(self, *outs): self.outs = outs
    def write(self, s):
        for o in self.outs: o.write(s)
        return len(s)
    def flush(self):
        for o in self.outs: o.flush()

def _close_db():
    if DuckDBConnectionManager._ENV is not None:
        try: DuckDBConnectionManager._ENV.close()
        except Exception: pass
        DuckDBConnectionManager._ENV = None

def _dbt(argv):
    os.chdir(ROOT)
    if argv[:2] == ["docs", "serve"] or argv[:1] == ["init"]:
        print(f"`dbt {' '.join(argv)}` needs a real terminal. See the CLI guide to run it on your machine.")
        return False
    r = dbtRunner().invoke(argv)
    if r.exception is not None and type(r.exception).__name__ == "DbtUsageException": print(f"Usage error: {r.exception}")
    return bool(r.success)

def _quiet(argv):
    buf = io.StringIO()
    with redirect_stdout(buf), redirect_stderr(buf): ok = _dbt(["--no-use-colors", *argv])
    return ok, buf.getvalue()

def init(files):
    """Create the pristine project once, with raw data loaded and a warm parse cache."""
    ROOT.mkdir(exist_ok=True)
    for p, text in files.items():
        f = ROOT / p
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text)
    ok, out = _quiet(["run-operation", "load_raw"])
    if not ok: raise RuntimeError(out)
    _close_db()
    shutil.copytree(ROOT, BASE)

def reset(files=None, commands=(), after=None):
    """Pristine project plus an exercise's files. A null file is deleted. Commands run silently as setup."""
    _close_db()
    os.chdir(HOME)
    for d in (ROOT, Path(CHECK)): shutil.rmtree(d, ignore_errors=True)
    shutil.copytree(BASE, ROOT)
    write(files or {})
    for c in commands:
        buf = io.StringIO()
        with redirect_stdout(buf), redirect_stderr(buf): _line(c)
    write(after or {})
    history.clear()

def write(files):
    for p, text in files.items():
        f = _path(p)
        if text is None: f.unlink(missing_ok=True); continue
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text)

def _path(p):
    f = (ROOT / p).resolve()
    if ROOT != f and ROOT not in f.parents: raise ValueError(f"{p} is outside the project")
    return f

HIDE = {"target", "logs", "dbt_packages", "raw"}
def tree():
    out = {}
    for f in sorted(ROOT.rglob("*")):
        rel = f.relative_to(ROOT)
        if f.is_file() and rel.parts[0] not in HIDE and f.suffix in {".sql", ".yml", ".py", ".md", ".csv"}: out[str(rel)] = f.read_text()
    return out

def query(sql):
    """Read results straight from the warehouse, sharing dbt's connection when it is open."""
    _close_db()
    con = duckdb.connect(str(ROOT / DB))
    try:
        cur = con.execute(sql)
        return [d[0] for d in cur.description], [[None if v is None else v if isinstance(v, (int, float, bool)) else str(v) for v in r] for r in cur.fetchall()]
    finally: con.close()

def _table(cols, rows):
    cells = [cols] + [["" if v is None else str(v) for v in r] for r in rows[:50]]
    w = [max(len(r[i]) for r in cells) for i in range(len(cols))]
    fmt = lambda r: "| " + " | ".join(c.ljust(n) for c, n in zip(r, w)) + " |"
    return "\n".join([fmt(cells[0]), "| " + " | ".join("-" * n for n in w) + " |", *map(fmt, cells[1:])])

HELP = """dbt <anything>        real dbt Core, e.g. dbt build --select +fct_orders
sql "select ..."      query the DuckDB warehouse
ls [dir]  cat <file>  look around (compiled SQL is in target/compiled)
cp [-r] a b  rm [-r] a  mkdir a   manage files"""

def _line(line):
    argv = shlex.split(line, comments=True)
    if not argv: return True
    cmd, args = argv[0], argv[1:]
    try:
        if cmd == "dbt": return _dbt(args or ["--help"])
        if cmd == "sql": print(_table(*query(" ".join(args)))); return True
        if cmd == "help": print(HELP); return True
        paths = [a for a in args if not a.startswith("-")]
        if cmd == "ls": print("\n".join(sorted(f.name + "/" * f.is_dir() for f in _path(paths[0] if paths else ".").iterdir())))
        elif cmd == "cat": print("\n".join(_path(p).read_text() for p in paths))
        elif cmd == "mkdir": [_path(p).mkdir(parents=True, exist_ok=True) for p in paths]
        elif cmd == "cp":
            a, b = map(_path, paths)
            if a.is_dir(): shutil.copytree(a, b / a.name if b.is_dir() else b, dirs_exist_ok=True)
            else: b.parent.mkdir(parents=True, exist_ok=True); shutil.copy(a, b)
        elif cmd == "rm":
            for p in map(_path, paths):
                if p == ROOT: raise ValueError("refusing to delete the project")
                shutil.rmtree(p) if p.is_dir() else p.unlink()
        else: print(f"{cmd}: not available here. Type help."); return False
        return True
    except Exception as e:
        print(f"{cmd}: {e}")
        return False

def run(line):
    """Run a command line; stops at the first failure when chained with &&."""
    ok, buf = True, io.StringIO()
    tee = Tee(sys.stdout, buf)
    for part in re.split(r"\s*&&\s*", line.strip()):
        start = buf.tell()
        with redirect_stdout(tee), redirect_stderr(tee): ok = _line(part)
        history.append({"line": part, "ok": ok, "out": re.sub(r"\x1b\[[0-9;]*m", "", buf.getvalue()[start:])})
        if not ok: break
    return ok

def _dig(obj, path):
    for k in path.split("."):
        obj = obj[int(k)] if isinstance(obj, list) else obj.get(k) if isinstance(obj, dict) else None
        if obj is None: return None
    return obj

def _why(out):
    """The part of dbt's output that explains a failure: from the first error on, without the macro trace."""
    lines = [re.sub(r"^\d\d:\d\d:\d\d\s?", "", l).rstrip() for l in out.splitlines()]
    at = next((i for i, l in enumerate(lines) if re.search(r"(Compilation|Database|Runtime|Parsing|Dependency|Binder|Catalog) Error|Failure in |Found a cycle|FAIL \d", l) and "Completed with" not in l), max(0, len(lines) - 8))
    keep = [l for l in lines[at:] if l.strip() and not re.search(r"^\s*>? ?(in macro|called by) |compiled code at|^\s*File \"|^\s*\^+$", l)]
    return "\n".join(keep[:14])

def _same(got, want):
    """Lists from YAML count as equal in any order."""
    if isinstance(got, list) and isinstance(want, list): return sorted(map(json.dumps, got)) == sorted(map(json.dumps, want))
    return got == want

def check(specs):
    """Each spec has a label and one kind: ran, cmd, sql, file or node."""
    results, manifest = [], None
    for s in specs:
        ok, detail = False, ""
        try:
            if "ran" in s:
                want = s.get("ok", True)
                hits = [h for h in history if re.search(s["ran"], h["line"]) and (want is None or h["ok"] == want)]
                ok = any(re.search(s.get("out", ""), h["out"]) for h in hits)
                tried = any(re.search(s["ran"], h["line"]) for h in history)
                if not ok: detail = "It ran, but the output isn't what we need yet." if hits else "You ran it, but it failed. The terminal says why." if tried and want else "You ran it, but it didn't fail." if tried else "Run it in the terminal."
            elif "cmd" in s:
                good, out = _quiet([*shlex.split(s["cmd"]), "--target-path", CHECK])
                ok = good == s.get("ok", True) and bool(re.search(s.get("out", ""), out))
                if not ok: detail = _why(out)
            elif "sql" in s:
                rows = query(s["sql"])[1]
                ok = rows == s["equals"]
                if not ok: detail = f"Got {rows[:5]}"
            elif "file" in s:
                f = _path(s["file"])
                text = re.sub(r"\{#.*?#\}|--[^\n]*", "", f.read_text(), flags=re.S) if f.exists() else ""
                ok = f.exists() and bool(re.search(s.get("has", ""), text)) and not ("lacks" in s and re.search(s["lacks"], text))
            elif "node" in s:
                if manifest is None:
                    good, out = _quiet(["parse", "--target-path", CHECK])
                    if not good: raise RuntimeError(_why(out))
                    manifest = json.loads(Path(CHECK, "manifest.json").read_text())
                node = next((v for sec in ("nodes", "sources", "exposures", "unit_tests", "macros") for k, v in manifest[sec].items() if re.fullmatch(s["node"], k)), None)
                try: got = _dig(node, s["path"]) if node and "path" in s else node
                except (LookupError, TypeError, AttributeError): got = None
                ok = node is not None and ("equals" not in s or _same(got, s["equals"])) and ("includes" not in s or s["includes"] in (got or []))
                if not ok: detail = "Not found in the project." if node is None else "Not set yet." if got is None else f"Currently: {json.dumps(got)[:120]}"
        except Exception as e: detail = str(e)[:900]
        if not ok and "miss" in s: detail = f"{s['miss']}\n{detail}"
        results.append({"label": s["label"], "ok": bool(ok), "detail": detail})
    return results
