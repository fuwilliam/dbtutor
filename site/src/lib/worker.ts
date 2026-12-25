import { boot, PYODIDE_VERSION } from '../../../runtime/boot.mjs';
type Req = { id: number; fn: string; args: unknown[]; base?: string };
let call: Promise<(fn: string, ...a: unknown[]) => any> | undefined, current = 0;
const cdn = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const start = async (base: string) => {
  const { loadPyodide } = await import(/* @vite-ignore */ `${cdn}pyodide.mjs`);
  const get = async (f: string) => { const r = await fetch(`${base}runtime/${f}`); if (!r.ok) throw new Error(`Could not load ${f} (${r.status})`); return r; };
  return boot({ loadPyodide, options: { indexURL: cdn }, bundle: get('dbt.zip').then((r) => r.arrayBuffer()), project: get('project.json').then((r) => r.json()),
    onStage: (stage: string) => postMessage({ stage }), onOutput: (text: string) => postMessage({ id: current, text }) });
};
let queue = Promise.resolve();
onmessage = ({ data }: MessageEvent<Req>) => {
  queue = queue.then(async () => {
    try {
      call ??= start(data.base!); const c = await call; current = data.id;
      postMessage({ id: data.id, result: data.fn === 'boot' ? true : c(data.fn, ...data.args) });
    } catch (e) { if (data.fn === 'boot') call = undefined; postMessage({ id: data.id, error: String((e as Error).message ?? e) }); }
  });
};
