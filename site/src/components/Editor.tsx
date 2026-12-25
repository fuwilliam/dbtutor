import { useEffect, useRef } from 'preact/hooks';
import { EditorView, basicSetup } from 'codemirror'; import { Annotation, EditorState } from '@codemirror/state'; import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'; import { tags as t } from '@lezer/highlight'; import { sql } from '@codemirror/lang-sql'; import { yaml } from '@codemirror/lang-yaml';
const theme = EditorView.theme({ '&': { height: '100%', fontSize: '13px', background: 'var(--panel)', color: 'var(--ink)' }, '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.65' }, '.cm-gutters': { background: 'var(--panel)', color: 'var(--dim)', border: 'none' }, '.cm-activeLine, .cm-activeLineGutter': { background: 'color-mix(in srgb, var(--accent) 8%, transparent)' }, '&.cm-focused': { outline: '2px solid var(--accent)', outlineOffset: '-2px' }, '.cm-content': { caretColor: 'var(--ink)' }, '.cm-cursor': { borderLeftColor: 'var(--ink)' }, '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { background: 'color-mix(in srgb, var(--accent) 28%, transparent) !important' }, '.cm-tooltip': { background: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--line)' } });
const colors = syntaxHighlighting(HighlightStyle.define([{ tag: [t.keyword, t.operatorKeyword, t.definitionKeyword], color: 'var(--accent)', fontWeight: '600' }, { tag: [t.string, t.special(t.string)], color: 'var(--pass)' }, { tag: [t.number, t.bool, t.null], color: 'var(--warn)' }, { tag: t.comment, color: 'var(--dim)', fontStyle: 'italic' }, { tag: [t.propertyName, t.definition(t.propertyName)], color: 'var(--accent)' }]));
const external = Annotation.define<boolean>();
export default function Editor({ path, value, onChange }: { path: string; value: string; onChange: (v: string) => void }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<EditorView | undefined>(undefined), change = useRef(onChange), sent = useRef(new Set<string>()); change.current = onChange;
  useEffect(() => {
    const lang = /\.(ya?ml)$/.test(path) ? yaml() : path.endsWith('.sql') ? sql() : [];
    view.current = new EditorView({ parent: host.current!, state: EditorState.create({ doc: value, extensions: [basicSetup, colors, lang, theme, EditorView.contentAttributes.of({ 'aria-label': `Editing ${path}` }), EditorView.updateListener.of((u) => { if (!u.docChanged || u.transactions.some((x) => x.annotation(external))) return; const text = u.state.doc.toString(); sent.current.add(text); change.current(text); })] }) });
    sent.current.clear(); return () => view.current?.destroy();
  }, [path]);
  useEffect(() => {
    const v = view.current; if (!v) return;
    if (v.state.doc.toString() === value) { sent.current.clear(); return; }
    if (sent.current.has(value)) return; // our own earlier edit arriving late: writing it back would undo newer typing
    sent.current.clear(); v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value }, annotations: external.of(true) });
  }, [value]);
  return <div class="editor" ref={host} />;
}
