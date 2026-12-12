// code.jsx — the library's files in an editor. Ctrl+Enter runs: the program recompiles and the running
// world keeps its state (runtime.edit). Gutter glyphs mark declarations; click one to find it in the graph.
const { useState, useEffect, useRef, useMemo, useLayoutEffect } = React;
import { useHost, useFocus, Menu } from './common.jsx';
import { highlightLines } from '../highlight.js';

const GLYPH = { system: '■', signal: 'λ', state: '○', param: '◇', watch: '◎', view: '▢', thing: '△' };
const ORDER = ['main.js', 'experiments.js', 'rigid.js', 'skate/index.js', 'skate/terrain.js', 'skate/board.js', 'skate/rider.js', 'skate/controls.js', 'skate/motors.js', 'skate/assist.js', 'skate/recognizer.js', 'skate/figure.js'];
export const fileOrder = files => Object.keys(files).sort((a, b) => { const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b); });
const LH = 18;
const ui = { open: ['main.js'], active: 'main.js' };   // survives the view being closed and reopened

export function CodeView({ host }) {
  useHost(host, 4);
  const [, force] = useState(0); const rerender = () => force(x => x + 1);
  const [text, setText] = useState(host.files[ui.active] ?? '');
  const ta = useRef(null), pre = useRef(null), gut = useRef(null), sent = useRef(text), pendingLine = useRef(null);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const path = ui.active;
  if (host.files[path] == null) { ui.active = 'main.js'; if (!ui.open.includes('main.js')) ui.open.unshift('main.js'); }
  // pick up changes made elsewhere (the agent, a revert, a preset)
  if (host.files[ui.active] !== sent.current && host.files[ui.active] != null) { sent.current = host.files[ui.active]; if (text !== sent.current) setTimeout(() => setText(sent.current), 0); }
  const open = (p, line, find) => {
    if (host.files[p] == null) return;
    if (!ui.open.includes(p)) ui.open.push(p);
    ui.active = p; sent.current = host.files[p]; setText(host.files[p]); pendingLine.current = { line, find }; rerender();
  };
  useFocus(host, 'code', r => { if (r.file) open(r.file, r.line, r.find); });
  useLayoutEffect(() => {
    const pl = pendingLine.current; if (!pl || !ta.current) return; pendingLine.current = null;
    const el = ta.current, src = el.value, line = Math.max(1, pl.line || 1);
    let a = 0; for (let i = 1; i < line; i++) { const n = src.indexOf('\n', a); if (n < 0) break; a = n + 1; }
    let b = src.indexOf('\n', a); if (b < 0) b = src.length;
    if (pl.find) { const k = src.indexOf(pl.find); if (k >= 0) { a = k; b = k + pl.find.length; } }
    el.focus({ preventScroll: true }); el.setSelectionRange(a, b);
    { const v = src.slice(0, a).split('\n'); setCursor({ ln: v.length, col: v[v.length - 1].length + 1 }); }
    el.scrollTop = Math.max(0, (line - 1) * LH - el.clientHeight / 3); sync();
  });
  const sync = () => { const el = ta.current; if (!el) return; if (pre.current) pre.current.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`; if (gut.current) gut.current.style.transform = `translateY(${-el.scrollTop}px)`; };
  const change = v => { setText(v); sent.current = v; host.setFile(ui.active, v); };
  const run = () => { const r = host.build({}); if (!r.ok) { const e = r.diagnostics.find(d => d.severity === 'error'); if (e && e.src && e.src.file && host.files[e.src.file] != null) open(e.src.file, e.src.line); } };
  const insert = (s, a, b) => { const el = ta.current; el.focus(); el.setSelectionRange(a, b); if (!document.execCommand || !document.execCommand('insertText', false, s)) { const v = el.value.slice(0, a) + s + el.value.slice(b); el.value = v; el.setSelectionRange(a + s.length, a + s.length); change(v); } };
  const onKey = e => {
    const el = e.target, v = el.value, a = el.selectionStart, b = el.selectionEnd;
    if ((e.metaKey || e.ctrlKey) && (e.key === 'Enter' || e.key === 's')) { e.preventDefault(); run(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key === '/') {
      e.preventDefault(); const ls = v.lastIndexOf('\n', a - 1) + 1, le = v.indexOf('\n', b) < 0 ? v.length : v.indexOf('\n', b);
      const lines = v.slice(ls, le).split('\n'), all = lines.every(l => /^\s*\/\//.test(l) || !l.trim());
      insert(lines.map(l => all ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.replace(/^(\s*)/, '$1// ')).join('\n'), ls, le); return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (a === b && !e.shiftKey) { insert('  ', a, b); return; }
      const ls = v.lastIndexOf('\n', a - 1) + 1, le = v.indexOf('\n', b - (b > a && v[b - 1] === '\n' ? 1 : 0)) < 0 ? v.length : v.indexOf('\n', b - (b > a && v[b - 1] === '\n' ? 1 : 0));
      const lines = v.slice(ls, le).split('\n');
      insert(lines.map(l => e.shiftKey ? l.replace(/^ {1,2}/, '') : '  ' + l).join('\n'), ls, le); return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      const ls = v.lastIndexOf('\n', a - 1) + 1, ind = (v.slice(ls, a).match(/^\s*/) || [''])[0], prev = v.slice(ls, a).trimEnd();
      const extra = /[{([]$/.test(prev) ? '  ' : '';
      e.preventDefault(); insert('\n' + ind + extra, a, b); return;
    }
  };
  const lines = useMemo(() => highlightLines(text), [text]);
  const diags = host.diags.filter(d => d.src && d.src.file === path && d.severity !== 'info');
  const fail = host.rt && host.rt.failed && host.rt.failed.src && host.rt.failed.src.file === path ? host.rt.failed : null;
  const errLines = new Map(diags.map(d => [d.src.line, d.severity]));
  if (fail) errLines.set(fail.src.line, 'error');
  const decl = host.decls.get(path) || new Map();
  const bi = host.buildInfo, dirty = host.isDirty(path);
  const allDiags = host.diags.filter(d => d.severity !== 'info');
  const infos = host.diags.filter(d => d.severity === 'info');
  const files = fileOrder(host.files);
  const [newName, setNewName] = useState('');
  return <div className="tabbody col codeview">
    <div className="toolbar filebar">
      <div className="filetabs">
        {ui.open.filter(p => host.files[p] != null).map(p => <span key={p} className={'ftab' + (p === path ? ' on' : '')}>
          <button onClick={() => open(p)}>{p}{host.isDirty(p) ? ' •' : ''}</button>
          {ui.open.length > 1 && <button className="x" aria-label={'close ' + p} onClick={() => { ui.open = ui.open.filter(x => x !== p); if (ui.active === p) open(ui.open[0]); else rerender(); }}>×</button>}
        </span>)}
      </div>
      <span className="sp" />
      <Menu label="Files ▾" align="right" className="files">
        {close => <>
          <div className="mh">Library — every file is editable</div>
          {files.map(p => <button key={p} className={p === path ? 'on' : ''} onClick={() => open(p)}><span className="t">{p}</span><small>{host.files[p].split('\n').length} lines{host.isDirty(p) ? ' · edited' : ''}</small></button>)}
          <hr />
          <div className="newfile" data-keep><input placeholder="new file, e.g. skate/grind.js" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && newName.trim()) { const n = newName.trim().replace(/^\/+/, ''); const p = /\.js$/.test(n) ? n : n + '.js'; if (host.newFile(p, `// ${p}\nconst { Form, V, Q } = require('form');\n\n`)) { open(p); setNewName(''); close(); } else host.toast(p + ' already exists', true); } }} /></div>
          {dirty && <button onClick={() => { host.revertFile(path); sent.current = null; }}>Revert {path} to the preset</button>}
          {path !== 'main.js' && <button className="danger" data-keep onClick={() => { if (host.deleteFile(path)) { ui.open = ui.open.filter(x => x !== path); open('main.js'); close(); } }}>Delete {path}</button>}
        </>}
      </Menu>
      <button className={'btn' + (host.isDirty() ? ' primary' : '')} onClick={run} title="Recompile; the running world keeps its state (Ctrl+Enter)">Run <kbd>⌘↵</kbd></button>
    </div>
    <div className="ed">
      <div className="egutter"><div className="gutter-in" ref={gut}>{lines.map((_, i) => {
        const ln = i + 1, d = decl.get(ln), e = errLines.get(ln);
        return <div key={i} className={e === 'error' ? 'err' : e === 'warning' ? 'warn' : ''}>
          {d ? <button className="gl" title={d.map(x => `${x.kind} ${x.id}`).join('\n')} onClick={() => { host.select(d[0].id); host.focus({ view: 'graph' }); }}>{GLYPH[d[0].kind] || '•'}</button> : null}{ln}
        </div>;
      })}</div></div>
      <div className="code">
        <pre ref={pre} aria-hidden="true">{lines.map((h, i) => <div key={i} className={errLines.has(i + 1) ? 'ln-err' : ''} dangerouslySetInnerHTML={{ __html: h || ' ' }} />)}</pre>
        <textarea ref={ta} value={text} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" wrap="off" aria-label={'Source of ' + path}
          onChange={e => change(e.target.value)} onKeyDown={onKey} onScroll={sync}
          onSelect={e => { const v = e.target.value.slice(0, e.target.selectionStart).split('\n'); setCursor({ ln: v.length, col: v[v.length - 1].length + 1 }); }} />
      </div>
    </div>
    {allDiags.length > 0 && <div className="diags">{allDiags.map((d, i) => <button key={i} className={'diag' + (d.severity === 'error' ? ' bad' : '')} onClick={() => d.src && open(d.src.file, d.src.line)}><b>{d.severity === 'error' ? '×' : '!'}</b><span className="ln">{d.src ? `${d.src.file}:${d.src.line}` : d.code}</span><span>{d.message}</span></button>)}</div>}
    <div className="ed-foot">
      {bi ? (bi.ok ? <span><b>compiled</b> in {bi.ms.toFixed(1)} ms{bi.hot && bi.kept ? ` · hot: kept ${bi.kept.states} states, ${bi.kept.bodies} bodies, ${bi.kept.locals} system locals, ${bi.kept.nodes} expression states` : ' · fresh world'}{bi.stats ? ` · ${bi.stats.systems} systems, ${bi.stats.signals} signals over ${bi.stats.exprNodes} nodes (${bi.stats.shared} shared)` : ''}</span> : <span className="bad">does not compile: {bi.message}</span>) : <span>not compiled</span>}
      {infos.length > 0 && <span title={infos.map(d => d.message).join('\n')}>{infos.length} note{infos.length > 1 ? 's' : ''}</span>}
      <span className="sp" />
      <span>Ln {cursor.ln}, Col {cursor.col}</span>
      {dirty && <button className="link" onClick={() => { host.revertFile(path); sent.current = null; }}>revert file</button>}
    </div>
  </div>;
}
