// app.jsx — the workbench: header (presets, run controls, status), and the dock of views.
const { useState, useEffect, useRef, useMemo } = React;
import { useHost, Menu, saveFile } from './common.jsx';
import { Dock, tile, split, normalize, tileOf, tilesOf, addView, activate, openViews } from './dock.jsx';
import { store } from '../host.js';
import { StageView } from './stage.jsx';
import { CodeView } from './code.jsx';
import { GraphView, IRView, TracesView, EventsView, ParamsView, ExperimentsView } from './panels.jsx';
import { NotesView, DocsView, ReferenceView } from './notes.jsx';
import { BookView } from './book.jsx';
import { AgentView } from './agent.jsx';

const GROUPS = ['Basics', 'Physics', 'Tricks', 'Mechanisms', 'Game feel', 'Recognition', 'Experiments', 'Drafting', 'Mine'];
const KNOWN = ['notes', 'docs', 'book', 'code', 'agent', 'reference', 'stage', 'graph', 'ir', 'traces', 'events', 'params', 'experiments'];
export const LAYOUTS = [
  { id: 'default', label: 'Code beside the stage', make: () => split('row', [tile(['notes', 'code', 'agent', 'docs', 'book', 'reference']), split('col', [tile(['stage']), tile(['traces', 'events', 'params', 'graph', 'ir', 'experiments'])], [0.68, 0.32])], [0.36, 0.64]) },
  { id: 'stage', label: 'Stage first', make: () => split('row', [split('col', [tile(['stage']), tile(['traces', 'events', 'params'])], [0.68, 0.32]), tile(['notes', 'code', 'agent', 'docs', 'book', 'graph', 'ir', 'experiments', 'reference'])], [0.64, 0.36]) },
  { id: 'program', label: 'The program: code, graph, IR', make: () => split('row', [tile(['code', 'notes', 'agent', 'docs', 'book', 'reference']), tile(['graph', 'ir']), split('col', [tile(['stage']), tile(['traces', 'events', 'params', 'experiments'])], [0.55, 0.45])], [0.34, 0.38, 0.28]) },
  { id: 'reading', label: 'Reading the notes', make: () => split('row', [tile(['notes', 'docs', 'book', 'reference']), split('col', [tile(['stage']), tile(['code', 'agent', 'traces', 'events', 'params', 'graph', 'ir', 'experiments'])], [0.6, 0.4])], [0.46, 0.54]) },
  { id: 'lab', label: 'Experiments and traces', make: () => split('row', [tile(['code', 'notes', 'agent', 'docs', 'book', 'reference']), split('col', [tile(['experiments', 'params']), tile(['traces', 'events', 'stage', 'graph', 'ir'])], [0.5, 0.5])], [0.4, 0.6]) },
  { id: 'book', label: 'Reading the book', make: () => split('row', [tile(['book', 'notes', 'docs', 'reference']), split('col', [tile(['stage']), tile(['code', 'traces', 'events', 'params', 'agent', 'graph', 'ir', 'experiments'])], [0.62, 0.38])], [0.5, 0.5]) },
  { id: 'one', label: 'Everything in one tile', make: () => tile(['stage', 'notes', 'code', 'agent', 'docs', 'book', 'traces', 'events', 'params', 'graph', 'ir', 'experiments', 'reference'], 'stage') },
];
const NEAR = { code: ['notes', 'agent'], notes: ['code', 'docs'], docs: ['notes', 'book'], book: ['docs', 'notes'], agent: ['code', 'notes'], reference: ['notes', 'code'], stage: ['traces'], graph: ['ir', 'traces'], ir: ['graph'], traces: ['events', 'params'], events: ['traces'], params: ['traces'], experiments: ['traces', 'params'] };

export function App({ host }) {
  useHost(host, 4);
  const [layout, setLayoutRaw] = useState(() => {
    let l = normalize(store.get('layout', null) || LAYOUTS[0].make(), KNOWN);
    // layouts saved before the book existed: add its tab beside the docs once
    if (!store.get('bookTab', false)) {
      if (!openViews(l).includes('book')) { const was = new Map(tilesOf(l).map(t => [t.id, t.active])); l = addView(l, 'book', KNOWN, NEAR.book); const t = tileOf(l, 'book'); if (t && was.get(t.id)) l = activate(l, t.id, was.get(t.id)); }
      store.set('bookTab', true);
    }
    return l;
  });
  const setLayout = l => { setLayoutRaw(l); store.set('layout', l); };
  const [phone, setPhone] = useState(() => window.innerWidth < 640);
  const [phoneLayout, setPhoneLayout] = useState(() => tile(['stage', 'notes', 'book', 'code', 'agent', 'docs', 'traces', 'events', 'params', 'graph', 'ir', 'experiments', 'reference'], 'stage'));
  useEffect(() => { const h = () => setPhone(window.innerWidth < 640); window.addEventListener('resize', h); return () => window.removeEventListener('resize', h); }, []);
  // focus requests: bring the view forward, opening it if it is closed
  const seen = useRef(0);
  useEffect(() => {
    const r = host.focusReq; if (!r || r.n === seen.current || !r.view) return; seen.current = r.n;
    const L = phone ? phoneLayout : layout, set = phone ? setPhoneLayout : setLayout;
    const t = tileOf(L, r.view);
    if (t) { if (t.active !== r.view) set(activate(L, t.id, r.view)); }
    else set(addView(L, r.view, KNOWN, NEAR[r.view] || []));
  });
  // Ctrl/Cmd+Enter runs from anywhere
  useEffect(() => {
    const k = e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.defaultPrevented) { if (e.target.closest && e.target.closest('.composer')) return; e.preventDefault(); host.build({}); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [host]);
  const views = useMemo(() => [
    { id: 'notes', title: 'Notes', about: 'what this preset is about' },
    { id: 'docs', title: 'Docs', about: 'physics and maths, one topic each' },
    { id: 'book', title: 'Book', about: 'the textbook: Kickflips from First Principles' },
    { id: 'code', title: 'Code', about: 'the library, editable', badge: () => { const n = host.diags.filter(d => d.severity === 'error').length + (host.rt && host.rt.failed ? 1 : 0); return n ? { text: n, bad: true } : null; } },
    { id: 'agent', title: 'Agent', about: 'a coding agent with an eval tool' },
    { id: 'reference', title: 'Reference', about: 'the API, one page' },
    { id: 'stage', title: 'Stage', about: 'the drafting sheet you skate on' },
    { id: 'graph', title: 'Graph', about: 'dataflow between systems by phase' },
    { id: 'ir', title: 'IR', about: 'the compiled program as text' },
    { id: 'traces', title: 'Traces', about: 'signals and states over time', badge: () => host.pinned.length || null },
    { id: 'events', title: 'Events', about: 'tricks, pops, bails, errors' },
    { id: 'params', title: 'Params', about: 'every parameter, live', badge: () => { const rt = host.rt; if (!rt) return null; const n = [...rt.ir.params.values()].filter(p => rt.param(p.id) !== p.value).length; return n || null; } },
    { id: 'experiments', title: 'Experiments', about: 'parameter sweeps, headless' },
  ], [host]);
  const render = id => {
    switch (id) {
      case 'stage': return <StageView host={host} />; case 'code': return <CodeView host={host} />; case 'graph': return <GraphView host={host} />;
      case 'ir': return <IRView host={host} />; case 'traces': return <TracesView host={host} />; case 'events': return <EventsView host={host} />;
      case 'params': return <ParamsView host={host} />; case 'experiments': return <ExperimentsView host={host} />; case 'notes': return <NotesView host={host} />;
      case 'docs': return <DocsView host={host} />; case 'book': return <BookView host={host} />; case 'reference': return <ReferenceView host={host} />; case 'agent': return <AgentView host={host} />;
      default: return null;
    }
  };
  return <div id="app">
    <Header host={host} setLayout={l => phone ? setPhoneLayout(l) : setLayout(l)} phone={phone} />
    <main id="work">{phone ? <Dock layout={phoneLayout} setLayout={setPhoneLayout} views={views} known={KNOWN} render={render} /> : <Dock layout={layout} setLayout={setLayout} views={views} known={KNOWN} render={render} />}</main>
    <div className="toasts" aria-live="polite">{host.toasts.slice(-3).map(t => <div key={t.id} className={'toast' + (t.bad ? ' bad' : '')}>{t.msg}</div>)}</div>
  </div>;
}

function Header({ host, setLayout, phone }) {
  const p = host.preset, rt = host.rt, bi = host.buildInfo;
  const errs = host.diags.filter(d => d.severity === 'error').length;
  const [theme, setTheme] = useState(() => store.get('theme', 'system'));
  useEffect(() => { if (theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; store.set('theme', theme); }, [theme]);
  const score = rt && rt.ir.states.has('score/score') ? rt.read('score/score') : null, combo = rt && rt.ir.states.has('score/combo') ? rt.read('score/combo') : 0;
  return <header className="bar">
    <div className="brand">Form Skate <i>workbench</i></div>
    <PresetMenu host={host} />
    <div className="runctl">
      <button className="ibtn" onClick={() => host.setRunning(!host.running)} title={host.running ? 'Pause' : 'Play'} aria-label={host.running ? 'Pause' : 'Play'}>{host.running ? '❚❚' : '▶'}</button>
      <button className="ibtn" onClick={e => host.stepOnce(e.shiftKey ? 12 : 1)} title="Step 1/120 s (Shift: 12 steps)" aria-label="Step">⏭</button>
      <button className="ibtn" onClick={() => host.reset()} title="Reset the world (keeps the code)" aria-label="Reset">↺</button>
      <span className="clock">{rt ? rt.time.toFixed(2) : '0.00'}<em>{rt && rt.failed ? ' stopped' : ''}</em></span>
      <select value={host.speed} onChange={e => host.setSpeed(+e.target.value)} aria-label="Time scale">{[1, 0.5, 0.25, 0.1, 2].map(s => <option key={s} value={s}>{s}×</option>)}</select>
    </div>
    <button className={'btn' + (host.isDirty() ? ' primary' : '')} onClick={() => host.build({})} title="Recompile the library; the world keeps its state (Ctrl+Enter)">Run<span className="long"> <kbd>⌘↵</kbd></span></button>
    <span className="sp" />
    {bi && <button className={'pill' + (errs || (rt && rt.failed) ? ' bad' : '')} onClick={() => host.focus({ view: errs ? 'code' : 'graph' })} title={bi.ok ? 'compiled' : bi.message}>
      <b>{errs ? `${errs} error${errs > 1 ? 's' : ''}` : rt && rt.failed ? 'stopped' : 'ok'}</b><span>{bi.stats ? `${bi.stats.systems} systems · ${bi.stats.signals} signals · ${bi.stats.states} states` : ''}</span>
    </button>}
    {score != null && <span className="pill score"><b>{Math.round(score).toLocaleString()}</b><span>score{combo > 1 ? ` ×${combo}` : ''}</span></span>}
    <Menu label={<span><span className="glyph">▦</span><span className="long"> Layout</span></span>} align="right" className="layouts" btnClass="btn laymenu" title="Layouts">
      {LAYOUTS.map(l => <button key={l.id} onClick={() => setLayout(l.make())}><span>{l.label}</span></button>)}
      <p className="note">Drag a tab to move it; drop it on a tile's edge to split. The layout is kept in this browser.</p>
    </Menu>
    <button className="ibtn" title={'Theme: ' + theme} aria-label="Theme" onClick={() => setTheme(theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system')}><ThemeGlyph theme={theme} /></button>
  </header>;
}

function PresetMenu({ host }) {
  const p = host.preset; const [title, setTitle] = useState(''); const fileRef = useRef(null);
  if (!p) return null;
  const all = host.allPresets();
  const doImport = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try { host.importProject(JSON.parse(await f.text())); host.toast('Imported ' + f.name); } catch (err) { host.toast('Import failed: ' + err.message, true); }
    e.target.value = '';
  };
  return <div className="proj">
    <Menu btnClass="projbtn" className="presets" label={<><span className="pcode">{p.id}</span><span className="ptitle">{p.title}</span>{host.isDirty() || host.notesDirty() ? <span className="pcode">edited</span> : null}<span className="caret">▾</span></>}>
      {close => <>
        {GROUPS.map(g => { const list = all.filter(x => x.group === g); if (!list.length) return null; return <React.Fragment key={g}>
          <div className="grp">{g}</div>
          {list.map(x => <button key={x.id} className={x.id === p.id ? 'on' : ''} onClick={() => host.loadPreset(x.id)}><span className="code">{x.id}</span><span className="t">{x.title}</span><small>{x.about}</small></button>)}
        </React.Fragment>; })}
        <hr />
        <div className="mh">This project</div>
        <div className="newfile" data-keep><input placeholder="save as my preset: title" value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { host.saveAsMine(title.trim()); setTitle(''); close(); } }} /><button className="btn sm" onClick={() => { host.saveAsMine(title.trim()); setTitle(''); close(); }}>Save</button></div>
        {(host.isDirty() || host.notesDirty()) && <button onClick={() => host.revertAll()}><span className="t">Revert all edits</span><small>back to {p.id} as published</small></button>}
        <button onClick={() => saveFile(host, `${p.id}-${p.title.replace(/\W+/g, '-').toLowerCase()}.json`, JSON.stringify(host.exportProject(), null, 1))}><span className="t">Export project</span><small>files, notes and settings as .json</small></button>
        <button data-keep onClick={() => fileRef.current && fileRef.current.click()}><span className="t">Import project…</span><small>a .json exported from here</small></button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={doImport} />
        {p.group === 'Mine' && <button onClick={() => host.deleteMine(p.id)}><span className="t bad">Delete {p.id}</span><small>removes your saved preset</small></button>}
      </>}
    </Menu>
  </div>;
}
// drawn rather than typed: the sun, moon and half-disc glyphs are missing from many fonts
function ThemeGlyph({ theme }) {
  const p = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, 'aria-hidden': true };
  if (theme === 'light') return <svg {...p}><circle cx="8" cy="8" r="3" />{[0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return <line key={a} x1={8 + 5 * c} y1={8 + 5 * s} x2={8 + 6.8 * c} y2={8 + 6.8 * s} />; })}</svg>;
  if (theme === 'dark') return <svg {...p}><path d="M10.5 2.2A6 6 0 1 0 13.8 10 4.8 4.8 0 0 1 10.5 2.2z" /></svg>;
  return <svg {...p}><circle cx="8" cy="8" r="5.6" /><path d="M8 2.4a5.6 5.6 0 0 1 0 11.2z" fill="currentColor" stroke="none" /></svg>;
}
