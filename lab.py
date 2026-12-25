"""Guided dbt exercises in your terminal: python lab.py [exercise]"""
import os, shutil, sys
from pathlib import Path
import yaml
HERE = Path(__file__).resolve().parent
WORK = HERE / "workspace"
if WORK.exists() and not (WORK / ".dbtutor").exists(): sys.exit(f"{WORK} exists but wasn't created by this script. Move it first.")
WORK.mkdir(exist_ok=True); (WORK / ".dbtutor").touch()
for d in ("project", "base", "tmp"): shutil.rmtree(WORK / d, ignore_errors=True)
os.environ["DBTUTOR_HOME"] = str(WORK)
import dbt_extractor  # noqa: E402,F401  the real one, before runtime/ (which has a browser stand-in) joins the path
sys.path.insert(0, str(HERE / "runtime"))
import sandbox  # noqa: E402

exercises = sorted((HERE / "content/exercises").glob("*.yml"))
def load(p): return yaml.safe_load(p.read_text())
def pick(name):
    hits = [i for i, p in enumerate(exercises) if name and (p.stem == name or p.stem.split("-")[0] == name or name in p.stem)]
    return hits[0] if hits else None
def start(i):
    e = load(exercises[i])
    sandbox.reset(e.get("files") or {}, e.get("setup") or [], e.get("after_setup") or {})
    print(f"\n== {e['title']} ==\n{e['learn']['text']}\n\n{e['learn']['code']}\nYour task: {e['brief']}\n\nEdit: workspace/project/{e['open']}\nTry:  " + "\n      ".join(e["try"]) + "\nThen: check, hint, solution, next, list, quit")
    return e, 0

def main():
    print("Preparing the project...")
    sandbox.init({str(p.relative_to(HERE / "project")): p.read_text() for p in (HERE / "project").rglob("*") if p.suffix in {".sql", ".yml", ".csv", ".md"} and not {"target", "logs", "dbt_packages"} & set(p.parts)})
    listing = lambda: print("\n".join(f"  {p.stem}" for p in exercises))
    i = pick(sys.argv[1]) if len(sys.argv) > 1 else None
    if i is None: listing(); i = pick(input("\nWhich one? [101] ").strip() or "101") or 0
    e, hint = start(i)
    while True:
        try: line = input("\n$ ").strip()
        except (EOFError, KeyboardInterrupt): print(); return
        if line in ("quit", "exit"): return
        elif line == "list": listing()
        elif line == "hint": print(e["hints"][min(hint, len(e["hints"]) - 1)]); hint += 1
        elif line == "solution":
            for p, t in {**(e["solution"].get("files") or {}), **(e["solution"].get("then") or {})}.items(): print(f"--- {p}\n{t}")
            print("\n".join(f"$ {c}" for c in e["solution"].get("commands") or []))
        elif line == "check":
            results = sandbox.check(e["checks"])
            for r in results: print(("PASS  " if r["ok"] else "FAIL  ") + r["label"] + (f"\n      {r['detail']}" if r["detail"] else ""))
            if all(r["ok"] for r in results): print(f"\nSolved. {e['takeaway']}\nType next to go on.")
        elif line == "next" or line.startswith("start "):
            n = i + 1 if line == "next" else pick(line[6:])
            if n is None or n >= len(exercises): print("No more exercises." if line == "next" else "No such exercise."); continue
            i = n; e, hint = start(i)
        elif line: sandbox.run(line)
if __name__ == "__main__": main()
