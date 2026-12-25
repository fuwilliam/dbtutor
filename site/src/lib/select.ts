/**
 * dbt 1.11 node selection for the graph on the home page, checked against real `dbt ls` in runtime/test_selectors.mjs.
 * Input rule: type what follows `dbt ls`, e.g. `--select stg_a+ --exclude tag:x`. A bare selector (`stg_a+`) means --select.
 * -s, --exclude, --resource-type and a leading "dbt ls" also work. Any other flag, shell syntax or chaining is refused.
 */
export type NodeType = 'source' | 'model' | 'seed' | 'snapshot' | 'exposure';
export interface DagNode { name: string; type: NodeType; layer: number; row: number; tags?: string[]; materialized?: string }
export interface Dag { nodes: DagNode[]; edges: [from: string, to: string][] }
export class SelectorError extends Error {}
export interface ParsedInput { select: string[]; exclude: string[]; types: string[] }
export interface Criterion { at: boolean; parents: number; children: number; method: string; args: string[]; value: string } // depths: 0 = none
export interface PlacedNode extends DagNode { path?: string } // file path
const FLAGS: Record<string, keyof ParsedInput> = { '--select': 'select', '-s': 'select', '--exclude': 'exclude', '--resource-type': 'types' };
const TYPES = ['source', 'model', 'seed', 'snapshot', 'exposure'];
const METHODS = ['fqn', 'tag', 'path', 'file', 'source', 'exposure', 'config', 'resource_type'];

export function parseInput(text: string): ParsedInput {
  const out: ParsedInput = { select: [], exclude: [], types: [] };
  const words = text.trim().replace(/^dbt\s+(ls|list)\b/, '').replace(/(['"])([^'"]*)\1/g, '$2').split(/\s+/).filter(Boolean);
  if (!words.length) throw new SelectorError('Type a selector, for example stg_orders+');
  let into: keyof ParsedInput = 'select';
  for (const raw of words) {
    let word = raw; const eq = /^(--[a-z-]+)=(.*)$/.exec(raw); let flag = raw;
    if (eq) { flag = eq[1]; word = eq[2]; }
    if (flag.startsWith('-')) {
      if (!FLAGS[flag]) throw new SelectorError(`${flag} isn't available here. Use --select, --exclude or --resource-type.`);
      into = FLAGS[flag]; if (!eq) continue;
    }
    if (!/^[\w@+.:*?,/\-[\]]+$/.test(word)) throw new SelectorError(`"${word}" has characters that selectors don't use.`);
    if (/^,|,$|,,/.test(word)) throw new SelectorError('For an intersection, put a comma between two selectors with no spaces: a+,+b');
    if (into === 'types' && !TYPES.includes(word)) throw new SelectorError(`Unknown resource type "${word}".`);
    out[into].push(word);
    if (into === 'types') into = 'select';
  }
  for (const s of [...out.select, ...out.exclude]) s.split(',').forEach(parseCriterion);
  return out;
}

export function parseCriterion(raw: string): Criterion {
  const m = /^(@)?(?:(\d*)\+)?(?:([\w.]+):)?(.*?)(?:\+(\d*))?$/.exec(raw)!;
  const [, at, up, method, value, down] = m;
  if (!value) throw new SelectorError(`"${raw}" doesn't name anything.`);
  if (at && down !== undefined) throw new SelectorError('@ already includes children, so it can\'t be combined with a trailing +.');
  const parts = (method ?? (value.includes('/') ? 'path' : /\.(sql|py|csv)$/.test(value) ? 'file' : 'fqn')).split('.');
  if (!METHODS.includes(parts[0])) throw new SelectorError(`"${parts[0]}" isn't a selector method you can use here.`);
  const depth = (d?: string) => (d === undefined ? 0 : d === '' ? Infinity : Number(d));
  return { at: !!at, parents: depth(up), children: depth(down), method: parts[0], args: parts.slice(1), value };
}

const cache = new Map<string, RegExp>();
/** Python fnmatch: * and ? also cross dots. */
function fnmatch(text: string, pattern: string) {
  let re = cache.get(pattern);
  if (!re) { re = new RegExp(`^${pattern.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 's'); cache.set(pattern, re); }
  return re.test(text);
}
function fqnMatch(fqn: string[], sel: string) {
  if (fqn.at(-1) === sel) return true;
  const parts = sel.split('.'); if (fqn.length < parts.length) return false;
  for (let i = 0; i < parts.length; i++) {
    if (/[*?[\]]/.test(parts[i])) return fnmatch(fqn.slice(i).join('.'), parts.slice(i).join('.')) || (parts.length === 1 && fnmatch(fqn.at(-1)!, sel));
    if (fqn[i] !== parts[i]) return false;
  }
  return true;
}
const ROOTS = ['models', 'seeds', 'snapshots'];
export const nodePath = (n: PlacedNode) => n.path ?? (n.type === 'seed' ? `seeds/${n.name}.csv` : `models/${n.name}.${n.type === 'model' ? 'sql' : 'yml'}`);
const fqnOf = (n: PlacedNode) => { const dirs = nodePath(n).split('/').slice(0, -1); return ['roastery', ...(ROOTS.includes(dirs[0]) ? dirs.slice(1) : dirs), n.name]; };
const materialized = (n: DagNode) => n.materialized ?? (n.type === 'model' ? 'view' : n.type === 'seed' || n.type === 'snapshot' ? n.type : undefined);

function matches(n: PlacedNode, c: Criterion): boolean {
  switch (c.method) {
    case 'fqn': { if (n.type === 'source') return false; const f = fqnOf(n); return fqnMatch(f, c.value) || fqnMatch(f.slice(1), c.value); }
    case 'tag': return (n.tags ?? []).some((t) => fnmatch(t, c.value));
    case 'source': case 'exposure': {
      if (n.type !== c.method) return false;
      const parts = c.value.split('.'), max = c.method === 'source' ? 3 : 2; if (parts.length > max) throw new SelectorError(`"${c.value}" has too many parts for ${c.method}:`);
      const full = c.method === 'source' ? ['roastery', ...n.name.split('.')] : ['roastery', n.name];
      return (c.method === 'source' && parts.length === 1 ? fnmatch(full[1], parts[0]) : parts.every((p, i) => fnmatch(full[full.length - parts.length + i], p)));
    }
    case 'path': { const want = c.value.replace(/\/+$/, '').split('/'), have = nodePath(n).split('/'); return want.length <= have.length && want.every((w, i) => fnmatch(have[i], w)); }
    case 'file': { const f = nodePath(n).split('/').at(-1)!; return fnmatch(f, c.value) || fnmatch(f.replace(/\.\w+$/, ''), c.value); }
    case 'config': return c.args.join('.') === 'materialized' && materialized(n) === c.value;
    case 'resource_type': return n.type === c.value;
  }
  return false;
}

/** Bitmask evaluator (up to 31 nodes). */
export class Evaluator {
  names: string[]; full: number; private up: number[]; private down: number[]; private nodes: PlacedNode[];
  constructor(dag: Dag) {
    this.nodes = dag.nodes; this.names = dag.nodes.map((n) => n.name); if (this.names.length > 31) throw new Error('Too many nodes');
    this.full = 2 ** this.names.length - 1; this.up = this.names.map(() => 0); this.down = this.names.map(() => 0);
    const at = new Map(this.names.map((n, i) => [n, i]));
    for (const [a, b] of dag.edges) { this.up[at.get(b)!] |= 1 << at.get(a)!; this.down[at.get(a)!] |= 1 << at.get(b)!; }
  }
  /** Adds ancestors (up) and descendants (down) to a mask, to the given depths. */
  relatives(m: number, up: number, down: number) { return m | (up ? this.spread(m, this.up, up) : 0) | (down ? this.spread(m, this.down, down) : 0); }
  at(m: number) { return this.spread(this.spread(m, this.down, Infinity), this.up, Infinity); }
  private spread(mask: number, step: number[], depth: number) { let all = mask, edge = mask; for (let d = 0; d < depth && edge; d++) { let next = 0; for (let i = 0; i < step.length; i++) if (edge & (1 << i)) next |= step[i]; edge = next & ~all; all |= next; } return all; }
  criterion(raw: string) {
    const c = parseCriterion(raw); let m = 0; this.nodes.forEach((n, i) => { if (matches(n, c)) m |= 1 << i; });
    return c.at ? this.at(m) : this.relatives(m, c.parents, c.children);
  }
  union(specs: string[]) { return specs.reduce((u, s) => u | s.split(',').reduce((x, c) => x & this.criterion(c), this.full), 0); }
  input(p: ParsedInput) {
    let m = (p.select.length ? this.union(p.select) : this.full) & ~this.union(p.exclude);
    if (p.types.length) this.nodes.forEach((n, i) => { if (!p.types.includes(n.type)) m &= ~(1 << i); });
    return m;
  }
  list(mask: number) { return this.names.filter((_, i) => mask & (1 << i)); }
}
/** Names selected by the typed text, in DAG order. Throws SelectorError with a readable message on bad input. */
export const select = (dag: Dag, text: string): string[] => { const ev = new Evaluator(dag); return ev.list(ev.input(parseInput(text))); };

