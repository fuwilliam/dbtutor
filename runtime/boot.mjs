// Shared by the browser worker and the Node test harness, so tests exercise what learners run.
export const PYODIDE_VERSION = '0.27.7';
const NATIVE = ['ssl', 'sqlite3', 'duckdb', 'pydantic', 'rpds-py', 'msgpack', 'pyyaml', 'markupsafe', 'charset-normalizer'];
/** @param {{loadPyodide: any, options?: object, bundle: any, project: any, onStage?: (s: string) => void, onOutput?: (s: string) => void}} o
 *  @returns {Promise<(fn: string, ...args: unknown[]) => any>} */
export async function boot({ loadPyodide, options = {}, bundle, project, onStage = () => {}, onOutput = () => {} }) {
  onStage('Starting Python');
  const py = await loadPyodide({ ...options, env: { HOME: '/home/pyodide', TZ: 'UTC' } });
  onStage('Loading DuckDB');
  const [zip, files] = await Promise.all([bundle, project, py.loadPackage(NATIVE, { messageCallback() {} })]);
  onStage('Unpacking dbt Core 1.11');
  py.unpackArchive(new Uint8Array(zip), 'zip', { extractDir: py.runPython('import site; site.getsitepackages()[0]') });
  const out = new TextDecoder();
  const write = (b) => { onOutput(out.decode(b, { stream: true })); return b.length; };
  py.setStdout({ write }); py.setStderr({ write });
  onStage('Preparing the project');
  const box = py.pyimport('sandbox');
  const call = (fn, ...args) => {
    const a = args.map((x) => py.toPy(x)); const r = box[fn](...a);
    return r?.toJs ? r.toJs({ dict_converter: Object.fromEntries }) : r;
  };
  call('init', files);
  return call;
}
