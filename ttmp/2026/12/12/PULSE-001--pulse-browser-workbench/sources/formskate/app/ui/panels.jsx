// panels.jsx — the program seen from the inside: the dataflow graph and inspector, the IR, traces,
// events, parameters and experiments.
const { useState, useEffect, useRef, useMemo } = React;
import { useHost, useFocus, Seg, Tog } from './common.jsx';
import { fmt } from '../host.js';

// ============================================================ graph
const NW = 168, NH = 40, CG = 64, RG = 14, TOP = 34;
function graphModel(exec) {
  const ir = exec.ir, nodes = new Map(), edges = new Map();
  const phases = ir.phases.slice();
  const col = new Map(phases.map((p, i) => [p, i]));
  const add = (id, o) => { nodes.set(id, Object.assign({ id, col: 0, kind: 'system' }, o)); };
  // when each node runs in the step: systems in scheduled order; signals at the start of their phase, watches at the start of observe
  const at = new Map(); let k = 0;
  for (const p of ir.schedule || []) { at.set('phase:' + p.phase, k++); for (const s of p.systems) at.set(s.id, k++); }
  for (const s of ir.systems.values()) add(s.id, { kind: 'system', col: col.get(s.phase) ?? 0, label: s.id, sub: s.phase + (s.every ? ` · every ${+(s.every * 1000).toFixed(0)} ms` : ''), src: s.src, at: at.get(s.id) ?? 0 });
  // signals, grouped by the component that derived them
  const sigGroup = id => 'signals:' + (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : '(top)');
  for (const s of ir.signals.values()) { const g = sigGroup(s.id); if (!nodes.has(g)) add(g, { kind: 'signals', col: col.get('signals') ?? phases.length - 2, label: g.slice(8), sub: '', members: [], at: at.get('phase:signals') ?? 0 }); nodes.get(g).members.push(s.id); }
  for (const n of nodes.values()) if (n.kind === 'signals') n.sub = `${n.members.length} signal${n.members.length > 1 ? 's' : ''}`;
  for (const w of ir.watches.values()) add(w.id, { kind: 'watch', col: col.get('observe') ?? phases.length - 1, label: w.id, sub: 'watch · ' + w.reads.size + ' reads', src: w.src, at: at.get('phase:observe') ?? 0 });
  // who writes and who reads each ref
  const writers = new Map(), readers = new Map();
  const push = (m, k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  for (const s of ir.systems.values()) { for (const w of s.writes) push(writers, w.ref, s.id); for (const r of s.reads) push(readers, ir.signals.has(r) ? '§' + r : r, s.id); }
  // expression nodes: what states, params and things each signal group reads
  const nodeReads = (n, out, seen = new Set()) => { if (seen.has(n.index)) return; seen.add(n.index); if (n.op === 'state') out.add(n.params.id); else if (n.params && n.params.ref) out.add(n.params.ref.split('/').length > 2 ? n.params.ref : n.params.ref + '.pose'); for (const a of n.args) nodeReads(ir.expr.nodes[a], out, seen); };
  for (const s of ir.signals.values()) { const rs = new Set(); nodeReads(s.node, rs); for (const r of rs) push(readers, r, sigGroup(s.id)); push(writers, '§' + s.id, sigGroup(s.id)); }
  for (const w of ir.watches.values()) for (const h of w.reads.values()) { const id = h && h.id; if (id && ir.signals.has(id)) push(readers, '§' + id, w.id); else if (id) push(readers, id, w.id); }
  // the physics system reads forces and writes poses of every dynamic thing
  const phys = [...ir.systems.values()].find(s => s.phase === 'physics');
  if (phys) for (const t of ir.things.values()) if (t.body && t.body.type !== 'kinematic') push(writers, t.id + '.pose', phys.id);
  for (const [ref, ws] of writers) {
    const rs = readers.get(ref) || (ref.endsWith('.pose') ? null : null); if (!rs) continue;
    for (const w of ws) for (const r of rs) {
      if (w === r || !nodes.has(w) || !nodes.has(r)) continue;
      // stale: the reader runs before the writer in the step, so it sees the value from the step before
      const k = w + '→' + r; if (!edges.has(k)) edges.set(k, { from: w, to: r, refs: [], stale: nodes.get(r).at <= nodes.get(w).at });
      edges.get(k).refs.push(ref.replace(/^§/, ''));
    }
  }
  // forces: every system that writes a thing's forces feeds the physics step
  if (phys) for (const s of ir.systems.values()) for (const w of s.writes) if (/\.forces$/.test(w.ref) && s.id !== phys.id) { const k = s.id + '→' + phys.id; if (!edges.has(k)) edges.set(k, { from: s.id, to: phys.id, refs: [], stale: false }); edges.get(k).refs.push(w.ref); }
  // layout: columns by phase, rows by declaration order
  const cols = phases.map(() => []);
  for (const n of nodes.values()) cols[Math.min(n.col, cols.length - 1)].push(n);
  let maxRows = 0;
  cols.forEach((c, i) => { c.forEach((n, j) => { n.x = 16 + i * (NW + CG); n.y = TOP + j * (NH + RG); }); maxRows = Math.max(maxRows, c.length); });
  return { nodes: [...nodes.values()], edges: [...edges.values()], phases, W: 16 + phases.length * (NW + CG), H: TOP + maxRows * (NH + RG) + 40 };
}
export function GraphView({ host }) {
  useHost(host, 4);
  const exec = host.exec;
  const model = useMemo(() => exec ? graphModel(exec) : null, [exec]);
  if (!model) return <div className="tabbody"><p className="empty padded">The program does not compile yet.</p></div>;
  const sel = host.selection, selNode = model.nodes.find(n => n.id === sel || (n.members && n.members.includes(sel)));
  const byId = Object.fromEntries(model.nodes.map(n => [n.id, n]));
  return <div className="tabbody page">
    <div className="stagewrap">
      <div className="toolbar"><span className="lbl">Dataflow: systems by phase, edges carry the states and signals one writes and another reads. Dashed edges: the reader runs before the writer in the step, so it sees last step's value.</span></div>
      <div className="diagram graphscroll">
        <svg className="graph" width={model.W} height={model.H}>
          <defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" className="ahead" /></marker></defs>
          {model.phases.map((p, i) => <text key={p} className="colhd" x={16 + i * (NW + CG)} y={18}>{i + 1}. {p}</text>)}
          {model.edges.map((e, i) => {
            const a = byId[e.from], b = byId[e.to]; const back = b.x <= a.x, stale = e.stale;
            const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2;
            const d = back ? `M${x1},${y1} C${x1 + 50},${y1 + 60} ${x2 - 50},${y2 + 60} ${x2},${y2}` : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
            const on = selNode && (e.from === selNode.id || e.to === selNode.id);
            const lab = e.refs.map(r => r.split('/').pop()).filter((v, k, s) => s.indexOf(v) === k);
            return <g key={i} className={'edge' + (stale ? ' dash' : '') + (on ? ' sel' : '')} onClick={() => host.select(e.from)}>
              <path d={d} markerEnd="url(#ah)" /><title>{e.from} → {e.to}{'\n'}{e.refs.join('\n')}</title>
              {on && <g className="elabel"><text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4}>{lab.slice(0, 2).join(', ')}{lab.length > 2 ? ` +${lab.length - 2}` : ''}</text></g>}
            </g>;
          })}
          {model.nodes.map(n => <g key={n.id} className={'node ' + n.kind + (selNode && selNode.id === n.id ? ' sel' : '') + (host.rt && host.rt.failed && host.rt.failed.system === n.id ? ' bad' : '')} transform={`translate(${n.x},${n.y})`} onClick={() => host.select(n.id)}>
            <rect width={NW} height={NH} rx={n.kind === 'signals' ? 10 : 0} />{n.kind === 'watch' && <path className="corner" d={`M${NW - 10},0 L${NW},0 L${NW},10`} />}
            <text className="nl" x={8} y={16}>{n.label.length > 24 ? '…' + n.label.slice(-23) : n.label}</text>
            <text className="ns" x={8} y={31}>{n.kind === 'system' ? n.sub : n.kind === 'signals' ? 'λ ' + n.sub : n.sub}</text>
          </g>)}
        </svg>
      </div>
    </div>
    <Inspector host={host} id={sel} group={selNode && selNode.kind === 'signals' ? selNode : null} />
  </div>;
}
export function Inspector({ host, id, group }) {
  if (!id || !host.exec) return <aside className="side"><div className="block"><header><h2>Inspector</h2></header><p className="note">Select a node in the graph, a glyph in the code gutter, or a <code>lab:node</code> link. You see what it reads and writes, where it was declared, and its live state.</p></div></aside>;
  if (group) {
    return <aside className="side"><div className="block"><header><h2>{group.label}</h2><span className="sub">{group.sub}</span></header>
      <p className="note">Signals are expressions over the world, compiled into one shared DAG and evaluated once per step in the <b>signals</b> phase.</p></div>
      {group.members.map(m => { const d = host.exec.describe(m); let v = null; try { v = host.rt.read(m); } catch (e) { } return <div className="block" key={m}>
        <header><button className="linkhd" onClick={() => host.pin(m)} title="pin as a trace"><h2>{m.split('/').pop()}</h2></button><span className="sub">{d.type}{d.stateful ? ' · stateful' : ''}</span></header>
        <code className="exprtxt">{d.expr}</code>
        <dl className="kv"><dt>value</dt><dd>{fmt(v, 3)}</dd><dt>node</dt><dd>{d.node}</dd></dl>
        <div className="actions"><button className="link" onClick={() => host.pin(m)}>pin trace</button>{d.src && <button className="link" onClick={() => host.openFile(d.src.file, d.src.line)}>{d.src.file}:{d.src.line}</button>}</div>
      </div>; })}
    </aside>;
  }
  const d = host.exec.describe(id);
  if (!d) return <aside className="side"><div className="block"><p className="empty">{id} is not a node of this program.</p></div></aside>;
  let live = null; try { live = host.rt ? host.rt.inspectNodes(id).find(x => x.id === id) : null; } catch (e) { }
  const spec = host.exec.ir.systems.get(id);
  const ref = r => { const base = r.replace(/ \(additive\)$/, '').replace(/\.(forces|pose|velocity)$/, ''); const known = host.exec.ir.ids.has(base); return <button key={r} className={'nid' + (known ? '' : ' dim')} onClick={() => known && host.select(base)}>{r}</button>; };
  return <aside className="side">
    <div className="block">
      <header><h2>{id}</h2><span className="sub">{d.kind}{d.phase ? ' · ' + d.phase : ''}{d.type ? ' · ' + d.type : ''}</span></header>
      {spec && spec.doc && <p className="note">{spec.doc}</p>}
      {d.src && <div className="actions"><button className="link strong" onClick={() => host.openFile(d.src.file, (spec && spec.tickSrc && spec.tickSrc.file === d.src.file ? d.src.line : d.src.line))}>{d.src.file}:{d.src.line}</button>{spec && spec.tickSrc && <button className="link" onClick={() => host.openFile(spec.tickSrc.file, spec.tickSrc.line)}>tick at {spec.tickSrc.line}</button>}</div>}
    </div>
    {d.reads && d.reads.length > 0 && <div className="block"><header><h2>Reads</h2><span className="sub">{d.reads.length}</span></header><div className="refs">{d.reads.map(ref)}</div></div>}
    {d.writes && d.writes.length > 0 && <div className="block"><header><h2>Writes</h2><span className="sub">{d.writes.length}</span></header><div className="refs">{d.writes.map(ref)}</div></div>}
    {d.expr && <div className="block"><header><h2>Expression</h2></header><code className="exprtxt">{d.expr}</code></div>}
    {live && <div className="block"><header><h2>Live</h2><span className="sub">t = {host.rt.time.toFixed(2)} s</span></header>
      <dl className="kv">
        {live.live.value !== undefined && <><dt>value</dt><dd>{fmt(live.live.value, 3)}</dd></>}
        {live.live.msPerStep !== undefined && <><dt>ms / step</dt><dd>{live.live.msPerStep.toFixed(4)}</dd><dt>calls</dt><dd>{live.live.calls}</dd></>}
        {live.live.local && Object.entries(live.live.local).slice(0, 14).map(([k, v]) => <React.Fragment key={k}><dt>local.{k}</dt><dd>{fmt(v, 3)}</dd></React.Fragment>)}
      </dl>
      {(d.kind === 'state' || d.kind === 'signal') && <div className="actions"><button className="link" onClick={() => host.pin(id)}>pin trace</button></div>}
    </div>}
    {d.kind === 'param' && <div className="block"><header><h2>Range</h2></header><dl className="kv"><dt>default</dt><dd>{fmt(d.value, 3)}</dd><dt>min · max</dt><dd>{d.min} · {d.max}</dd><dt>unit</dt><dd>{d.unit || '—'}</dd></dl><div className="actions"><button className="link" onClick={() => host.focus({ view: 'params', id })}>open in Params</button></div></div>}
  </aside>;
}

// ============================================================ IR
export function IRView({ host }) {
  useHost(host, 2);
  const exec = host.exec, [hl, setHl] = useState(null), [q, setQ] = useState('');
  const text = useMemo(() => exec ? exec.irText() : '', [exec]);
  if (!exec) return <div className="tabbody"><p className="empty padded">The program does not compile yet.</p></div>;
  const ids = exec.ir.ids;
  const lines = text.split('\n').filter(l => !q || l.toLowerCase().includes(q.toLowerCase()));
  const tok = (l, i) => {
    const parts = l.split(/([\w/.-]+)/);
    return parts.map((p, k) => {
      if (/^n\d+$/.test(p)) return <button key={k} className={'nid' + (hl === p ? ' on' : '')} onClick={() => setHl(hl === p ? null : p)}>{p}</button>;
      if (ids.has(p)) return <button key={k} className={'nid' + (host.selection === p ? ' on' : '')} onClick={() => host.select(p)}>{p}</button>;
      return p;
    });
  };
  return <div className="tabbody page">
    <div className="stagewrap">
      <div className="toolbar"><input className="filter" placeholder="filter lines" value={q} onChange={e => setQ(e.target.value)} /><span className="lbl">{exec.stats.exprNodes} expression nodes for {exec.ir.expr.requests} requests: hash-consing shares {exec.stats.shared}.</span></div>
      <div className="scroll"><pre className="irtext">{lines.map((l, i) => <div key={i} className={(l.startsWith('#') ? 'cm ' : '') + (hl && (l.startsWith(hl + ' ') || l.includes('# ' + hl)) ? 'hl' : '')}>{tok(l, i)}</div>)}</pre></div>
    </div>
    <Inspector host={host} id={host.selection} />
  </div>;
}

// ============================================================ traces
const WINDOWS = [2, 5, 10, 20];
export function TracesView({ host }) {
  useHost(host, 3);
  const [win, setWin] = useState(5), [filter, setFilter] = useState(''), [freeze, setFreeze] = useState(false);
  const chans = host.channels();
  const cand = chans.filter(c => !host.pinned.includes(c.id) && (!filter || c.id.toLowerCase().includes(filter.toLowerCase()))).slice(0, 60);
  return <div className="tabbody col traces">
    <div className="toolbar">
      <Seg small value={win} options={WINDOWS.map(w => ({ value: w, label: w + ' s' }))} onChange={setWin} label="Window" />
      <Tog on={freeze} onClick={() => setFreeze(!freeze)} title="Stop scrolling (the simulation keeps running)">Freeze</Tog>
      <input className="filter" placeholder="add a trace: filter signals and states" value={filter} onChange={e => setFilter(e.target.value)} />
      {filter && <div className="addlist">{cand.map(c => <button key={c.id} className="btn sm" onClick={() => { host.pin(c.id); setFilter(''); }}>{c.id} <small>{c.type}</small></button>)}</div>}
    </div>
    <div className="scroll">
      {host.pinned.length ? host.pinned.map(id => <TraceRow key={id} host={host} id={id} win={win} freeze={freeze} />) : <p className="empty padded">No traces pinned. Type above to add one, or click <i>pin trace</i> in the inspector. Every signal and every numeric state is recorded for the last 20 s, pinned or not.</p>}
    </div>
  </div>;
}
function TraceRow({ host, id, win, freeze }) {
  const cv = useRef(null), info = useRef(null);
  useEffect(() => {
    let acc = 0, frozenAt = null;
    const draw = (dt) => {
      acc += dt || 0; if (acc < 1 / 24) return; acc = 0;
      const rt = host.rt, c = cv.current; if (!rt || !c) return;
      const t1 = freeze ? (frozenAt ??= rt.time) : (frozenAt = null, rt.time), t0 = t1 - win;
      const s = rt.traces.series(id, t0, t1);
      const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(r.width * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
      const g = c.getContext('2d'), W = r.width, H = r.height; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const css = getComputedStyle(c), ink = css.getPropertyValue('--ink').trim(), mut = css.getPropertyValue('--ink-2').trim(), rule = css.getPropertyValue('--rule').trim(), acc2 = css.getPropertyValue('--accent').trim();
      if (!s || !s.t.length) { if (info.current) info.current.textContent = 'no samples yet'; return; }
      const dims = s.dims, series = dims === 1 ? [s.v.map(Number)] : [0, 1, 2].slice(0, dims).map(k => s.v.map(v => v[k]));
      let lo = Infinity, hi = -Infinity; for (const ser of series) for (const v of ser) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (!Number.isFinite(lo)) { lo = 0; hi = 1; } if (hi - lo < 1e-6) { hi += 0.5; lo -= 0.5; }
      const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
      const X = t => (t - t0) / win * W, Y = v => H - 4 - (v - lo) / (hi - lo) * (H - 8);
      g.strokeStyle = rule; g.lineWidth = 1; if (lo < 0 && hi > 0) { g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke(); }
      // trick and bail events as ticks
      for (const ev of rt.events.list({ since: t0 })) if (ev.type === 'trick' || ev.type === 'bail' || ev.type === 'pop') { const x = X(ev.t); g.strokeStyle = ev.type === 'bail' ? acc2 : mut; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.setLineDash([]); if (ev.type === 'trick') { g.fillStyle = mut; g.font = '9px Arial'; g.fillText(ev.data.name, x + 3, 9); } }
      const dashes = [[], [4, 3], [1, 2]];
      series.forEach((ser, k) => { g.strokeStyle = k ? mut : ink; g.setLineDash(dashes[k]); g.lineWidth = 1.2; g.beginPath(); let on = false; for (let i = 0; i < ser.length; i++) { const v = ser[i]; if (!Number.isFinite(v)) { on = false; continue; } const x = X(s.t[i]), y = Y(v); on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } g.stroke(); });
      g.setLineDash([]);
      const last = s.v[s.v.length - 1];
      if (info.current) info.current.textContent = `${fmt(last, 3)}   range ${fmt(lo + pad, 2)} … ${fmt(hi - pad, 2)}${dims > 1 ? '   x solid · y dashed · z dotted' : ''}`;
    };
    return host.onFrame(draw);
  }, [host, id, win, freeze]);
  const d = host.exec && host.exec.describe(id);
  return <div className="trace">
    <div className="trace-h"><button className="linkhd" onClick={() => host.select(id)}><b>{id}</b></button><span className="sub">{d ? d.kind + ' · ' + d.type : ''}</span><span className="tv" ref={info} /><button className="x" aria-label={'unpin ' + id} onClick={() => host.unpin(id)}>×</button></div>
    <canvas ref={cv} className="spark" />
  </div>;
}

// ============================================================ events
const EV_TYPES = ['trick', 'pop', 'tailStrike', 'flick', 'scoop', 'wrap', 'catch', 'takeoff', 'land', 'bail', 'respawn', 'error', 'diagnostic', 'edit', 'param', 'log', 'plot'];
export function EventsView({ host }) {
  useHost(host, 3);
  const [types, setTypes] = useState(new Set(['trick', 'pop', 'flick', 'scoop', 'wrap', 'catch', 'land', 'bail', 'respawn', 'error', 'diagnostic', 'edit', 'log'])), [q, setQ] = useState(''), [open, setOpen] = useState(null);
  const rt = host.rt; if (!rt) return <div className="tabbody"><p className="empty padded">Not running.</p></div>;
  const present = [...rt.events.byType.keys()];
  const all = Array.from(new Set(EV_TYPES.filter(t => present.includes(t)).concat(present)));
  const list = rt.events.log.filter(e => types.has(e.type) && (!q || (e.type + ' ' + (e.source || '') + ' ' + JSON.stringify(e.data)).toLowerCase().includes(q.toLowerCase()))).slice(-300).reverse();
  const summary = d => d == null ? '' : typeof d !== 'object' ? String(d) : d.name ? `${d.name}${d.landed === false ? ' (bail)' : ''} · flip ${fmt(d.measurements.flip)} shove ${fmt(d.measurements.shove)} wrap ${fmt(d.measurements.wrap)} air ${fmt(d.measurements.air)} s` : Object.entries(d).filter(([k]) => !['from', 'to', 'at'].includes(k)).map(([k, v]) => `${k} ${typeof v === 'number' ? +v.toFixed(3) : typeof v === 'object' ? JSON.stringify(v, (kk, x) => typeof x === 'number' ? +x.toFixed(3) : x) : v}`).join(' · ');
  return <div className="tabbody col events">
    <div className="toolbar">
      <div className="chips evchips">{all.map(t => <button key={t} className={types.has(t) ? 'on' : ''} onClick={() => { const s = new Set(types); s.has(t) ? s.delete(t) : s.add(t); setTypes(s); }}>{t} <small>{(rt.events.byType.get(t) || []).length}</small></button>)}</div>
      <input className="evsearch" placeholder="search" value={q} onChange={e => setQ(e.target.value)} />
      <button className="btn sm" onClick={() => { rt.events.clear(); host.notify(); }}>Clear</button>
    </div>
    <div className="evlist">{list.map(e => <React.Fragment key={e.seq}>
      <div className={'ev' + (e.type === 'error' || e.type === 'bail' || (e.data && e.data.landed === false) ? ' bad' : '') + (open === e.seq ? ' sel' : '')} onClick={() => setOpen(open === e.seq ? null : e.seq)}>
        <span className="t">{e.t.toFixed(3)}</span><span className="kd">{e.type}</span><span className="what">{summary(e.data)}<span className="s"> — {e.source}</span></span>
      </div>
      {open === e.seq && <pre className="src evdetail">{JSON.stringify(e.data, (k, x) => typeof x === 'number' ? +x.toFixed(4) : x, 2)}</pre>}
    </React.Fragment>)}</div>
  </div>;
}

// ============================================================ params
export function ParamsView({ host }) {
  useHost(host, 4);
  const [q, setQ] = useState(''), [changed, setChanged] = useState(false), [hl, setHl] = useState(null);
  useFocus(host, 'params', r => { if (r.id) { setHl(r.id); setQ(''); setTimeout(() => { const el = document.querySelector(`[data-param="${CSS.escape(r.id)}"]`); if (el) el.scrollIntoView({ block: 'center' }); }, 30); } });
  const rt = host.rt; if (!rt) return <div className="tabbody"><p className="empty padded">Not running.</p></div>;
  const ps = [...rt.ir.params.values()].filter(p => (!q || (p.id + ' ' + p.label).toLowerCase().includes(q.toLowerCase())) && (!changed || rt.param(p.id) !== p.value));
  const groups = new Map(); for (const p of ps) { const g = p.id.includes('/') ? p.id.slice(0, p.id.lastIndexOf('/')) : '(top)'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); }
  const nChanged = [...rt.ir.params.values()].filter(p => rt.param(p.id) !== p.value).length;
  return <div className="tabbody col">
    <div className="toolbar"><input className="filter" placeholder="filter" value={q} onChange={e => setQ(e.target.value)} /><Tog on={changed} onClick={() => setChanged(!changed)}>Changed ({nChanged})</Tog>
      {nChanged > 0 && <button className="btn sm" onClick={() => { for (const p of rt.ir.params.values()) if (rt.param(p.id) !== p.value) rt.setParam(p.id, p.value); host.notify(); }}>Reset all</button>}
      <span className="lbl">Live: a change takes effect on the next step. Edit the code to change a default.</span></div>
    <div className="scroll paramlist">
      {[...groups].map(([g, list]) => <div key={g}><div className="psub">{g}</div>{list.map(p => {
        const v = rt.param(p.id), ch = v !== p.value;
        return <div key={p.id} data-param={p.id} className={'prow' + (hl === p.id ? ' hl' : '')}>
          <span className="pn" title={p.id + (p.doc ? '\n' + p.doc : '')}>{p.label} <i>{p.id.split('/').pop()}</i></span>
          <span className="pc"><input type="range" min={p.min} max={p.max} step={p.step || (p.max - p.min) / 200} value={v} onChange={e => { rt.setParam(p.id, +e.target.value); host.notify(); }} aria-label={p.label} /></span>
          <span className="pv">{+(+v).toFixed(4)}{p.unit ? ' ' + p.unit : ''}</span>
          <button className="tabact" disabled={!ch} title={'default ' + p.value} onClick={() => { rt.setParam(p.id, p.value); host.notify(); }}>{ch ? '↺' : ''}</button>
        </div>;
      })}</div>)}
      {!ps.length && <p className="empty padded">No parameters match.</p>}
    </div>
  </div>;
}

// ============================================================ experiments
const results = {};   // key → { rows, at, ms }
export function ExperimentsView({ host }) {
  useHost(host, 3);
  const [running, setRunning] = useState(null), [prog, setProg] = useState(0), [show, setShow] = useState(null), [, force] = useState(0);
  const ctl = useRef(null);
  const ex = useMemo(() => host.experiments(), [host.files['experiments.js'], host.files['main.js'], host.version > 0 && host.buildInfo && host.buildInfo.at]);
  const run = async (e) => {
    if (running) return; ctl.current = new AbortController(); setRunning(e.key); setProg(0); setShow(e.key);
    const t0 = performance.now();
    try { const rows = await e.exp.collect({ budgetMs: 30, signal: ctl.current.signal, onProgress: (i, n) => setProg(i / n) }); results[e.key] = { rows, at: Date.now(), ms: performance.now() - t0 }; }
    catch (err) { host.toast(err.message, true); }
    setRunning(null); force(x => x + 1);
  };
  const clipRef = useRef(null), scoreRef = useRef(null);
  useFocus(host, 'experiments', r => {
    if (r.clipScores) { setTimeout(() => { if (clipRef.current) clipRef.current.scrollIntoView({ block: 'start', behavior: 'smooth' }); if (r.autoscore && scoreRef.current) scoreRef.current(); }, 60); return; }
    if (r.rows && r.show) { results[r.show] = { rows: r.rows, at: Date.now(), ms: 0 }; setShow(r.show); } else if (r.run) { const e = ex.list.find(x => x.key === r.run || x.name === r.run); if (e) run(e); else host.toast('no experiment ' + r.run, true); }
  });
  const cur = show && results[show], resRef = useRef(null);
  // bring fresh results into view: in a short tile they sit below the list
  useEffect(() => { if (cur && resRef.current) { const sc = resRef.current.closest('.scroll'); if (sc) sc.scrollTo({ top: Math.max(0, resRef.current.offsetTop - sc.offsetTop - 8), behavior: 'smooth' }); } }, [cur && cur.at]);
  return <div className="tabbody col">
    <div className="toolbar"><span className="lbl">Experiments are exported from <button className="link" onClick={() => host.openFile('experiments.js', 1)}>experiments.js</button>: many headless runs, each a fresh world.</span></div>
    <div className="scroll">
      {ex.error && <div className="fail padded"><b>experiments.js does not load:</b> {ex.error.message}</div>}
      {!ex.error && !ex.list.length && <p className="empty padded">This preset has no experiments. Add <code>experiments.js</code> exporting <code>Experiment.from(…)</code> values.</p>}
      <div className="explist">{ex.list.map(e => <div key={e.key} className={'exprow' + (show === e.key ? ' on' : '')}>
        <button className="linkhd" onClick={() => setShow(e.key)}><b>{e.name}</b></button><span className="sub">{e.size} runs{results[e.key] ? ` · last run ${(results[e.key].ms / 1000).toFixed(1)} s` : ''}</span>
        <span className="sp" />
        {running === e.key ? <><span className="meter expmeter"><i style={{ width: (prog * 100).toFixed(0) + '%' }} /></span><button className="btn sm" onClick={() => ctl.current.abort()}>Stop</button></> : <button className="btn sm primary" disabled={!!running} onClick={() => run(e)}>Run</button>}
      </div>)}</div>
      <ClipScores host={host} boxRef={clipRef} scoreRef={scoreRef} />
      {cur && <div ref={resRef}><div className="reshd"><b>{(ex.list.find(e => e.key === show) || { name: show }).name}</b><span className="sub">{cur.rows.length} runs</span></div><ResultTable key={show + cur.at} rows={cur.rows} host={host} /></div>}
    </div>
  </div>;
}
// depth order on a clip: every strategy in depth-order.js (and the oracle) against the per-pixel truth
const CAMS = [['axo', 'axonometric'], ['axo-track', 'axonometric + Track'], ['side-track', 'side + Track'], ['front', 'front']];
function ClipScores({ host, boxRef, scoreRef }) {
  const [cams, setCams] = useState(['axo', 'side-track']), [stride, setStride] = useState(2), ctl = useRef(null);
  const clip = host.clip, busy = host.clipBusy, sc = host.scores;
  const score = async () => {
    if (!host.clip || host.clipBusy) return; ctl.current = new AbortController();
    try { await host.scoreClip({ cameras: cams, stride, signal: ctl.current.signal }); } catch (e) { host.toast(e.message, true); }
  };
  scoreRef.current = score;
  const rows = sc ? sc.rows.map(r => ({ inputParams: { strategy: r.strategy, camera: r.camera }, seed: 1, result: { misdrawn_cm2: r.misdrawn_cm2, misdrawn_pct: r.misdrawn_pct, foot_under_pct: r.foot_under_pct, false_changes_per_s: r.false_changes_per_s } })) : null;
  return <div className="clipscores" ref={boxRef}>
    <div className="reshd"><b>Depth order on a clip</b><span className="sub">{clip ? `${clip.name} · ${clip.frames.length} frames · ${(clip.t1 - clip.t0).toFixed(1)} s` : 'no clip yet'}</span></div>
    <p className="lbl padded-x">Each strategy in <button className="link" onClick={() => host.openFile('depth-order.js', 1)}>depth-order.js</button> draws every frame of the clip from each camera; a depth raster at 1 cm says what is really in front. Misdrawn area is per frame; the foot column counts frames with the front foot drawn under the deck; false order changes are flips the truth did not make.</p>
    <div className="toolbar">
      {!clip && <><button className="btn sm primary" disabled={!!busy} onClick={() => host.recordAutopilot(20)}>Record 20 s of autopilot</button><button className="btn sm" disabled={host.recorder.frames.length < 2} onClick={() => host.useRecording()}>Use the stage recording</button></>}
      {clip && <>
        {CAMS.map(([k, l]) => <label key={k} className="chk"><input type="checkbox" checked={cams.includes(k)} onChange={e => setCams(e.target.checked ? cams.concat(k) : cams.filter(c => c !== k))} /> {l}</label>)}
        <select value={stride} onChange={e => setStride(+e.target.value)} aria-label="Frames"><option value={1}>every frame</option><option value={2}>every 2nd frame</option><option value={4}>every 4th frame</option></select>
        {busy ? <><span className="meter expmeter"><i style={{ width: Math.round(100 * busy.p) + '%' }} /></span><button className="btn sm" onClick={() => ctl.current && ctl.current.abort()}>Stop</button></>
          : <button className="btn sm primary" disabled={!cams.length} onClick={score}>Score</button>}
      </>}
    </div>
    {rows && <div className="padded-x"><p className="lbl">{sc.clip} · scored {new Date(sc.at).toLocaleTimeString()}</p><ResultTable rows={rows} host={host} init={{ x: 'false_changes_per_s', y: 'misdrawn_cm2', ser: 'strategy' }} /></div>}
  </div>;
}
function flatRow(r) {
  const o = {};
  const put = (pre, v) => { if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, x] of Object.entries(v)) put(pre ? pre + '.' + k : k, x); else o[pre] = v; };
  if (r.inputParams) put('', r.inputParams); else if (r.input) o.input = r.input;
  if (r.build && Object.keys(r.build).length && !r.build.name) put('', r.build);
  if (r.seed !== 1) o.seed = r.seed;
  put('', r.result || {}); if (r.error) o.error = r.error.message;
  return o;
}
function ResultTable({ rows, host, init }) {
  const flat = rows.map(flatRow), cols = Array.from(new Set(flat.flatMap(r => Object.keys(r))));
  const num = cols.filter(c => flat.some(r => typeof r[c] === 'number'));
  const [x, setX] = useState(init && init.x || num[0] || ''), [y, setY] = useState(init && init.y || num[1] || num[0] || ''), [ser, setSer] = useState(init && init.ser || ''), [mean, setMean] = useState(false);
  const cats = cols.filter(c => !num.includes(c) || new Set(flat.map(r => r[c])).size <= 6);
  return <div className="expres">
    {num.length >= 1 && <div className="chartbox">
      <div className="toolbar"><span className="lbl">x</span><select value={x} onChange={e => setX(e.target.value)}>{num.map(c => <option key={c}>{c}</option>)}</select><span className="lbl">y</span><select value={y} onChange={e => setY(e.target.value)}>{num.map(c => <option key={c}>{c}</option>)}</select><span className="lbl">series</span><select value={ser} onChange={e => setSer(e.target.value)}><option value="">—</option>{cats.map(c => <option key={c}>{c}</option>)}</select><label className="chk"><input type="checkbox" checked={mean} onChange={e => setMean(e.target.checked)} /> mean by x</label></div>
      <Scatter rows={mean ? meanBy(flat, x, y, ser) : flat} x={x} y={y} ser={ser} />
    </div>}
    <div className="tablewrap-x"><table className="rt"><thead><tr>{cols.map(c => <th key={c} className={num.includes(c) ? 'num' : ''}>{c}</th>)}</tr></thead>
      <tbody>{flat.map((r, i) => <tr key={i} className={r.error ? 'badrow' : ''}>{cols.map(c => <td key={c} className={num.includes(c) ? 'num' : ''}>{typeof r[c] === 'number' ? +r[c].toFixed(3) : r[c] === undefined ? '' : String(r[c])}</td>)}</tr>)}</tbody></table></div>
  </div>;
}
function meanBy(rows, x, y, ser) {
  const m = new Map();
  for (const r of rows) { if (!Number.isFinite(r[x]) || !Number.isFinite(r[y])) continue; const k = (ser ? r[ser] : '') + '\u0001' + r[x]; if (!m.has(k)) m.set(k, { [x]: r[x], [y]: 0, n: 0, ...(ser ? { [ser]: r[ser] } : {}) }); const a = m.get(k); a[y] += r[y]; a.n++; }
  return [...m.values()].map(a => Object.assign(a, { [y]: +(a[y] / a.n).toFixed(4) }));
}
function Scatter({ rows, x, y, ser }) {
  const W = 520, H = 260, P = { l: 48, r: 12, t: 12, b: 34 };
  const pts = rows.filter(r => Number.isFinite(r[x]) && Number.isFinite(r[y]));
  if (!pts.length) return <p className="empty">No numeric points for {x} × {y}.</p>;
  let x0 = Math.min(...pts.map(r => r[x])), x1 = Math.max(...pts.map(r => r[x])), y0 = Math.min(...pts.map(r => r[y])), y1 = Math.max(...pts.map(r => r[y]));
  if (x1 - x0 < 1e-9) { x0 -= 1; x1 += 1; } if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
  const yp = (y1 - y0) * 0.08; y0 -= yp; y1 += yp;
  const X = v => P.l + (v - x0) / (x1 - x0) * (W - P.l - P.r), Y = v => H - P.b - (v - y0) / (y1 - y0) * (H - P.t - P.b);
  const groups = new Map(); for (const r of pts) { const k = ser ? String(r[ser]) : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const ticks = (a, b) => { const s = Math.pow(10, Math.floor(Math.log10((b - a) / 4))), st = [1, 2, 5, 10].map(m => m * s).find(m => (b - a) / m <= 6) || s * 10; const out = []; for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) out.push(+v.toFixed(6)); return out; };
  const marks = ['circle', 'square', 'diamond', 'cross', 'tri'];
  const glyph = (k, cx, cy) => k === 'square' ? <rect x={cx - 3.5} y={cy - 3.5} width="7" height="7" /> : k === 'diamond' ? <path d={`M${cx},${cy - 4.5} L${cx + 4.5},${cy} L${cx},${cy + 4.5} L${cx - 4.5},${cy} z`} /> : k === 'cross' ? <path d={`M${cx - 4},${cy - 4} L${cx + 4},${cy + 4} M${cx + 4},${cy - 4} L${cx - 4},${cy + 4}`} className="xg" /> : k === 'tri' ? <path d={`M${cx},${cy - 4.5} L${cx + 4.5},${cy + 4} L${cx - 4.5},${cy + 4} z`} /> : <circle cx={cx} cy={cy} r="3.6" />;
  return <svg className="roof scatter" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }}>
    {ticks(y0, y1).map(v => <g key={'y' + v}><line className="gl" x1={P.l} x2={W - P.r} y1={Y(v)} y2={Y(v)} /><text className="ax" x={P.l - 6} y={Y(v) + 3} textAnchor="end">{v}</text></g>)}
    {ticks(x0, x1).map(v => <text key={'x' + v} className="ax" x={X(v)} y={H - P.b + 14} textAnchor="middle">{v}</text>)}
    <text className="ax" x={(P.l + W - P.r) / 2} y={H - 4} textAnchor="middle">{x}</text>
    <text className="ax" x={12} y={P.t + 4} textAnchor="start">{y}</text>
    {[...groups].map(([k, rs], gi) => { const sorted = rs.slice().sort((a, b) => a[x] - b[x]); return <g key={k} className={'series s' + gi}>
      {ser && sorted.length > 1 && <path className="rl" d={sorted.map((r, i) => (i ? 'L' : 'M') + X(r[x]) + ',' + Y(r[y])).join(' ')} />}
      {sorted.map((r, i) => <g key={i} className="pt">{glyph(marks[gi % marks.length], X(r[x]), Y(r[y]))}<title>{`${ser ? ser + ' ' + k + '\n' : ''}${x} ${r[x]}\n${y} ${r[y]}`}</title></g>)}
    </g>; })}
    {ser && [...groups.keys()].map((k, gi) => <g key={'l' + k} className={'series s' + gi} transform={`translate(${P.l + 8 + gi * 96},${P.t + 6})`}>{glyph(marks[gi % marks.length], 0, 0)}<text className="ax" x={8} y={3}>{k.length > 12 ? k.slice(0, 11) + '…' : k}</text></g>)}
  </svg>;
}
