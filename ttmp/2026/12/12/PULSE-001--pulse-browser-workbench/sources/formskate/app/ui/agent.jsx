// agent.jsx — a coding agent with one tool: eval, which runs JavaScript in the workbench with the lab API
// in scope (files, run, test, trace, events, params…). Every step is snapshotted and can be reverted.
const { useState, useEffect, useRef } = React;
import { useHost, useFocus, Seg, copyText } from './common.jsx';
import { store, labScope, fmt } from '../host.js';
import { render } from '../markdown.js';
import { highlight } from '../highlight.js';

const S = { threads: store.get('threads', null) || [{ id: 'a1', title: 'New thread', turns: [] }], active: store.get('thread', 'a1'), settings: Object.assign({ mode: 'auto', tier: 'default', effort: '' }, store.get('agentSettings', {})) };
if (!S.threads.find(t => t.id === S.active)) S.active = S.threads[0].id;
const persist = () => { store.set('threads', S.threads.map(t => ({ ...t, turns: t.turns.slice(-30).map(u => ({ ...u, steps: (u.steps || []).map(s => ({ ...s, snapshot: undefined, resolve: undefined, result: s.result && s.result.length > 3000 ? s.result.slice(0, 3000) + '\n…' : s.result })) })) }))); store.set('thread', S.active); store.set('agentSettings', S.settings); };
let sampleP = null;
const getSample = () => sampleP || (sampleP = (async () => { try { return window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (e) { return null; } })());

// ---------- eval: run code with the lab in scope ----------
function yaml(v, ind = '', depth = 0, seen = new Set()) {
  if (v === undefined) return 'undefined';
  if (v === null || typeof v === 'boolean') return String(v);
  if (typeof v === 'number') return Number.isFinite(v) ? String(+v.toFixed(5)) : String(v);
  if (typeof v === 'string') return v.includes('\n') ? '|\n' + v.split('\n').map(l => ind + '  ' + l).join('\n') : (/^[\w .,:/()+\-·×→%]*$/.test(v) && v.length < 120 ? v : JSON.stringify(v));
  if (typeof v === 'function') return `[function ${v.name || ''}]`;
  if (typeof v !== 'object') return String(v);
  if (seen.has(v)) return '[circular]';
  if (depth > 5) return Array.isArray(v) ? `[array ${v.length}]` : '{…}';
  if (v.kind && v.id && typeof v.toString === 'function' && Object.keys(v).length <= 8 && v.kind !== 'program') return `${v.kind} ${v.id}`;
  if (v instanceof Map) v = Object.fromEntries(v); if (v instanceof Set) v = [...v];
  if (ArrayBuffer.isView(v)) v = Array.from(v);
  seen.add(v);
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    if (v.every(x => typeof x === 'number')) return '[' + v.slice(0, 64).map(x => yaml(x)).join(', ') + (v.length > 64 ? `, … ${v.length} items` : '') + ']';
    const items = v.slice(0, 60).map(x => ind + '- ' + yaml(x, ind + '  ', depth + 1, seen).replace(/^\s+/, ''));
    if (v.length > 60) items.push(`${ind}# … ${v.length - 60} more`);
    return '\n' + items.join('\n');
  }
  const ctor = v.constructor && v.constructor.name;
  if (ctor === 'Runtime') return `[Runtime t=${v.time.toFixed(3)} failed=${!!v.failed}]`;
  if (ctor === 'World' || ctor === 'Host') return `[${ctor}]`;
  const keys = Object.keys(v); if (!keys.length) return '{}';
  return '\n' + keys.slice(0, 80).map(k => `${ind}${k}: ${yaml(v[k], ind + '  ', depth + 1, seen)}`).join('\n') + (keys.length > 80 ? `\n${ind}# … ${keys.length - 80} more keys` : '');
}
const READONLY = new Set(['run', 'reset', 'setParam', 'setNotes']);
async function runEval(host, code, readOnly) {
  const logs = [], lab = labScope(host);
  const scope = Object.assign({}, lab, {
    lab, files: readOnly ? Object.assign({}, lab.files, { write: () => { throw new Error('read-only mode: files.write is off'); }, edit: () => { throw new Error('read-only mode: files.edit is off'); } }) : lab.files,
    console: { log: (...a) => logs.push(a.map(x => typeof x === 'string' ? x : yaml(x).trim()).join(' ')), warn: (...a) => logs.push('warn: ' + a.join(' ')), error: (...a) => logs.push('error: ' + a.join(' ')) },
    log: (...a) => logs.push(a.map(x => typeof x === 'string' ? x : yaml(x).trim()).join(' ')),
  });
  if (readOnly) {
    // read-only: changing code, notes or parameters throws, whichever way it is reached (directly, through `lab`, or through `game`)
    for (const k of READONLY) scope[k] = () => { throw new Error(`read-only mode: ${k}() is off`); };
    const off = k => () => { throw new Error(`read-only mode: ${String(k)}() is off`); };
    const guard = (obj, test) => obj && new Proxy(obj, { get: (t, k) => test(String(k)) ? off(k) : k === 'paramValues' ? new Map(t[k]) : (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
    scope.game = guard(host.rt, k => /^(setParam|edit|reset|set|add)$/.test(k));   // paramValues comes back as a copy
    scope.lab = Object.assign({}, scope);
  }
  delete scope.host; delete scope.lab.host;
  const names = Object.keys(scope).filter(k => /^[A-Za-z_$][\w$]*$/.test(k));
  const t0 = performance.now(); let value, error = null;
  try {
    const fn = new Function(...names, '"use strict";\nreturn (async () => {\n' + code + '\n})();\n//# sourceURL=agent-eval.js');
    value = await Promise.race([fn(...names.map(k => scope[k])), new Promise((_, rej) => setTimeout(() => rej(new Error('eval timed out after 25 s')), 25000))]);
  } catch (e) { error = e; }
  const ms = performance.now() - t0;
  let out = error ? `Error: ${error.message}${(String(error.stack || '').match(/agent-eval\.js:(\d+)/) || [])[1] ? ` (line ${+String(error.stack).match(/agent-eval\.js:(\d+)/)[1] - 2})` : ''}` : yaml(value).replace(/^\n/, '');
  if (logs.length) out = 'logs:\n' + logs.join('\n') + '\n---\n' + out;
  if (out.length > 9000) out = out.slice(0, 9000) + `\n… cut (${out.length} chars). Return less: pick fields, slice arrays.`;
  return { out, error: !!error, ms };
}

// ---------- the prompt ----------
function instructions(host) {
  return `You are the coding agent inside Form Skate Workbench, an IDE for building a skateboard game from the ground up on @form/core, a small JavaScript simulation framework (things, sites, links, states, derived signals, systems, watches, views). The game's library is a set of editable files (main.js, rigid.js, skate/*.js, experiments.js). The person you are helping sees the code, a live drafting-style stage, traces, events, params and a dataflow graph.

You have one tool, eval: it runs an async JavaScript function body in the page and returns the value (as YAML) plus anything you console.log. Use it to read files, edit them, rebuild, test tricks headlessly, read traces and events, and change params. The scope is described below under "The agent's eval scope". Keep results small: pick fields, slice arrays.

How to work:
- Look before you change: files.grep / files.read(path, from, to) to find code; describe(id) / inspect(pattern) for the compiled program.
- Change code with files.edit(path, find, replace) (exact, unique text) rather than rewriting files. Then call run() — the running world keeps its state — and read the result: { ok, errors }.
- Verify with test({ trick: 'kickflip' }) or test({ script, seconds, opts }) — a fresh headless world — and look at tricks / events / failed. Compare before and after when tuning.
- In Ask mode the person approves each eval; in Read-only mode edits are refused: say what you would change instead.
- Answer in a few short paragraphs of markdown. Name files and lines; you may include lab: links, which the person can click: [open](lab:open?file=skate/motors.js&line=120), [pin](lab:trace?id=recognizer/flipTurns), [try it](lab:trick?name=kickflip), [select](lab:node?id=pop/pop), [doc](lab:doc?id=rigid-bodies). Use $…$ for maths.
- Physics is in SI units: metres, seconds, kilograms, newtons, radians. The step is 1/120 s with 8 substeps.

${host.reference}`;
}
function context(host) {
  const rt = host.rt, p = host.preset, bi = host.buildInfo;
  const lines = [`preset: ${p.id} ${p.title} (${p.group}) — ${p.about || ''}`];
  if (rt) lines.push(`world: t = ${rt.time.toFixed(2)} s, ${host.running ? 'running' : 'paused'} at ${host.speed}×, driver ${host.autopilotOn() ? 'autopilot' : 'person'}`);
  lines.push(bi ? (bi.ok ? `build: ok (${bi.stats ? `${bi.stats.systems} systems, ${bi.stats.signals} signals, ${bi.stats.states} states` : ''})` : `build: FAILS — ${bi.message}`) : 'build: none');
  const errs = host.diags.filter(d => d.severity !== 'info'); if (errs.length) lines.push('diagnostics:\n' + errs.slice(0, 8).map(d => `  ${d.severity} ${d.src ? d.src.file + ':' + d.src.line : ''} ${d.message}`).join('\n'));
  if (rt && rt.failed) lines.push(`runtime stopped: ${rt.failed.system} — ${rt.failed.error.message} at ${rt.failed.src ? rt.failed.src.file + ':' + rt.failed.src.line : '?'}`);
  lines.push('files: ' + Object.keys(host.files).sort().map(f => f + (host.isDirty(f) ? '*' : '')).join(', ') + ' (* edited)');
  if (host.selection) lines.push('selected node: ' + host.selection);
  if (rt) { const tr = rt.events.list({ type: 'trick', last: 5 }).map(e => `${e.data.name}${e.data.landed ? '' : ' (bail)'} flip ${fmt(e.data.measurements.flip)} shove ${fmt(e.data.measurements.shove)} air ${fmt(e.data.measurements.air)}`); if (tr.length) lines.push('last tricks: ' + tr.join('; ')); }
  if (host.pinned.length) lines.push('pinned traces: ' + host.pinned.join(', '));
  return '[context]\n' + lines.join('\n') + '\n[/context]';
}
function toTurns(host, thread) {
  const out = [];
  thread.turns.forEach((t, i) => {
    if (t.role === 'user') out.push({ role: 'user', content: t.text });
    else { const steps = (t.steps || []).map(s => `[eval${s.reverted ? ', later reverted' : ''}] ${s.code.split('\n')[0].slice(0, 100)} → ${(s.result || '').replace(/\s+/g, ' ').slice(0, 160)}`).join('\n'); out.push({ role: 'assistant', content: ((steps ? steps + '\n\n' : '') + (t.text || '(no answer)')).trim() }); }
  });
  while (out.length && out[out.length - 1].role !== 'user') out.pop();
  if (!out.length) return null;
  out[0] = { role: 'user', content: instructions(host) + '\n\n---\n\n' + out[0].content };
  out[out.length - 1] = { role: 'user', content: context(host) + '\n\n' + out[out.length - 1].content };
  // merge any two user turns in a row
  const merged = []; for (const t of out) { if (merged.length && merged[merged.length - 1].role === t.role) merged[merged.length - 1].content += '\n\n' + t.content; else merged.push(t); }
  return merged;
}

const OFF = { not_granted: 'Claude is not allowed for this page. You can allow it from the artifact’s permissions.', sampling_disabled: 'Claude is not available for this account.', not_declared: 'This page no longer asks for Claude.', capability_disabled: 'Claude is unavailable in this view.', tools_unavailable: 'This view cannot run the agent’s tool.', capability_removed: 'This app version cannot run the agent.' };

export function AgentView({ host }) {
  useHost(host, 2);
  const [, force] = useState(0); const re = () => { force(x => x + 1); };
  const [draft, setDraft] = useState(''), [busy, setBusy] = useState(false), [off, setOff] = useState(null), [avail, setAvail] = useState(undefined);
  const ctl = useRef(null), logRef = useRef(null);
  useEffect(() => { getSample().then(s => setAvail(!!s)); }, []);
  useFocus(host, 'agent', r => { if (r.ask) { setDraft(r.ask); } });
  const th = S.threads.find(t => t.id === S.active);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; });
  const send = async (text) => {
    text = (text || draft).trim(); if (!text || busy) return;
    const sample = await getSample(); if (!sample) { setOff('Claude is not available here, so the agent is off. Everything else in the workbench works.'); return; }
    th.turns.push({ role: 'user', text });
    if (th.title === 'New thread') th.title = text.slice(0, 32);
    const turn = { role: 'agent', text: '', steps: [], pending: true }; th.turns.push(turn);
    setDraft(''); setBusy(true); persist(); re();
    ctl.current = new AbortController();
    const evalTool = {
      name: 'eval',
      description: 'Run an async JavaScript function body in the workbench with the lab API in scope (files, run, test, trace, events, inspect, params, setParam, …). Returns the value as YAML plus console.log output. Use `return` to return a value.',
      inputSchema: { type: 'object', properties: { code: { type: 'string', description: 'the body of an async function; return what you want to see' } }, required: ['code'] },
      execute: async ({ code }, c) => {
        code = String(code || '');
        const step = { code, result: null, running: true, ms: 0, snapshot: { files: Object.assign({}, host.files) } };
        turn.steps.push(step); re();
        if (S.settings.mode === 'ask') {
          step.asking = true; re();
          const ok = await new Promise(res => { step.resolve = res; c && c.signal && c.signal.addEventListener('abort', () => res(false)); });
          step.asking = false; step.resolve = undefined;
          if (!ok) { step.running = false; step.result = 'The person declined this step.'; step.error = true; re(); return 'Declined by the person. Ask what they want instead, or explain the change without running it.'; }
        }
        const r = await runEval(host, code, S.settings.mode === 'read');
        Object.assign(step, { running: false, result: r.out, error: r.error, ms: r.ms });
        step.changed = Object.keys(host.files).some(k => step.snapshot.files[k] !== host.files[k]) || Object.keys(step.snapshot.files).some(k => !(k in host.files));
        re(); persist();
        return r.out;
      },
    };
    try {
      const turns = toTurns(host, th);
      const opts = { signal: ctl.current.signal, modelTier: S.settings.tier, tools: [evalTool], onText: ({ text }) => { turn.text = text; re(); } };
      if (S.settings.effort) opts.effort = S.settings.effort;
      const res = await sample(turns, opts);
      turn.text = res.text; if (res.truncated) turn.note = 'The answer hit the length limit.';
    } catch (e) {
      const code = e && e.code;
      if (code === 'cancelled') turn.note = 'Stopped.';
      else if (OFF[code]) { setOff(OFF[code]); turn.note = OFF[code]; }
      else if (code === 'rate_limited') turn.note = 'Too many requests just now; try again in a little while.';
      else if (code === 'prompt_too_large') turn.note = 'The conversation is too long. Start a new thread.';
      else if (code === 'refused') { turn.text = ''; turn.note = 'Claude declined this request.'; }
      else turn.note = 'Interrupted: ' + (e && (e.message || e.code) || 'unknown error');
      if (e && e.text && code !== 'refused') turn.text = e.text;
    }
    turn.pending = false; setBusy(false); persist(); re();
  };
  const revert = (turn, i) => {
    const s = turn.steps[i]; if (!s.snapshot) { host.toast('This step’s snapshot is gone (reloaded page)', true); return; }
    host.files = Object.assign({}, s.snapshot.files); host.saveEdits();
    for (let j = i; j < turn.steps.length; j++) turn.steps[j].reverted = true;
    host.build({}); host.toast('Reverted the files to before that step and rebuilt'); re(); persist();
  };
  const newThread = () => { const id = 'a' + Date.now().toString(36); S.threads.push({ id, title: 'New thread', turns: [] }); S.active = id; persist(); re(); };
  const closeThread = id => { S.threads = S.threads.filter(t => t.id !== id); if (!S.threads.length) S.threads.push({ id: 'a1', title: 'New thread', turns: [] }); if (S.active === id) S.active = S.threads[S.threads.length - 1].id; persist(); re(); };
  const tries = (host.preset && host.preset.tries || []).concat(['Explain what happens in one step of this program, phase by phase', 'Make the kickflip spin faster and check it still lands']).slice(0, 6);
  return <div className="tabbody col agent-panel">
    <div className="threads">{S.threads.map(t => <span key={t.id} className={'th' + (t.id === S.active ? ' on' : '')}><button onClick={() => { S.active = t.id; persist(); re(); }}>{t.title}</button><button className="x" aria-label="close thread" onClick={() => closeThread(t.id)}>×</button></span>)}<button className="new" onClick={newThread} disabled={busy}>+ New</button></div>
    <div className="agent-set">
      <span className="ctl-l">Mode</span><Seg small value={S.settings.mode} onChange={v => { S.settings.mode = v; persist(); re(); }} options={[{ value: 'auto', label: 'Auto', title: 'runs each step' }, { value: 'ask', label: 'Ask', title: 'you approve each step' }, { value: 'read', label: 'Read-only', title: 'no edits' }]} />
      <span className="ctl-l">Model</span><Seg small value={S.settings.tier} onChange={v => { S.settings.tier = v; persist(); re(); }} options={[{ value: 'quick', label: 'Fast' }, { value: 'default', label: 'Balanced' }, { value: 'complex', label: 'Deep' }]} />
      <span className="ctl-l">Thinking</span><Seg small value={S.settings.effort} onChange={v => { S.settings.effort = v; persist(); re(); }} options={[{ value: '', label: 'Auto' }, { value: 'low', label: 'Low' }, { value: 'medium', label: 'Med' }, { value: 'high', label: 'High' }]} />
    </div>
    {(off || avail === false) && <div className="agent-off"><b>The agent is off here.</b>{off || 'Claude is not available in this view, so the agent cannot run. Everything else in the workbench works.'}</div>}
    <div className="agent-log" ref={logRef}>
      {!th.turns.length && <div className="agent-empty">
        <p>Ask for a change and the agent edits the library, rebuilds, and tests it headlessly. It works through one tool, <b>eval</b>, with the same API you see in the Reference.</p>
        <div className="sugg">{tries.map(t => <button key={t} onClick={() => send(t)} disabled={busy || avail === false}>{t}</button>)}</div>
      </div>}
      {th.turns.map((t, i) => t.role === 'user' ? <div key={i} className="msg user"><span className="who">You</span><div className="body">{t.text}</div></div> :
        <div key={i} className={'msg agent' + (t.note && !t.text ? ' error' : '')}><span className="who">Agent{t.pending ? '' : ''}</span>
          {t.steps.map((s, k) => <details key={k} className={'tool' + (s.running ? ' run' : '') + (s.asking ? ' ask' : '') + (s.error ? ' err' : '') + (s.reverted ? ' reverted' : '')} open={s.asking || undefined}>
            <summary><i className="dot" /><span className="nm">eval</span><span className="first">{s.code.split('\n').find(l => l.trim()) || ''}</span><span className="ms">{s.asking ? 'waiting for you' : s.running ? 'running…' : s.ms ? s.ms.toFixed(0) + ' ms' : ''}</span></summary>
            <div className="tb">
              <pre className="src" dangerouslySetInnerHTML={{ __html: highlight(s.code) }} />
              {s.asking && <div className="row"><button className="btn primary sm" onClick={() => s.resolve && s.resolve(true)}>Run this step</button><button className="btn sm" onClick={() => s.resolve && s.resolve(false)}>Decline</button></div>}
              {s.result != null && <pre className={'res' + (s.error ? ' bad' : '')}>{s.result}</pre>}
              <div className="row">{s.changed && !s.reverted && s.snapshot && <button className="link" onClick={() => revert(t, k)}>revert files to before this step</button>}{s.reverted && <span className="dim">reverted</span>}<button className="link" onClick={() => copyText(s.code, host)}>copy code</button></div>
            </div>
          </details>)}
          {t.text ? <div className="md doc-inline" onClick={e => { const a = e.target.closest('a'); if (a && a.dataset.lab) { e.preventDefault(); host.link(a.dataset.lab); } }} dangerouslySetInnerHTML={{ __html: render(t.text, { highlight, toc: false }).html }} /> : t.pending ? <span className="thinking">{t.steps.length ? 'Working' : 'Thinking'}</span> : null}
          {t.note && <span className="note">{t.note}</span>}
        </div>)}
    </div>
    <div className="composer">
      <textarea value={draft} placeholder="Ask the agent: “make heelflips catch earlier”, “add a manual trick”, “why did that bail?”" onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} aria-label="Message to the agent" />
      <div className="row"><span className="meta">Enter sends · Shift+Enter for a new line · {S.settings.mode === 'auto' ? 'steps run as they come' : S.settings.mode === 'ask' ? 'you approve each step' : 'read-only'}</span>
        {busy ? <button className="btn danger" onClick={() => ctl.current && ctl.current.abort()}>Stop</button> : <button className="btn primary" onClick={() => send()} disabled={!draft.trim() || avail === false}>Send</button>}</div>
    </div>
  </div>;
}
