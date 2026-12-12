// host.js — the workbench engine: the project's files, the build (modules → program → executable),
// the live runtime and its hot edits, the fixed-step clock, keyboard input, gestures, and headless runs.
// The React views read it; the stage draws from it every frame.
const F = globalThis.FORM;
const { V, Q } = F;
import { Recorder, recordHeadless, clipToJSON, clipFromJSON, scoreClip, SCORE_CAMERAS } from './clips.js';

// ---------- storage: per-viewer conveniences, always optional ----------
const NS = 'formskate.v1.';
export const store = {
  get(k, d) { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { if (v === undefined) localStorage.removeItem(NS + k); else localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
};

export const fmt = (x, d = 2) => typeof x === 'number' ? (Number.isFinite(x) ? x.toFixed(d) : String(x)) : Array.isArray(x) ? '[' + x.map(v => fmt(v, d)).join(', ') + ']' : x == null ? '—' : typeof x === 'object' ? (x.p ? `pose ${fmt(x.p, d)}` : JSON.stringify(x)) : String(x);

function pickProgram(main) {
  if (!main) return null;
  if (main.default && main.default.kind === 'program') return main.default;
  if (main.program && main.program.kind === 'program') return main.program;
  for (const v of Object.values(main)) if (v && v.kind === 'program') return v;
  return null;
}
const srcOfErr = e => e && (e.src || F.srcOf(e)) || null;

export class Host {
  constructor({ baseFiles, presets, docs, reference, book }) {
    this.base = baseFiles; this.builtins = presets; this.docs = docs; this.reference = reference; this.book = book || null;
    this.mine = store.get('mine', []);
    this.listeners = new Set(); this.frameListeners = new Set(); this.version = 0;
    this.input = new F.InputState('live');
    this.running = true; this.speed = store.get('speed', 1); this.acc = 0; this.last = 0;
    const st = store.get('stage', null);
    this.stage = { view: 'axo', track: false, follow: true, zoom: 1, orbit: { dy: 0, dp: 0 }, pan: { x: 0, y: 0 }, order: null, chains: true, overlays: new Set(['shadows', 'trail', 'annotations', 'grid']) };
    if (st) Object.assign(this.stage, st, { overlays: new Set(st.overlays || []) });
    this.pinned = []; this.selection = null; this.focusReq = null; this.gestures = [];
    this.toasts = []; this.lastTrick = null; this.trickToast = null; this.buildInfo = null; this.diags = []; this.decls = new Map();
    this.rt = null; this.exec = null; this.mods = null; this.edits = {}; this.preset = null; this.files = {}; this.notes = '';
    this.stageFocused = false;
    // record and replay: the last N seconds the stage drew, the clip being studied, and the replay cursor
    this.recorder = new Recorder(20); this.clip = null; this.replay = null; this.scores = null;
  }
  // ---------- subscriptions ----------
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  onFrame(fn) { this.frameListeners.add(fn); return () => this.frameListeners.delete(fn); }
  notify() { this.version++; for (const fn of this.listeners) { try { fn(this.version); } catch (e) { console.error(e); } } }
  toast(msg, bad = false) { const t = { id: Math.random(), msg, bad, at: performance.now() }; this.toasts.push(t); this.notify(); setTimeout(() => { this.toasts = this.toasts.filter(x => x !== t); this.notify(); }, bad ? 5200 : 2600); }

  // ---------- presets ----------
  allPresets() { return this.builtins.concat(this.mine); }
  presetById(id) { return this.allPresets().find(p => p.id === id) || null; }
  presetFiles(p) { return Object.assign({}, this.base, p && p.files || {}); }
  loadPreset(id, o = {}) {
    const p = this.presetById(id) || this.builtins[0];
    this.preset = p; store.set('preset', p.id);
    const orig = this.presetFiles(p);
    const ed = o.discard ? null : store.get('edits:' + p.id, null);
    this.files = Object.assign({}, orig, ed && ed.files || {});
    this.notes = ed && ed.notes != null ? ed.notes : (p.notes || '');
    if (p.stage) {
      const s = p.stage;
      if (s.view) this.stage.view = s.view;
      if (s.track != null) this.stage.track = s.track;
      if (s.zoom) this.stage.zoom = s.zoom;
      if (s.overlays) this.stage.overlays = new Set(s.overlays);
      if (s.chains != null) this.stage.chains = s.chains;
      if (s.order) this.stage.order = s.order;
      this.squareUp();
    }
    this.speed = p.stage && p.stage.speed || 1;
    this.selection = null; this.gestures = []; this.lastTrick = null; this.trickToast = null;
    this.build({ fresh: true });
    this.pinned = Array.from(new Set([...(p.pins || []), ...this.viewPlots()])).filter(id => this.channelExists(id));
    if (p.focus) for (const v of [].concat(p.focus)) this.focus({ view: v });
    this.notify();
    return p;
  }
  isDirty(path) { const orig = this.presetFiles(this.preset); return path ? orig[path] !== this.files[path] : Object.keys(this.files).some(k => orig[k] !== this.files[k]) || Object.keys(orig).some(k => !(k in this.files)); }
  notesDirty() { return (this.preset.notes || '') !== this.notes; }
  saveEdits() {
    const orig = this.presetFiles(this.preset), files = {};
    for (const [k, v] of Object.entries(this.files)) if (orig[k] !== v) files[k] = v;
    const notes = this.notesDirty() ? this.notes : null;
    store.set('edits:' + this.preset.id, Object.keys(files).length || notes != null ? { files, notes } : undefined);
  }
  setFile(path, src) { this.files[path] = src; this.saveEditsSoon(); this.notify(); }
  setNotes(md) { this.notes = md; this.saveEditsSoon(); this.notify(); }
  saveEditsSoon() { clearTimeout(this._saveT); this._saveT = setTimeout(() => this.saveEdits(), 400); }
  newFile(path, src = '') { if (this.files[path] != null) return false; this.files[path] = src; this.saveEditsSoon(); this.notify(); return true; }
  deleteFile(path) { if (path === 'main.js') return false; delete this.files[path]; this.saveEditsSoon(); this.notify(); return true; }
  revertFile(path) { const orig = this.presetFiles(this.preset); if (orig[path] != null) this.files[path] = orig[path]; else delete this.files[path]; this.saveEdits(); this.notify(); }
  revertAll() { store.set('edits:' + this.preset.id, undefined); this.loadPreset(this.preset.id, { discard: true }); this.toast('Back to the preset as published'); }
  saveAsMine(title) {
    const n = this.mine.length + 1, id = 'U-' + String(n).padStart(2, '0');
    const orig = this.base, files = {};
    for (const [k, v] of Object.entries(this.files)) if (orig[k] !== v) files[k] = v;
    const p = { id, title: title || (this.preset.title + ' (mine)'), group: 'Mine', about: 'Saved from ' + this.preset.id, tries: this.preset.tries || [], files, notes: this.notes, stage: { view: this.stage.view, overlays: [...this.stage.overlays] }, pins: this.pinned.slice() };
    this.mine.push(p); store.set('mine', this.mine); store.set('edits:' + id, undefined);
    this.loadPreset(id); this.toast(`Saved as ${id}`); return p;
  }
  deleteMine(id) { this.mine = this.mine.filter(p => p.id !== id); store.set('mine', this.mine); store.set('edits:' + id, undefined); if (this.preset.id === id) this.loadPreset(this.builtins[0].id); this.notify(); }
  exportProject() {
    return { format: 'form-skate-project', version: 1, preset: this.preset.id, title: this.preset.title, files: this.files, notes: this.notes, stage: { view: this.stage.view, overlays: [...this.stage.overlays] }, pins: this.pinned };
  }
  importProject(obj) {
    if (!obj || obj.format !== 'form-skate-project' || !obj.files) throw new Error('not a Form Skate project file');
    const n = this.mine.length + 1, id = 'U-' + String(n).padStart(2, '0');
    const p = { id, title: obj.title ? obj.title + ' (imported)' : 'Imported project', group: 'Mine', about: 'Imported', files: obj.files, notes: obj.notes || '', stage: obj.stage, pins: obj.pins || [] };
    this.mine.push(p); store.set('mine', this.mine); this.loadPreset(id); return p;
  }

  // ---------- build ----------
  build(o = {}) {
    const t0 = performance.now(); let exec = null, err = null, mods = null;
    try {
      mods = F.createModules(this.files);
      const main = mods.require('main');
      const program = pickProgram(main);
      if (!program) throw Object.assign(new F.FormError('main.js must export a program: exports.default = Lab.define(name, $ => { … })'), { src: { file: 'main.js', line: 1 } });
      exec = program.compile();
    } catch (e) { err = e; }
    const ms = performance.now() - t0;
    if (err) {
      this.diags = [{ severity: 'error', code: err.syntax ? 'syntax' : 'load', message: err.message, src: srcOfErr(err) }];
      this.buildInfo = { ok: false, ms, at: Date.now(), message: err.message };
      this.notify(); return { ok: false, diagnostics: this.diags };
    }
    this.diags = exec.diagnostics.slice();
    if (!exec.ok) { this.buildInfo = { ok: false, ms, at: Date.now(), message: (this.diags.find(d => d.severity === 'error') || {}).message }; this.notify(); return { ok: false, diagnostics: this.diags }; }
    this.mods = mods; this.exec = exec; this.indexDecls();
    let kept = null;
    if (this.rt && !o.fresh) {
      const r = this.rt.edit(exec);
      if (!r.ok) { this.diags = r.diagnostics; this.notify(); return { ok: false, diagnostics: r.diagnostics }; }
      this.attach(r.runtime); kept = r.kept;
    } else {
      this.attach(exec.start({ input: this.input, inspect: true }));
    }
    this.buildInfo = { ok: true, ms, at: Date.now(), kept, stats: exec.stats, hot: !!kept };
    this.pinned = this.pinned.filter(id => this.channelExists(id));
    this.notify();
    return { ok: true, ms: +ms.toFixed(1), kept, stats: exec.stats, diagnostics: this.diags };
  }
  attach(rt) {
    const fresh = !this.rt || rt.events !== this.rt.events;
    this.rt = rt;
    if (fresh) {
      this.acc = 0;
      rt.events.on('trick', d => { this.lastTrick = d; this.trickToast = { d, at: performance.now() }; });
      rt.events.on('error', d => { this.toast(`${d.system || 'runtime'}: ${d.message}`, true); });
      rt.events.on('diagnostic', d => { if (d.severity !== 'info') this.toast(d.message, d.severity === 'error'); });
    }
  }
  reset() {
    if (!this.exec || !this.exec.ok) return this.build({ fresh: true });
    this.gestures = []; this.input.clear(); this.lastTrick = null; this.trickToast = null;
    this.attach(this.exec.start({ input: this.input, inspect: true }));
    this.notify();
  }
  indexDecls() {
    const ir = this.exec.ir, m = new Map();
    const add = (kind, id, src) => { if (!src || !src.file) return; if (!m.has(src.file)) m.set(src.file, new Map()); const f = m.get(src.file); if (!f.has(src.line)) f.set(src.line, []); f.get(src.line).push({ kind, id }); };
    for (const s of ir.systems.values()) add('system', s.id, s.src);
    for (const s of ir.signals.values()) add('signal', s.id, s.src);
    for (const s of ir.states.values()) add('state', s.id, s.src);
    for (const s of ir.params.values()) add('param', s.id, s.src);
    for (const s of ir.watches.values()) add('watch', s.id, s.src);
    for (const s of ir.views.values()) add('view', s.id, s.src);
    for (const s of ir.things.values()) add('thing', s.id, s.src);
    this.decls = m;
  }
  viewPlots() { if (!this.exec) return []; const out = []; for (const v of this.exec.ir.views.values()) for (const p of v.plots || []) out.push(p.id); return out; }
  channelExists(id) { if (!this.exec) return false; const ir = this.exec.ir; return ir.signals.has(id) || (ir.states.has(id) && ['number', 'bool', 'vec3'].includes(ir.states.get(id).type)); }
  channels() {
    if (!this.exec) return [];
    const ir = this.exec.ir, out = [];
    for (const s of ir.signals.values()) if (['number', 'bool', 'vec2', 'vec3'].includes(s.type)) out.push({ id: s.id, kind: 'signal', type: s.type });
    for (const s of ir.states.values()) if (['number', 'bool', 'vec3'].includes(s.type)) out.push({ id: s.id, kind: 'state', type: s.type });
    return out;
  }
  pin(id) { if (!this.pinned.includes(id)) this.pinned.push(id); this.focus({ view: 'traces' }); this.notify(); }
  unpin(id) { this.pinned = this.pinned.filter(x => x !== id); this.notify(); }

  // ---------- the clock ----------
  start() {
    const loop = (now) => {
      const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0; this.last = now;
      this.tick(dt); this.tickReplay(dt);
      for (const fn of this.frameListeners) { try { fn(dt); } catch (e) { console.error(e); } }
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
    this._panelT = setInterval(() => { if (this.running && this.rt && !this.rt.failed) this.notify(); }, 160);
  }
  tick(dt) {
    const rt = this.rt; if (!rt || !this.running || rt.failed) return;
    this.acc += dt * this.speed; let n = 0;
    while (this.acc >= rt.dt && n < 40) { this.applyGestures(); this.snapshotPoses(); if (!this.rt.step()) { this.acc = 0; this.notify(); break; } this.acc -= rt.dt; n++; }
    if (n >= 40) this.acc = 0;
  }
  // ---------- render interpolation ----------
  // The world moves in whole steps of 1/120 s; the screen draws at its own rate. Drawn as it stands after the last step,
  // the board lands up to one step of travel (speed × 1/120 s: 3.3 cm at 4 m/s) away from where the smoothly gliding
  // camera expects it whenever a frame gets one step more or fewer than the one before, and at speed that reads as blur.
  // So the stage draws a blend of the last two steps: `alpha` of the way from the previous to the current one, alpha
  // being how far the clock has run into the next step. That costs at most one step (8 ms) of display latency. The
  // bodies are put back exactly afterwards, so the simulation, the traces and every measurement never see the blend.
  snapshotPoses() {
    const rt = this.rt, w = rt && rt.world; if (!w || !w.list) { this._prev = null; return; }
    const p = this._prev && this._prev.world === w && this._prev.poses.length === w.list.length ? this._prev : (this._prev = { world: w, poses: w.list.map(b => ({ b, x: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0] })) });
    p.stepN = rt.stepN;
    for (let i = 0; i < p.poses.length; i++) { const e = p.poses[i], b = w.list[i]; e.b = b; for (let k = 0; k < 3; k++) { e.x[k] = b.x[k]; e.v[k] = b.v[k]; e.w[k] = b.w[k]; } for (let k = 0; k < 4; k++) e.q[k] = b.q[k]; }
  }
  renderAlpha() { const rt = this.rt; return rt && this.running && !rt.failed ? Math.min(1, Math.max(0, this.acc / rt.dt)) : 1; }
  withRenderState(fn) {
    const rt = this.rt, p = this._prev, w = rt && rt.world;
    // only straight after a step taken by the clock (not a single step, a reset or a hot reload: those draw the world as it is)
    if (!p || !w || p.world !== w || rt.stepN !== p.stepN + 1) return fn();
    const a = this.renderAlpha(); if (a >= 1) return fn();
    const saved = [];
    for (const e of p.poses) {
      const b = e.b;
      // a teleport (respawn, reset) is drawn where the body is now, not as a streak across the sheet
      if (V.dist(e.x, b.x) > 0.5 || Math.abs(Q.dot(e.q, b.q)) < 0.7) continue;
      saved.push([b, b.x, b.q, b.v, b.w]);
      b.x = V.lerp(e.x, b.x, a); b.q = Q.slerp(e.q, b.q, a); b.v = V.lerp(e.v, b.v, a); b.w = V.lerp(e.w, b.w, a);
    }
    try { return fn(); } finally { for (const [b, x, q, v, wv] of saved) { b.x = x; b.q = q; b.v = v; b.w = wv; } }
  }
  stepOnce(k = 1) { this.running = false; for (let i = 0; i < k; i++) { this.applyGestures(); if (!this.rt || !this.rt.step()) break; } this.notify(); }
  setRunning(on) { this.running = on; this.notify(); }
  setSpeed(s) { this.speed = s; store.set('speed', s); this.notify(); }
  // orbit and pan back to the standard view (the zoom is kept)
  squareUp() { this.stage.orbit = { dy: 0, dp: 0 }; this.stage.pan = { x: 0, y: 0 }; }
  saveStage() { const s = this.stage; store.set('stage', { view: s.view, track: s.track, follow: s.follow, zoom: s.zoom, order: s.order, chains: s.chains, overlays: [...s.overlays] }); }
  setChains(on) { this.stage.chains = !!on; this.saveStage(); this.notify(); }

  // ---------- depth order: the strategies in src/lib/depth-order.js ----------
  depthOrder() {
    let m = null; try { m = this.mods && this.files['depth-order.js'] != null ? this.mods.require('depth-order') : null; } catch (e) { m = null; }
    if (!m || !m.strategies) return { name: null, fn: null, names: [], describe: {}, current: null };
    const names = Object.keys(m.strategies), name = this.stage.order && m.strategies[this.stage.order] ? this.stage.order : m.current in m.strategies ? m.current : names[0];
    return { name, fn: m.strategies[name], names, describe: m.describe || {}, current: m.current, module: m };
  }
  setOrder(name) { this.stage.order = name; this.saveStage(); this.notify(); }
  strategyFn(name) { const d = this.depthOrder(); return d.module && d.module.strategies[name] || null; }

  // ---------- clips: record, replay, save, load, score ----------
  setRecording(on) { this.recorder.on = on; if (on) this.recorder.frames = []; this.notify(); }
  useRecording() {
    const c = this.recorder.clip(this.preset ? `${this.preset.id} · stage recording` : 'stage recording');
    if (!c) { this.toast('Nothing recorded yet: turn Record on and let the stage run', true); return null; }
    if (this.preset) c.preset = this.preset.id;
    this.clip = c; this.notify(); return c;
  }
  async recordAutopilot(seconds = 20, o = {}) {
    const p = this.preset, what = o.trick ? `a ${o.trick}` : 'autopilot';
    this.clipBusy = { what: `recording ${seconds} s of ${what}`, p: 0 }; this.notify();
    try {
      const clip = await recordHeadless(this.files, { seconds, trick: o.trick, overlays: [...this.stage.overlays], preset: p ? p.id : null, name: `${p ? p.id : 'clip'} · ${what} ${seconds} s`, onProgress: x => { this.clipBusy.p = x; this.notify(); }, signal: o.signal });
      this.clip = clip; this.toast(`Recorded ${clip.frames.length} frames (${(clip.t1 - clip.t0).toFixed(1)} s)`); return clip;
    } catch (e) { this.toast('Recording failed: ' + e.message, true); return null; }
    finally { this.clipBusy = null; this.notify(); }
  }
  loadClip(text, name) { try { this.clip = clipFromJSON(text); if (name) this.clip.name = name.replace(/\.json$/, ''); this.toast(`Loaded ${this.clip.frames.length} frames`); this.notify(); return this.clip; } catch (e) { this.toast('Not a clip: ' + e.message, true); return null; } }
  clipJSON() { return this.clip ? clipToJSON(this.clip) : null; }
  startReplay(clip = this.clip) {
    if (!clip) { clip = this.useRecording(); if (!clip) return false; }
    this.clip = clip;
    this.replay = { clip, time: 0, playing: true, speed: 1, compare: null, wasRunning: this.replay ? this.replay.wasRunning : this.running };
    this.running = false; this.focus({ view: 'stage' }); this.notify(); return true;
  }
  stopReplay() { const r = this.replay; this.replay = null; if (r && r.wasRunning) this.running = true; this.notify(); }
  replayIndex() {
    const r = this.replay; if (!r) return -1; const fr = r.clip.frames, t = r.clip.t0 + r.time;
    let lo = 0, hi = fr.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (fr[mid].t <= t + 1e-9) lo = mid; else hi = mid - 1; }
    return lo;
  }
  seekReplay(i) { const r = this.replay; if (!r) return; const fr = r.clip.frames; i = Math.max(0, Math.min(fr.length - 1, i)); r.time = fr[i].t - r.clip.t0; this.notify(); }
  stepReplay(k) { const r = this.replay; if (!r) return; r.playing = false; this.seekReplay(this.replayIndex() + k); }
  tickReplay(dt) {
    const r = this.replay; if (!r || !r.playing) return;
    r.time += dt * r.speed; const len = r.clip.t1 - r.clip.t0;
    if (r.time > len) r.time = 0;
  }
  async scoreClip(o = {}) {
    if (!this.clip) throw new Error('no clip: record one, use the stage recording, or load one');
    const d = this.depthOrder(); if (!d.module) throw new Error('src/lib/depth-order.js is missing or does not load');
    const strategies = {}; for (const n of o.strategies || d.names) if (d.module.strategies[n]) strategies[n] = d.module.strategies[n];
    this.clipBusy = { what: 'scoring', p: 0 }; this.notify();
    try {
      const rows = await scoreClip(this.clip, { strategies, cameras: o.cameras || ['axo', 'side-track'], stride: o.stride || 2, chains: o.chains != null ? o.chains : this.stage.chains, signal: o.signal, onProgress: x => { this.clipBusy.p = x; this.notify(); } });
      this.scores = { rows, clip: this.clip.name, at: Date.now() }; return rows;
    } finally { this.clipBusy = null; this.notify(); }
  }

  // ---------- input ----------
  keyDown(code) { this.input.keyDown(code); }
  keyUp(code) { this.input.keyUp(code); }
  releaseAll() { this.input.clear(); }
  autopilotOn() { if (!this.rt) return false; return this.rt.ir.states.has('intent/source') ? this.rt.read('intent/source') === 'autopilot' : false; }
  setAutopilot(on) { this.input.clear(); this.gestures = []; this.input.lastManual = on ? -1e9 : (this.rt ? this.rt.time : 0); this.notify(); }
  gestureList() { try { const c = this.mods && this.mods.require('skate/controls'); return c && c.gestures ? c.gestures : {}; } catch (e) { return {}; } }
  perform(name, o = {}) {
    const gs = this.gestureList(), g = gs[name];
    if (!g) { this.toast(`no gesture "${name}" in skate/controls.js`, true); return false; }
    const t0 = (this.rt ? this.rt.time : 0) + 0.02;
    const evs = g(0).map(e => ({ t: t0 + e.t, key: e.key, down: e.down !== false }));
    this.gestures = this.gestures.concat(evs).sort((a, b) => a.t - b.t);
    if (this.rt) this.input.lastManual = this.rt.time;
    if (!this.running && o.play !== false) this.running = true;
    this.notify();
    return true;
  }
  applyGestures() {
    const t = this.rt.time;
    while (this.gestures.length && this.gestures[0].t <= t + 1e-9) { const e = this.gestures.shift(); if (e.down) this.input.keyDown(e.key); else this.input.keyUp(e.key); }
  }

  // ---------- focus requests from links, the agent and other views ----------
  focus(req) { this.focusReq = Object.assign({ n: (this.focusReq ? this.focusReq.n : 0) + 1 }, req); this.notify(); }
  select(id) { this.selection = id; this.notify(); }
  openFile(file, line, o = {}) { if (this.files[file] == null) { this.toast(`no file ${file}`, true); return false; } this.focus({ view: 'code', file, line: line || 1, find: o.find }); return true; }
  srcOfNode(id) {
    if (!this.exec) return null; const ir = this.exec.ir;
    const s = ir.systems.get(id) || ir.signals.get(id) || ir.states.get(id) || ir.params.get(id) || ir.watches.get(id) || ir.views.get(id) || ir.things.get(id);
    return s ? s.src : null;
  }

  // ---------- headless runs (experiments, the agent's tests) ----------
  headless({ files, opts, script, trick, seconds = 4, seed = 1, keep } = {}) {
    const t0 = performance.now();
    const mods = F.createModules(files || this.files), main = mods.require('main');
    let program = opts && typeof main.createSkateGame === 'function' ? main.createSkateGame(opts) : pickProgram(main);
    if (!program) throw new Error('main.js exports no program');
    const exec = program.compile();
    if (!exec.ok) return { ok: false, diagnostics: exec.diagnostics.filter(d => d.severity !== 'info').map(d => ({ severity: d.severity, message: d.message, at: d.src ? `${d.src.file}:${d.src.line}` : null })) };
    let sc = script;
    if (!sc && trick) { const c = mods.require('skate/controls'); if (!c.routine || !c.gestures[trick]) throw new Error(`unknown trick gesture "${trick}"`); sc = c.routine(trick).script; seconds = Math.max(seconds, 3.6); }
    const rt = exec.start({ input: new F.ScriptInput(sc || []), inspect: true, seed });
    const steps = Math.round(seconds / rt.dt);
    for (let i = 0; i < steps; i++) if (!rt.step()) break;
    const keepTypes = keep || ['trick', 'bail', 'land', 'pop', 'flick', 'scoop', 'wrap', 'catch', 'tailStrike', 'respawn', 'error'];
    const events = rt.events.list().filter(e => keepTypes.includes(e.type)).map(e => ({ t: +e.t.toFixed(3), type: e.type, ...(e.data && typeof e.data === 'object' ? slim(e.data) : { data: e.data }) }));
    const tricks = rt.events.ofType('trick').map(d => ({ name: d.name, landed: d.landed, ...d.measurements, score: d.score }));
    return { ok: !rt.failed, time: +rt.time.toFixed(3), ms: +(performance.now() - t0).toFixed(1), failed: rt.failed ? { message: rt.failed.error.message, system: rt.failed.system, at: rt.failed.src ? `${rt.failed.src.file}:${rt.failed.src.line}` : null } : null, tricks, events, runtime: rt };
  }
  experiments() {
    if (this.files['experiments.js'] == null) return { list: [], error: null };
    try {
      const mods = F.createModules(this.files), ex = mods.require('experiments');
      const list = [];
      for (const [k, v] of Object.entries(ex)) if (v && typeof v.collect === 'function' && typeof v.cases === 'function') list.push({ key: k, exp: v, name: v.name || k, size: v.size, about: v.about || '' });
      return { list, error: null, exports: ex };
    } catch (e) { return { list: [], error: { message: e.message, src: srcOfErr(e) } }; }
  }

  // ---------- lab: links ----------
  link(href) {
    let u; try { u = new URL(href.replace(/^lab:/, 'lab://x/')); } catch (e) { return false; }
    const what = u.pathname.replace(/^\//, ''), q = Object.fromEntries(u.searchParams.entries());
    switch (what) {
      case 'open': { const line = q.line ? +q.line : q.find ? this.lineOf(q.file, q.find) : 1; return this.openFile(q.file || 'main.js', line, { find: q.find }); }
      case 'trace': case 'pin': for (const id of (q.id || '').split(',')) if (id) { if (this.channelExists(id)) { if (!this.pinned.includes(id)) this.pinned.push(id); } else this.toast(`no trace ${id}`, true); } this.focus({ view: 'traces' }); return true;
      case 'node': case 'select': this.select(q.id); this.focus({ view: q.in || 'graph' }); return true;
      case 'trick': case 'perform': this.focus({ view: 'stage' }); return this.perform(q.name || q.id);
      case 'view': this.stage.view = q.name || 'axo'; if (q.track != null) this.stage.track = q.track === '1'; this.squareUp(); this.saveStage(); this.focus({ view: 'stage' }); return true;
      case 'overlay': { const on = q.on == null ? !this.stage.overlays.has(q.name) : q.on === '1'; if (on) this.stage.overlays.add(q.name); else this.stage.overlays.delete(q.name); this.saveStage(); this.focus({ view: 'stage' }); return true; }
      case 'param': if (this.rt && q.id) { try { if (q.value != null && q.value !== '' && Number.isFinite(+q.value)) this.rt.setParam(q.id, +q.value); else if (!this.rt.ir.params.has(q.id)) throw new Error('no param ' + q.id); this.focus({ view: 'params', id: q.id }); } catch (e) { this.toast(e.message, true); } } return true;
      case 'preset': this.loadPreset(q.id); return true;
      case 'doc': this.focus({ view: 'docs', doc: q.id, anchor: q.at }); return true;
      case 'book': if (q.ch != null && !(this.book && this.book.chapters.some(c => c.n === String(q.ch)))) { this.toast('no chapter ' + q.ch, true); return false; } this.focus({ view: 'book', ch: q.ch != null ? String(q.ch) : null, anchor: q.at }); return true;
      case 'exp': case 'run': this.focus({ view: 'experiments', run: q.name || q.id }); return true;
      case 'ask': this.focus({ view: 'agent', ask: q.q || '' }); return true;
      case 'tile': case 'show': this.focus({ view: q.view || q.name }); return true;
      case 'speed': this.setSpeed(+q.x || 1); return true;
      case 'reset': this.reset(); return true;
      case 'autopilot': this.setAutopilot(q.on !== '0'); return true;
      case 'build': this.build({}); return true;
      case 'order': if (!this.strategyFn(q.name)) { this.toast('no depth-order strategy ' + q.name, true); return false; } this.setOrder(q.name); this.focus({ view: 'stage' }); return true;
      case 'record': this.recordAutopilot(+(q.seconds || (q.trick ? 4 : 20)), { trick: q.trick }).then(c => { if (c && q.replay !== '0') this.startReplay(c); }); return true;
      case 'replay': this.startReplay(); return true;
      case 'score': this.focus({ view: 'experiments', clipScores: true, autoscore: true }); return true;
      default: this.toast('unknown lab link ' + href, true); return false;
    }
  }
  lineOf(file, find) { const src = this.files[file] || ''; const i = src.indexOf(find); return i < 0 ? 1 : src.slice(0, i).split('\n').length; }
}
function slim(o) { const out = {}; for (const [k, v] of Object.entries(o)) { if (k === 'from' || k === 'to' || k === 'at') continue; out[k] = typeof v === 'number' ? +v.toFixed(3) : v; } return out; }

// ---------- the agent's scope: what `eval` code can touch ----------
export function labScope(host) {
  const rt = () => host.rt;
  const files = {
    list: () => Object.keys(host.files).sort().map(p => ({ path: p, lines: host.files[p].split('\n').length, edited: host.isDirty(p) })),
    read: (path, from, to) => { const s = host.files[path]; if (s == null) throw new Error('no file ' + path); if (from == null) return s; return s.split('\n').slice(from - 1, to || from + 40).map((l, i) => `${from + i}  ${l}`).join('\n'); },
    grep: (pattern, path) => { const re = pattern instanceof RegExp ? pattern : new RegExp(pattern); const out = []; for (const [p, s] of Object.entries(host.files)) { if (path && p !== path) continue; s.split('\n').forEach((l, i) => { if (re.test(l)) out.push(`${p}:${i + 1}  ${l.trim().slice(0, 160)}`); }); } return out.slice(0, 80); },
    write: (path, src) => { if (typeof src !== 'string') throw new Error('write(path, src): src must be a string'); host.files[path] = src; host.saveEditsSoon(); host.notify(); return { path, lines: src.split('\n').length }; },
    edit: (path, find, replace) => {
      const s = host.files[path]; if (s == null) throw new Error('no file ' + path);
      const n = s.split(find).length - 1;
      if (n === 0) throw new Error(`edit: text not found in ${path} (it must match exactly, including spaces)`);
      if (n > 1) throw new Error(`edit: text occurs ${n} times in ${path}; include more context so it is unique`);
      host.files[path] = s.replace(find, () => replace); host.saveEditsSoon(); host.notify();
      return { path, line: s.slice(0, s.indexOf(find)).split('\n').length };
    },
  };
  const api = {
    host, FORM: F, V: F.V, Q: F.Q, files,
    get game() { return rt(); }, get world() { return rt() && rt().world; },
    run: () => { const r = host.build({}); return r.ok ? { ok: true, ms: r.ms, kept: r.kept, warnings: r.diagnostics.filter(d => d.severity === 'warning').map(d => d.message) } : { ok: false, errors: r.diagnostics.filter(d => d.severity === 'error').map(d => ({ message: d.message, at: d.src ? `${d.src.file}:${d.src.line}` : null })) }; },
    reset: () => { host.reset(); return 'reset'; },
    pause: () => { host.setRunning(false); return 'paused'; }, play: () => { host.setRunning(true); return 'playing'; },
    step: (n = 1) => { host.stepOnce(n); return +rt().time.toFixed(3); },
    advance: (seconds = 1) => { const r = rt(), n = Math.round(seconds / r.dt); for (let i = 0; i < n; i++) { host.applyGestures(); if (!r.step()) break; } host.notify(); return { time: +r.time.toFixed(3), failed: r.failed ? r.failed.error.message : null }; },
    perform: (name) => host.perform(name),
    test: (o = {}) => { const r = host.headless(typeof o === 'string' ? { trick: o } : o); delete r.runtime; return r; },
    simulate: (o = {}) => host.headless(o).runtime,
    read: (id) => rt().read(id),
    trace: (id) => rt().trace(id),
    pin: (id) => { host.pin(id); return host.pinned; },
    events: (type, last = 20) => rt().events.list({ type, last }).map(e => ({ t: +e.t.toFixed(3), type: e.type, source: e.source, ...(e.data && typeof e.data === 'object' ? slim(e.data) : { data: e.data }) })),
    query: (fn) => host.exec.query(fn),
    inspect: (pattern) => rt().inspectNodes(pattern),
    describe: (id) => host.exec.describe(id),
    params: (pattern = '**') => { const re = new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '§').replace(/\*/g, '[^/]*').replace(/§/g, '.*') + '$'); return [...host.exec.ir.params.values()].filter(p => re.test(p.id)).map(p => ({ id: p.id, value: rt().param(p.id), default: p.value, min: p.min, max: p.max, unit: p.unit, label: p.label })); },
    setParam: (id, v) => { rt().setParam(id, v); host.notify(); return rt().param(id); },
    diagnostics: () => host.diags.map(d => ({ severity: d.severity, message: d.message, at: d.src ? `${d.src.file}:${d.src.line}` : null })),
    open: (file, line) => host.openFile(file, line),
    select: (id) => { host.select(id); host.focus({ view: 'graph' }); return host.exec.describe(id); },
    view: (name, track) => { host.stage.view = name; if (track != null) host.stage.track = !!track; host.saveStage(); host.notify(); return name; },
    overlay: (name, on = true) => { if (on) host.stage.overlays.add(name); else host.stage.overlays.delete(name); host.saveStage(); host.notify(); return [...host.stage.overlays]; },
    experiment: async (name, o = {}) => {
      const { list, error } = host.experiments(); if (error) throw new Error(error.message);
      const e = list.find(x => x.key === name || x.name === name); if (!e) throw new Error(`no experiment "${name}" in experiments.js (have: ${list.map(x => x.key).join(', ')})`);
      const rows = await e.exp.collect({ budgetMs: 40 });
      host.focus({ view: 'experiments', show: e.key, rows });
      return o.full ? rows : rows.map(r => ({ case: r.input || r.build, ...(r.result || {}), error: r.error ? r.error.message : undefined }));
    },
    notes: () => host.notes,
    setNotes: (md) => { host.setNotes(md); return md.length; },
    doc: (id) => { const d = host.docs.find(x => x.id === id); if (!d) throw new Error('docs: ' + host.docs.map(x => x.id).join(', ')); return d.body; },
    link: (href) => host.link(href),
    // the book: its contents, a chapter's markdown, and opening a chapter in the Book view
    book: {
      contents: () => host.book ? host.book.chapters.map(c => ({ n: c.n, part: c.part, title: c.title, about: c.about, written: !c.draft })) : [],
      chapter: (n) => { const c = host.book && host.book.chapters.find(x => x.n === String(n)); if (!c) throw new Error('no chapter ' + n); return c.body; },
      search: (text) => { const t = String(text).toLowerCase(); return (host.book ? host.book.chapters : []).filter(c => c.body.toLowerCase().includes(t)).map(c => ({ n: c.n, title: c.title, hits: c.body.toLowerCase().split(t).length - 1 })); },
      open: (n, at) => host.link('lab:book?ch=' + n + (at ? '&at=' + at : '')),
    },
    // depth order and clips (see src/lib/depth-order.js and the stage's Clip and Order menus)
    depthOrder: { list: () => { const d = host.depthOrder(); return d.names.map(n => ({ name: n, current: n === d.name, about: d.describe[n] || '' })); }, use: (name) => { if (!host.strategyFn(name)) throw new Error('no strategy ' + name); host.setOrder(name); return name; } },
    clip: {
      info: () => host.clip ? { name: host.clip.name, source: host.clip.source, frames: host.clip.frames.length, seconds: +(host.clip.t1 - host.clip.t0).toFixed(2) } : null,
      record: async (seconds = 20, trick) => { const c = await host.recordAutopilot(seconds, { trick }); return c && { frames: c.frames.length, seconds: +(c.t1 - c.t0).toFixed(2) }; },
      useRecording: () => { const c = host.useRecording(); return c && { frames: c.frames.length }; },
      replay: () => host.startReplay(), stop: () => { host.stopReplay(); return 'live'; },
      score: async (o = {}) => { const rows = await host.scoreClip(o); host.focus({ view: 'experiments', clipScores: true }); return rows; },
      cameras: Object.keys(SCORE_CAMERAS),
    },
  };
  return api;
}
