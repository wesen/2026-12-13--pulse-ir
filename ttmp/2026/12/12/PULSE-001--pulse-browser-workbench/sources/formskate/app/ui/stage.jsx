// stage.jsx — the skate stage: an orthographic drafting sheet that follows the rider. Keys go to the
// simulation's InputState; the trick pad plays the library's gestures; the views in the program draw the rest.
const { useState, useEffect, useRef } = React;
import { useHost, Seg, Tog, Menu, saveFile } from './common.jsx';
import { Draft, VIEWS, makeCam, readColors, titleBlock, scaleBar } from '../draft.js';
import { fmt } from '../host.js';
import { unpackFrame } from '../clips.js';
const { V, wrapPi, spring } = globalThis.FORM;

export const OVERLAYS = [
  ['shadows', 'Shadows', 'hatched sun shadows'], ['trail', 'Trail', 'onion skin of the last trick'], ['annotations', 'Dims', 'dimension lines from take-off to landing'],
  ['grid', 'Grid', 'the floor grid'], ['forces', 'Forces', 'leg force, foot guides'], ['contacts', 'Contacts', 'contact points and forces on the deck'],
  ['rig', 'Rig', 'the skeleton and centre of mass'], ['sites', 'Sites', 'named sites on the deck'], ['course', 'Course', "the autopilot's waypoints"],
];
// drawing-order tools, in the Order menu
export const ORDER_TOGGLES = [
  ['changes', 'Order changes', 'outline in red the parts whose drawing order just flipped (flicker)'],
  ['truth', 'Truth', 'paint the pixels the drawing order gets wrong (a depth raster, a few times a second)'],
];
const KEYS = { has: c => /^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Digit\d)$/.test(c) };
export const TRICK_LABELS = {
  ollie: 'Ollie', kickflip: 'Kickflip', heelflip: 'Heelflip', popShoveIt: 'Pop shove-it', fsShoveIt: 'FS shove-it', shove360: '360 shove-it',
  varialKickflip: 'Varial kickflip', hardflip: 'Hardflip', inwardHeelflip: 'Inward heelflip', varialHeelflip: 'Varial heelflip', treFlip: '360 flip', laserFlip: 'Laser flip',
  doubleKickflip: 'Double kickflip', doubleHeelflip: 'Double heelflip', impossible: 'Impossible',
};
const KEYHELP = [['↑ / W', 'push'], ['← →', 'carve'], ['↓', 'brake'], ['Space', 'crouch; release to pop'], ['J / L', 'kick / heel flick'], ['I / K', 'backside / frontside scoop'], ['Shift', 'with I/K: 360'], ['O', 'with J/L: double'], ['U', 'wrap (impossible)'], ['R', 'back on the board']];

// The trail's window: the last jump, from its take-off to its landing (or bail) plus 0.1 s of roll-away, kept on the sheet
// for six seconds. It is keyed to the stance's own events, which arrive in the step they happen. (It used to switch at the
// landing to the recognizer's trick, whose event comes a quarter of a second after the landing: for that quarter second
// the trail vanished, or the jump before it came back.)
export function trailSpan(host) {
  const rt = host.rt; if (!rt || !host.stage.overlays.has('trail')) return null;
  const h = rt.history.buf; if (!h.length) return null;
  const last = type => rt.events.list({ type, last: 1 })[0];
  const to = last('takeoff'); if (!to || to.t < h[0].t) return null;
  if (rt.ir.states.has('skater/phase') && rt.read('skater/phase') === 'air') return [to.t, rt.time];
  const ends = [last('land'), last('bail')].filter(e => e && e.t >= to.t).map(e => e.t);
  if (!ends.length) return null;
  const t1 = Math.min(...ends) + 0.1;
  return rt.time - t1 < 6 ? [to.t, t1] : null;
}
const safeRead = (rt, id, d) => { try { return rt.ir.states.has(id) || rt.ir.signals.has(id) ? rt.read(id) : d; } catch (e) { return d; } };
// a compare sheet's label: which strategy draws this half, and what it gets wrong
function sheetLabel(ctx, d, name, h) {
  const C = d.C, lines = [(h ? 'B  ' : 'A  ') + (name || 'keys')];
  if (d.on('truth') && d.truth) lines.push(`${Math.round(d.truth.wrongCm2)} cm² drawn wrong`);
  if (d.on('changes')) lines.push(`${d.flash.size} parts flickering`);
  const w = Math.max(...lines.map(l => l.length)) * 6.2 + 16, hh = 8 + lines.length * 14, x = 10, y = 44;
  ctx.fillStyle = C.stage; ctx.fillRect(x, y, w, hh); ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w, hh);
  lines.forEach((l, i) => d.text(ctx, l, x + 8, y + 12 + i * 14, { size: i ? 9.5 : 10, w: i ? 400 : 700, col: i ? C.muted : C.ink }));
}

export function StageView({ host }) {
  useHost(host, 6);
  const wrap = useRef(null), cv = useRef(null), draft = useRef(new Draft()), draftB = useRef(new Draft()), cam = useRef({ p: null, v: [0, 0], yaw: { x: 0, v: 0 }, s: null });
  const [focused, setFocused] = useState(false);
  const S = host.stage;
  useEffect(() => {
    let C = readColors(wrap.current), W = 0, H = 0, dpr = 1;
    const fit = () => { if (!wrap.current || !cv.current) return; /* the view may have just closed */ const r = wrap.current.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, r.width); H = Math.max(1, r.height); cv.current.width = Math.round(W * dpr); cv.current.height = Math.round(H * dpr); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(wrap.current);
    const mq = window.matchMedia('(prefers-color-scheme: dark)'), recolor = () => setTimeout(() => { C = readColors(wrap.current); draft.current._hatch = {}; draftB.current._hatch = {}; }, 30);
    mq.addEventListener && mq.addEventListener('change', recolor);
    const mo = new MutationObserver(recolor); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const draw = dt => {
      const rt = host.rt, rep = host.replay, ctx = cv.current && cv.current.getContext('2d'); if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = C.stage; ctx.fillRect(0, 0, W, H);
      if (!rt && !rep) return;
      const st = host.stage, view = VIEWS[st.view] || VIEWS.axo, c = cam.current;
      // what the camera follows: the live board, or the recorded one
      let target = [0, 0, 0], vel = [0, 0, 0], f = [1, 0, 0], gy = 0, frame = null, idx = -1;
      if (rep) { idx = host.replayIndex(); frame = rep.clip.frames[idx]; target = frame.cam.target; vel = frame.cam.vel; f = frame.cam.travel; gy = frame.cam.gy || 0; }
      else {
        try { if (rt.world && rt.ir.things.has('board/deck')) { target = rt.world.position('board/deck'); vel = rt.world.velocity('board/deck'); } f = safeRead(rt, 'skater/travel', [1, 0, 0]); } catch (e) { /* no board */ }
        gy = rt.world && rt.world.height ? rt.world.height(target[0], target[2]) : 0;
      }
      // replay that is paused or scrubbed snaps the camera; playing eases it like the live stage
      const cdt = rep ? (rep.playing ? Math.min(0.05, (dt || 1 / 60) * rep.speed) : 0) : Math.min(dt || 1 / 60, 0.05), snap = rep && !rep.playing;
      // aim a little ahead (the spring's lag on a steady ride is about 0.45 s of travel)
      const lead = 0.4;
      const want = st.follow ? [target[0] + vel[0] * lead, target[2] + vel[2] * lead] : [0, 0];
      if (!c.p || snap) { c.p = want.slice(); c.v = [0, 0]; }
      else for (let i = 0; i < 2; i++) { const s = { x: c.p[i], v: c.v[i] }; spring.step(s, want[i], st.follow ? 0.32 : 0.6, cdt); c.p[i] = s.x; c.v[i] = s.v; }
      const yawT = st.track ? Math.atan2(-f[2], f[0]) : 0;
      if (snap) { c.yaw.x = c.yaw.x + wrapPi(yawT - c.yaw.x); c.yaw.v = 0; }
      else { const ys = { x: c.yaw.x, v: c.yaw.v }; spring.step(ys, c.yaw.x + wrapPi(yawT - c.yaw.x), 0.5, cdt); c.yaw.x = ys.x; c.yaw.v = ys.v; }
      c.gy = c.gy == null || snap ? gy : c.gy + (gy - c.gy) * Math.min(1, cdt * 3);
      const order = host.depthOrder(), cmpFn = rep && rep.compare ? host.strategyFn(rep.compare) : null, halves = cmpFn ? 2 : 1;
      const marks = rep ? unpackFrame(frame) : null;
      for (let h = 0; h < halves; h++) {
        const Wh = W / halves, d = h ? draftB.current : draft.current;
        const base = st.view === 'plan' ? Math.min(Wh, H) / 7.5 : Math.min(Wh / 5.5, H / 3.1);
        const k = base * st.zoom, pitch = Math.max(-0.05, Math.min(Math.PI / 2, view.pitch + st.orbit.dp));
        let cm = makeCam(view.yaw + c.yaw.x + st.orbit.dy, pitch, k, [c.p[0], st.view === 'plan' ? 0 : 0.9 + c.gy, c.p[1]], Wh, H);
        // pan: an offset of the view in the sheet's own right and up directions, in metres, so it stays put on the screen
        // while the camera follows, tracks or orbits
        const pan = st.pan || { x: 0, y: 0 };
        if (pan.x || pan.y) cm = makeCam(cm.yaw, cm.pitch, k, V.add(cm.T, V.add(V.mul(cm.r, pan.x), V.mul(cm.u, pan.y))), Wh, H);
        if (!h) c.last = cm;
        ctx.save();
        if (halves > 1) { ctx.beginPath(); ctx.rect(h * Wh, 0, Wh, H); ctx.clip(); ctx.translate(h * Wh, 0); }
        const name = h ? rep.compare : order.name, fn = h ? cmpFn : order.fn;
        d.begin(cm, C, { overlays: st.overlays, span: rep ? null : trailSpan(host), heightAt: !rep && rt.world && rt.world.height ? (x, z) => rt.world.height(x, z) : null, order: fn, orderName: name, chains: st.chains,
          truthKey: rep ? `${idx}|${cm.yaw.toFixed(4)}|${cm.pitch.toFixed(4)}|${cm.s.toFixed(2)}|${Wh}x${H}` : null, now: rep ? rep.time : performance.now() / 1000 });
        if (rep) d.marks = marks;
        else { rt.drawViews(d, dt || 1 / 60); host.recorder.capture(d.marks, rt); }
        d.flush(ctx);
        if (halves > 1) sheetLabel(ctx, d, name, h);
        else if (rep) {
          const t = frame.t - rep.clip.t0, i = frame.info || {};
          titleBlock(ctx, d, cm, [['CLIP', rep.clip.name], ['FRAME', `${idx + 1} / ${rep.clip.frames.length} · ${t.toFixed(2)} s`], ['LAST TRICK', i.trick || '—'], ['ORDER', name || 'keys'], ['TRUTH', d.truth && d.on('truth') ? `${Math.round(d.truth.wrongCm2)} cm² drawn wrong` : 'off']], 'R-01');
        } else {
          const lt = host.lastTrick, sp = rt.world && rt.ir.things.has('board/deck') ? Math.hypot(...V.flat(rt.world.velocity('board/deck'))) : 0;
          titleBlock(ctx, d, cm, [['PRESET', host.preset ? `${host.preset.id} ${host.preset.title}` : '—'], ['LAST TRICK', lt ? `${lt.name}${lt.landed ? '' : ' (bail)'} · ${lt.measurements.air.toFixed(2)} s` : '—'], ['SPEED', `${sp.toFixed(2)} m/s · t ${rt.time.toFixed(1)} s`], ['VIEW', `${view.name}${st.track ? ' · tracking' : ''}`]], host.preset ? host.preset.id : 'S-01');
        }
        scaleBar(ctx, d, cm);
        ctx.restore();
      }
      if (halves > 1) { ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(W / 2) + 0.5, 0); ctx.lineTo(Math.round(W / 2) + 0.5, H); ctx.stroke(); }
    };
    // live, the stage draws the world blended between its last two steps (host.withRenderState); a replay draws recorded frames
    const off = host.onFrame(dt => host.replay ? draw(dt) : host.withRenderState(() => draw(dt)));
    return () => { off(); ro.disconnect(); mo.disconnect(); mq.removeEventListener && mq.removeEventListener('change', recolor); };
  }, [host]);

  // the pointer: drag to orbit; Shift-drag, or drag with the right or middle button, to pan; the wheel zooms
  const onPointerDown = e => {
    wrap.current.focus();
    if (e.button > 2) return;
    const panning = e.shiftKey || e.button === 1 || e.button === 2; if (e.button === 1) e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, o0 = Object.assign({}, host.stage.orbit), p0 = Object.assign({ x: 0, y: 0 }, host.stage.pan);
    const pxPerM = (cam.current.last && cam.current.last.s) || 100; let moved = false;
    const move = ev => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0; if (!moved && Math.hypot(dx, dy) < 4) return; moved = true;
      // the drawing moves with the pointer: the view's centre moves the other way
      if (panning) host.stage.pan = { x: p0.x - dx / pxPerM, y: p0.y + dy / pxPerM };
      else host.stage.orbit = { dy: o0.dy - dx * 0.008, dp: Math.max(-1, Math.min(1.6, o0.dp + dy * 0.006)) };
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); if (moved) host.notify(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  useEffect(() => {
    const el = wrap.current;
    const wheel = e => { e.preventDefault(); host.stage.zoom = Math.max(0.25, Math.min(5, host.stage.zoom * Math.exp(-e.deltaY * 0.0015))); host.saveStage(); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [host]);
  const onKey = (e, down) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (host.replay) { // the keys drive the replay, not the rider
      if (!down) return;
      const r = host.replay;
      if (e.code === 'Space') { e.preventDefault(); r.playing = !r.playing; host.notify(); }
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); host.stepReplay((e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1)); }
      else if (e.code === 'Escape') { e.preventDefault(); host.stopReplay(); }
      return;
    }
    if (!KEYS.has(e.code)) return;
    e.preventDefault(); if (e.repeat) return;
    down ? host.keyDown(e.code) : host.keyUp(e.code);
  };
  const setStage = (k, v) => { host.stage[k] = v; host.saveStage(); host.notify(); };
  const toggleOv = k => { const s = host.stage.overlays; s.has(k) ? s.delete(k) : s.add(k); host.saveStage(); host.notify(); };
  const rt = host.rt, auto = host.autopilotOn();
  const toast = host.trickToast && performance.now() - host.trickToast.at < 2600 ? host.trickToast.d : null;
  return <div className="tabbody stagebody">
    <div className="stagewrap">
      <div className="toolbar">
        <Seg value={S.view} options={Object.entries(VIEWS).map(([k, v]) => ({ value: k, label: v.short, title: v.name }))} onChange={v => { host.squareUp(); setStage('view', v); }} label="View" />
        <Tog on={S.track} onClick={() => setStage('track', !S.track)} title="Turn the sheet with the rider's heading">Track</Tog>
        <Tog on={S.follow} onClick={() => setStage('follow', !S.follow)} title="Keep the rider in the middle">Follow</Tog>
        <span className="lbl">Zoom</span><input type="range" min="0.25" max="4" step="0.05" value={S.zoom} onChange={e => setStage('zoom', +e.target.value)} aria-label="Zoom" />
        <button className="btn sm" onClick={() => { host.squareUp(); setStage('zoom', 1); }} title="Reset orbit, pan and zoom (double-click the stage to reset orbit and pan)">Square up</button>
        <Menu label={<>Show <span className="dim">{OVERLAYS.filter(([k]) => S.overlays.has(k)).length}</span> ▾</>} btnClass="btn sm" className="overlays" title="Overlays">
          {OVERLAYS.map(([k, l, t]) => <button key={k} data-keep className={S.overlays.has(k) ? 'on' : ''} onClick={() => toggleOv(k)}><span className={'box' + (S.overlays.has(k) ? ' on' : '')} /><span className="t">{l}</span><small>{t}</small></button>)}
        </Menu>
        <OrderMenu host={host} toggleOv={toggleOv} error={draft.current.orderError} />
        <ClipMenu host={host} />
      </div>
      {host.replay && <ReplayBar host={host} />}
      {host.clipBusy && <div className="clipbusy"><span>{host.clipBusy.what}…</span><span className="meter"><i style={{ width: Math.round(100 * host.clipBusy.p) + '%' }} /></span></div>}

      <div id="stage" ref={wrap} className="skate-stage" tabIndex={0} onPointerDown={onPointerDown} onContextMenu={e => e.preventDefault()} onDoubleClick={() => { host.squareUp(); host.notify(); }}
        onKeyDown={e => onKey(e, true)} onKeyUp={e => onKey(e, false)} onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); host.releaseAll(); }} aria-label="Skate stage: click, then use the keyboard to ride">
        <canvas ref={cv} />
        {host.replay ? <div className="chip-row"><span className="chip on rec">REPLAY</span>{!host.replay.compare && <span className="chip ghost">Space plays · ← → step · Esc returns live</span>}</div> : <div className="chip-row">
          <button className={'chip' + (auto ? ' on' : '')} onClick={() => host.setAutopilot(!auto)} title={auto ? 'The autopilot is riding. Press a key or click to take over.' : 'You are riding. The autopilot comes back after 8 s without a key.'}>{auto ? 'AUTOPILOT' : 'YOU'}</button>
          {host.recorder.on && <span className="chip rec" title="The stage is recording what it draws (Clip menu)">● REC {recSeconds(host)} s</span>}
          {!focused && <span className="chip ghost">click the stage, then ↑ to push</span>}
          {focused && !auto && <span className="chip ghost">Space pops · J/L flick · I/K scoop · U wraps</span>}
        </div>}
        {toast && !host.replay && <div className={'tricktoast' + (toast.landed ? '' : ' bad')} key={host.trickToast.at}>
          <b>{toast.name}{toast.landed ? '' : ' · bail'}</b>
          <span>flip {fmt(toast.measurements.flip)} · shove {fmt(toast.measurements.shove)}{Math.abs(toast.measurements.wrap) > 0.3 ? ` · wrap ${fmt(toast.measurements.wrap)}` : ''} · air {fmt(toast.measurements.air)} s{toast.landed ? ` · +${toast.score}` : ''}</span>
        </div>}
        {rt && rt.failed && <button className="ovl-box failbanner" onClick={() => rt.failed.src && host.openFile(rt.failed.src.file, rt.failed.src.line)}>
          <b>{rt.failed.system || 'runtime'} stopped at {rt.failed.time.toFixed(2)} s:</b> {rt.failed.error.message}{rt.failed.src ? ` — ${rt.failed.src.file}:${rt.failed.src.line}` : ''}. Fix it and press Run (the world resumes), or Reset.
        </button>}
      </div>
      {host.replay ? <div className="hint"><b>Replay</b><span>{host.replay.clip.name} · Space play/pause · ← → step (Shift: 10) · drag to orbit · Shift-drag to pan · wheel to zoom · Esc live</span></div>
        : <div className="hint"><b>{focused ? 'Riding' : 'Click the stage'}</b><span>↑ push · ←→ carve · Space pop · J/L flick · I/K scoop · U wrap · drag to orbit · Shift-drag or right-drag to pan · wheel to zoom · double-click to square up</span></div>}
    </div>
    <StageSide host={host} />
  </div>;
}

const recSeconds = host => { const f = host.recorder.frames; return f.length > 1 ? (f[f.length - 1].t - f[0].t).toFixed(0) : '0'; };

// the Order menu: which depth-order strategy draws the stage, and the tools that show what it gets wrong
function OrderMenu({ host, toggleOv, error }) {
  const d = host.depthOrder(), S = host.stage;
  return <Menu label={<>Order{error ? <span className="dim bad"> !</span> : null} ▾</>} btnClass="btn sm" className="ordermenu" title="Depth order: how the stage decides what is in front">
    <div className="mh">Depth order <small>src/lib/depth-order.js</small></div>
    {d.names.length ? d.names.map(n => <button key={n} data-keep className={n === d.name ? 'on' : ''} onClick={() => host.setOrder(n)}><span className={'radio' + (n === d.name ? ' on' : '')} /><span className="t">{n}{n === d.current ? <em> · default</em> : null}</span><small>{d.describe[n] || ''}</small></button>)
      : <p className="note">depth-order.js is missing or does not load; the stage sorts by keys.</p>}
    {error && <p className="note bad">The strategy failed this frame: {String(error.message || error)}. The stage fell back to sorting by keys.</p>}
    <div className="mh">Draw</div>
    <button data-keep className={S.chains ? 'on' : ''} onClick={() => host.setChains(!S.chains)}><span className={'box' + (S.chains ? ' on' : '')} /><span className="t">Chain outlines</span><small>each limb and the torso as one outline: no seams at the joints, and only limbs need ordering</small></button>
    {ORDER_TOGGLES.map(([k, l, t]) => <button key={k} data-keep className={S.overlays.has(k) ? 'on' : ''} onClick={() => toggleOv(k)}><span className={'box' + (S.overlays.has(k) ? ' on' : '')} /><span className="t">{l}</span><small>{t}</small></button>)}
    <button onClick={() => host.openFile('depth-order.js', 1)}><span className="t">Edit depth-order.js</span><small>strategies are code: change one and press Run</small></button>
  </Menu>;
}
// the Clip menu: record what the stage draws, replay it, save and load it, score it
function ClipMenu({ host }) {
  const fileRef = useRef(null), rec = host.recorder, clip = host.clip;
  const pick = e => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const c = host.loadClip(String(r.result), f.name); if (c) host.startReplay(c); }; r.readAsText(f); e.target.value = ''; };
  return <>
    <Menu label={<>{rec.on ? <span className="recdot">●</span> : null}Clip ▾</>} btnClass="btn sm" className="clipmenu" title="Record, replay and score clips">
      <div className="mh">Record</div>
      <button data-keep className={rec.on ? 'on' : ''} onClick={() => host.setRecording(!rec.on)}><span className={'box' + (rec.on ? ' on' : '')} /><span className="t">Record the stage</span><small>{rec.on ? `recording: the last ${recSeconds(host)} of ${rec.seconds} s are kept` : `keep the last ${rec.seconds} s of everything the stage draws`}</small></button>
      <button disabled={rec.frames.length < 2} onClick={() => { const c = host.useRecording(); if (c) host.startReplay(c); }}><span className="t">Replay the recording</span><small>{rec.frames.length > 1 ? `${rec.frames.length} frames, ${recSeconds(host)} s` : 'nothing recorded yet'}</small></button>
      <button disabled={!!host.clipBusy} onClick={() => host.recordAutopilot(20).then(c => c && host.startReplay(c))}><span className="t">Record 20 s of autopilot</span><small>a fresh world from this preset's code, run headlessly: the same clip every time</small></button>
      <div className="mh">This clip{clip ? <small> {clip.name} · {clip.frames.length} frames</small> : null}</div>
      <button disabled={!clip} onClick={() => host.startReplay(clip)}><span className="t">Replay</span><small>scrub, step, compare two strategies side by side</small></button>
      <button disabled={!clip} onClick={() => host.focus({ view: 'experiments', clipScores: true })}><span className="t">Score depth-order strategies…</span><small>every strategy against the per-pixel truth (Experiments)</small></button>
      <button disabled={!clip} onClick={() => saveFile(host, (clip.name || 'clip').replace(/[^\w.-]+/g, '-').toLowerCase() + '.json', host.clipJSON())}><span className="t">Save clip…</span><small>JSON, numbers to the millimetre (about 25 MB for 20 s)</small></button>
      <button data-keep onClick={() => fileRef.current && fileRef.current.click()}><span className="t">Load clip…</span><small>a .json clip saved from here</small></button>
    </Menu>
    <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={pick} />
  </>;
}
// the replay bar: transport, scrubber, speed, and a second strategy to compare against
function ReplayBar({ host }) {
  const r = host.replay, fr = r.clip.frames, i = host.replayIndex(), d = host.depthOrder();
  return <div className="toolbar replaybar">
    <button className="btn sm" onClick={() => host.stopReplay()} title="Back to the live stage (Esc)">■ Live</button>
    <button className="ibtn" onClick={() => host.stepReplay(-1)} title="Previous frame (←)" aria-label="Previous frame">⏮</button>
    <button className="ibtn" onClick={() => { r.playing = !r.playing; host.notify(); }} title={r.playing ? 'Pause (Space)' : 'Play (Space)'} aria-label={r.playing ? 'Pause' : 'Play'}>{r.playing ? '❚❚' : '▶'}</button>
    <button className="ibtn" onClick={() => host.stepReplay(1)} title="Next frame (→)" aria-label="Next frame">⏭</button>
    <input className="scrub" type="range" min="0" max={fr.length - 1} step="1" value={i} onChange={e => { r.playing = false; host.seekReplay(+e.target.value); }} aria-label="Frame" />
    <span className="rclock">{(fr[i].t - r.clip.t0).toFixed(2)}<em> / {(r.clip.t1 - r.clip.t0).toFixed(1)} s</em></span>
    <Seg small value={r.speed} options={[{ value: 0.25, label: '¼' }, { value: 0.5, label: '½' }, { value: 1, label: '1×' }]} onChange={v => { r.speed = v; host.notify(); }} label="Speed" />
    <select className="cmp" value={r.compare || ''} onChange={e => { r.compare = e.target.value || null; host.notify(); }} aria-label="Compare with" title="Draw the same frame with a second strategy, side by side">
      <option value="">Compare: off</option>
      {d.names.filter(n => n !== d.name).map(n => <option key={n} value={n}>Compare: {n}</option>)}
    </select>
  </div>;
}

function HoldKey({ host, code, children, wide }) {
  const [down, setDown] = useState(false);
  const on = e => { e.preventDefault(); setDown(true); host.keyDown(code); }, off = () => { if (down) { setDown(false); host.keyUp(code); } };
  return <button className={'keyb' + (down ? ' down' : '') + (wide ? ' wide' : '')} onPointerDown={on} onPointerUp={off} onPointerLeave={off} onPointerCancel={off} onContextMenu={e => e.preventDefault()}>{children}</button>;
}

function StageSide({ host }) {
  const rt = host.rt;
  const gs = host.gestureList(), names = Object.keys(TRICK_LABELS).filter(k => gs[k]).concat(Object.keys(gs).filter(k => !TRICK_LABELS[k] && k !== 'push' && k !== 'carve'));
  const r = (id, d) => rt ? safeRead(rt, id, d) : d;
  const tricks = rt ? rt.events.list({ type: 'trick', last: 8 }).slice().reverse() : [];
  const sp = rt && rt.world && rt.ir.things.has('board/deck') ? Math.hypot(...V.flat(rt.world.velocity('board/deck'))) : 0;
  return <aside className="side">
    <div className="block">
      <header><h2>Score</h2><span className="sub">combo ×{r('score/combo', 0)}</span></header>
      <div className="bignum"><b>{Math.round(r('score/score', 0)).toLocaleString()}</b><span>best single trick {Math.round(r('score/best', 0)).toLocaleString()}</span></div>
      <dl className="kv">
        <dt>phase</dt><dd>{r('skater/phase', '—')}</dd>
        <dt>speed</dt><dd>{sp.toFixed(2)} m/s</dd>
        <dt>deck height</dt><dd>{fmt(r('recognizer/height', 0))} m</dd>
        <dt>flip · shove · wrap</dt><dd>{fmt(r('recognizer/flipTurns', 0))} · {fmt(r('recognizer/shoveTurns', 0))} · {fmt(r('recognizer/wrapTurns', 0))}</dd>
        <dt>driver</dt><dd>{r('intent/source', '—')}</dd>
      </dl>
    </div>
    <div className="block">
      <header><h2>Trick pad</h2><span className="sub">plays the gesture from skate/controls.js</span></header>
      <div className="trickpad">{names.map(n => <button key={n} onClick={() => host.perform(n)} title={'perform ' + n}>{TRICK_LABELS[n] || n}</button>)}</div>
    </div>
    <div className="block">
      <header><h2>Pad</h2><span className="sub">hold, for touch screens</span></header>
      <div className="padgrid">
        <HoldKey host={host} code="ArrowLeft">◀</HoldKey><HoldKey host={host} code="ArrowUp">Push</HoldKey><HoldKey host={host} code="ArrowRight">▶</HoldKey>
        <HoldKey host={host} code="ArrowDown">Brake</HoldKey><HoldKey host={host} code="Space">Pop</HoldKey><HoldKey host={host} code="KeyR">Reset</HoldKey>
      </div>
    </div>
    <div className="block">
      <header><h2>Last tricks</h2></header>
      {tricks.length ? <table className="rt"><thead><tr><th>t</th><th>trick</th><th>air</th><th>score</th></tr></thead><tbody>
        {tricks.map(ev => <tr key={ev.seq} className={ev.data.landed ? '' : 'badrow'}><td>{ev.t.toFixed(1)}</td><td>{ev.data.name}</td><td>{fmt(ev.data.measurements.air)}</td><td>{ev.data.landed ? ev.data.score : 'bail'}</td></tr>)}
      </tbody></table> : <p className="empty">None yet.</p>}
    </div>
    <div className="block">
      <header><h2>Keys</h2></header>
      <dl className="kv keys">{KEYHELP.map(([k, v]) => <React.Fragment key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></React.Fragment>)}</dl>
    </div>
  </aside>;
}
