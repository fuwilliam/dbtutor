"""Bundle dbt and its pure-Python dependencies for the browser: python runtime/build.py"""
import json, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
HERE = Path(__file__).parent; ROOT = HERE.parent; OUT = ROOT / "site/public/runtime"
SKIP = re.compile(r"(^|/)(tests?|testing)/|\.pyi$|RECORD$|^babel/locale-data/(?!root|en\.|en_US|en_001)|^networkx/.*/tests/|^dbt/adapters/.*/tests/|^dbt/include/index\.html$")
KEEP = re.compile(r"^dbt/include/|^dbt/task/|^dbt/artifacts/|^dbt/context/|^dbt/parser/|^dbt/contracts/")
OUT.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run([sys.executable, "-m", "pip", "download", "-q", "--disable-pip-version-check", "--no-deps", "--only-binary=:all:", "--platform", "any", "--python-version", "3.12", "--implementation", "py", "--abi", "none", "-d", tmp, "-r", str(HERE / "requirements.txt")], check=True)
    with zipfile.ZipFile(OUT / "dbt.zip.new", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        seen = set()
        for w in sorted(Path(tmp).glob("*.whl")):
            with zipfile.ZipFile(w) as src:
                for n in src.namelist():
                    if n.endswith("/") or n in seen or (SKIP.search(n) and not KEEP.search(n)): continue
                    seen.add(n)
                    z.writestr(n, src.read(n))
        for f in ("dbt_extractor.py", "shims.py", "sandbox.py"): z.write(HERE / f, f)
(OUT / "dbt.zip.new").replace(OUT / "dbt.zip")  # atomic, so a running test never sees half a file
files = {str(p.relative_to(ROOT / "project")): p.read_text() for p in sorted((ROOT / "project").rglob("*")) if p.is_file() and p.suffix in {".sql", ".yml", ".csv", ".md"} and not {"target", "logs", "dbt_packages"} & set(p.relative_to(ROOT / "project").parts)}
(OUT / "project.json").write_text(json.dumps(files))
print(f"dbt.zip {(OUT / 'dbt.zip').stat().st_size / 1e6:.1f} MB, project.json {len(files)} files")
