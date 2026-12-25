import fs from 'node:fs'; import { createRequire } from 'node:module';
import { boot } from './boot.mjs';
const site = new URL('../site/', import.meta.url);
export async function nodeRuntime(onOutput) {
  const { loadPyodide } = await import(createRequire(new URL('package.json', site)).resolve('pyodide').replace(/pyodide\.js$/, 'pyodide.mjs'));
  const warn = console.warn, log = console.log; console.log = console.warn = () => {};
  try {
    return await boot({ loadPyodide, onOutput, bundle: fs.readFileSync(new URL('public/runtime/dbt.zip', site)), project: JSON.parse(fs.readFileSync(new URL('public/runtime/project.json', site))) });
  } finally { console.log = log; console.warn = warn; }
}
