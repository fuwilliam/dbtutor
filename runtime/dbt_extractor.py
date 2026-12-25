"""Pure-Python stand-in for dbt_extractor. Handles expressions that are only ref()/source() calls; anything else
raises ExtractionError, which sends dbt to its normal Jinja path."""
import ast, re
class ExtractionError(Exception): pass
_EXPR = re.compile(r"\{\{-?(.*?)-?\}\}", re.S)
def py_extract_from_source(source):
    out = {"refs": [], "sources": set(), "configs": []}
    rest = _EXPR.sub("", source)
    if "{%" in rest or "{#" in rest or "{{" in rest: raise ExtractionError("unsupported jinja")
    for body in _EXPR.findall(source):
        try: call = ast.parse(body.strip(), mode="eval").body
        except SyntaxError as e: raise ExtractionError(str(e))
        if not (isinstance(call, ast.Call) and isinstance(call.func, ast.Name)): raise ExtractionError("not a call")
        try:
            args = [ast.literal_eval(a) for a in call.args]
            kw = {k.arg: ast.literal_eval(k.value) for k in call.keywords}
        except ValueError as e: raise ExtractionError(str(e))
        if not all(isinstance(a, str) for a in args): raise ExtractionError("non-string argument")
        if call.func.id == "ref" and len(args) in (1, 2) and set(kw) <= {"v", "version"} and len(kw) < 2:
            
            r = {"name": args[-1]}
            if len(args) == 2: r["package"] = args[0]
            if kw: r["version"] = next(iter(kw.values()))
            out["refs"].append(r)
        elif call.func.id == "source" and len(args) == 2 and not kw: out["sources"].add(tuple(args))
        else: raise ExtractionError("unsupported call")
    return out
