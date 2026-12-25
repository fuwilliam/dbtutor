// The one real-dbt runtime for the whole site. It lives in a worker and survives client-side navigation.
import { signal } from '@preact/signals';
export type Files = Record<string, string | null>;
export interface CheckSpec { label: string; [k: string]: unknown }
export interface CheckResult { label: string; ok: boolean; detail: string }
export type Status = { state: 'idle' | 'loading' | 'ready' | 'error'; stage: string };
export const status = signal<Status>({ state: 'idle', stage: '' });
/** Bumped by every reset(), so a view can tell that another one has taken over the workspace. */
export const workspace = signal(0);
let worker: Worker | undefined, seq = 0, booting: Promise<void> | undefined;
const pending = new Map<number, { ok: (v: any) => void; no: (e: Error) => void; out?: (s: string) => void }>();
function send<T>(fn: string, args: unknown[] = [], out?: (s: string) => void): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: d }) => {
      if (d.stage) { status.value = { state: 'loading', stage: d.stage }; return; }
      const p = pending.get(d.id); if (!p) return;
      if (d.text !== undefined) { p.out?.(d.text); return; }
      pending.delete(d.id); d.error ? p.no(new Error(d.error)) : p.ok(d.result);
    };
    worker.onerror = (e) => { for (const p of pending.values()) p.no(new Error(e.message || 'The dbt worker crashed')); pending.clear(); };
  }
  return new Promise((ok, no) => { const id = ++seq; pending.set(id, { ok, no, out }); worker!.postMessage({ id, fn, args, base: import.meta.env.BASE_URL.replace(/\/?$/, '/') }); });
}
export const ready = () => (booting ??= (status.value = { state: 'loading', stage: 'Starting' }, send<void>('boot').then(() => { status.value = { state: 'ready', stage: '' }; }, (e) => { booting = undefined; status.value = { state: 'error', stage: e.message }; throw e; })));
const then = async <T,>(fn: string, args: unknown[] = [], out?: (s: string) => void) => { await ready(); return send<T>(fn, args, out); };
/** Fresh project + files; `setup` commands run silently; `after` files are written once setup is done. */
export const reset = (files: Files = {}, setup: string[] = [], after: Files = {}) => { workspace.value++; return then<void>('reset', [files, setup, after]); };
export const write = (files: Files) => then<void>('write', [files]);
/** Runs a shell line ("dbt build", "sql ...", "cat ..."); streams ANSI output; resolves to success. */
export const run = (line: string, onOutput?: (text: string) => void) => then<boolean>('run', [line], onOutput);
export const tree = () => then<Record<string, string>>('tree');
export const check = (specs: CheckSpec[]) => then<CheckResult[]>('check', [specs]);
export const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');
/** Runs quietly and returns plain-text output, e.g. for judging `dbt ls`. */
export const capture = async (line: string) => { let out = ''; const ok = await run(line, (t) => (out += t)); return { ok, out: stripAnsi(out) }; };
