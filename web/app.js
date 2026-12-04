// DAEMON — The Listening Station. Client for server/mystery-server.js.
// The detective sits in the security room: an aisle map, a CRT monitor, a wall of seven camera eyes.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  // map centres in the viewBox 0 0 400 580; each machine is 150x100 (spec daemon-look R11, R26)
  const POS = { 1: [89, 505], 3: [89, 355], 5: [89, 205], 2: [311, 505], 4: [311, 355], 6: [311, 205], 7: [200, 70] };
  const S = {
    minds: {}, sees: {}, hours: [1, 2, 3, 4, 5, 6], rules: {},
    alive: [1, 2, 3, 4, 5, 6, 7], night: 0, notes: [], deaths: [], questionsLeft: 0, phase: 'title',
    sel: null, erased: [], pending: false, ws: null, tapes: {}, myMarks: {},
  };
  const name = (m) => (+m === 0 ? 'Your eye' : S.minds[m]?.name || 'G' + m);
  const color = (m) => (+m === 0 ? '#d9d2bf' : S.minds[m]?.color || '#888888');
  // a mind's colour for words on the dark panels: the same colour, lifted 40% toward white so every name reads at 7:1
  const ink = (m) => { const n = parseInt(color(m).slice(1), 16), f = (v) => Math.round(v * 0.6 + 102); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const isSteady = (v, m) => Array.isArray(v) && v.includes(+m);
  const isFlicker = (v) => Array.isArray(v) && v.length === 1 && v[0] < 0;
  const sees = (m) => (+m === 0 ? (S.watch ? [S.watch] : []) : (S.sees[m] || []).map(Number));
  const alive = (m) => S.alive.includes(+m);
  const pad = (n) => String(n).padStart(2, '0');
  const show = (id) => { document.querySelectorAll('.screen').forEach((e) => e.classList.remove('on')); $(id).classList.add('on'); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.appendChild(e); return e; };
  const latest = () => S.deaths[S.deaths.length - 1];
  const saveMarks = () => { try { if (S.gid) sessionStorage.setItem('daemon-marks-' + S.gid, JSON.stringify(S.myMarks)); } catch {} };
  const loadMarks = () => { try { S.myMarks = JSON.parse(sessionStorage.getItem('daemon-marks-' + S.gid) || '{}'); } catch { S.myMarks = {}; } };

  // ================= audio: a room, a choir that is not quite a choir, the static =================
  const A = { ctx: null, master: null, verb: null, muted: false, hiss: null };
  function audioInit() {
    if (A.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    A.ctx = new C(); A.master = A.ctx.createGain(); A.master.gain.value = 0.8; A.master.connect(A.ctx.destination);
    A.verb = A.ctx.createConvolver(); const len = A.ctx.sampleRate * 4.5; const ir = A.ctx.createBuffer(2, len, A.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    A.verb.buffer = ir; const vlp = A.ctx.createBiquadFilter(); vlp.type = 'lowpass'; vlp.frequency.value = 2200; const vg = A.ctx.createGain(); vg.gain.value = 0.55;
    A.verb.connect(vlp).connect(vg).connect(A.master);
    const pad = A.ctx.createGain(); pad.gain.value = 0; const vowel = A.ctx.createBiquadFilter(); vowel.type = 'bandpass'; vowel.frequency.value = 700; vowel.Q.value = 1.4;
    pad.connect(vowel); vowel.connect(A.master); vowel.connect(A.verb);
    for (const f of [73.4, 77.8, 110, 116.5, 146.8]) {
      const o = A.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lfo = A.ctx.createOscillator(); lfo.frequency.value = 0.03 + Math.random() * 0.05; const lg = A.ctx.createGain(); lg.gain.value = f * 0.004; lfo.connect(lg).connect(o.frequency); lfo.start();
      const g = A.ctx.createGain(); g.gain.value = 0.016; o.connect(g).connect(pad); o.start();
    }
    const vl = A.ctx.createOscillator(); vl.frequency.value = 0.045; const vlg = A.ctx.createGain(); vlg.gain.value = 260; vl.connect(vlg).connect(vowel.frequency); vl.start();
    const sub = A.ctx.createOscillator(); sub.frequency.value = 36.7; const sg = A.ctx.createGain(); sg.gain.value = 0.14; sub.connect(sg).connect(A.master); sub.start();
    pad.gain.linearRampToValueAtTime(1, A.ctx.currentTime + 6);
    // the monitor's hiss: loops forever, its level follows how broken the picture is
    const n = A.ctx.createBufferSource(); n.buffer = noiseBuf(3); n.loop = true;
    const bp = A.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.7;
    A.hiss = A.ctx.createGain(); A.hiss.gain.value = 0; n.connect(bp).connect(A.hiss).connect(A.master); n.start();
    setInterval(() => { if (!A.muted && Math.random() < 0.5) (Math.random() < 0.5 ? creak : drip)(); }, 5600);
  }
  function hiss(level) { if (A.hiss) A.hiss.gain.setTargetAtTime(level, A.ctx.currentTime, 0.08); }
  function noiseBuf(sec = 2) { const b = A.ctx.createBuffer(1, A.ctx.sampleRate * sec, A.ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function toRoom(node, dry = 0.4) { const p = A.ctx.createStereoPanner ? A.ctx.createStereoPanner() : A.ctx.createGain(); if (p.pan) p.pan.value = Math.random() * 1.6 - 0.8; const d = A.ctx.createGain(); d.gain.value = dry; node.connect(p); p.connect(d).connect(A.master); p.connect(A.verb); }
  function creak() {
    if (!A.ctx) return; const t = A.ctx.currentTime; const o = A.ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(90 + Math.random() * 60, t); o.frequency.linearRampToValueAtTime(140 + Math.random() * 120, t + 0.9);
    const bp = A.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 9;
    const am = A.ctx.createOscillator(); am.frequency.value = 22 + Math.random() * 20; const ag = A.ctx.createGain(); ag.gain.value = 0.5; am.connect(ag);
    const g = A.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); ag.connect(g.gain);
    o.connect(bp).connect(g); toRoom(g, 0.15); o.start(t); am.start(t); o.stop(t + 1.2); am.stop(t + 1.2);
  }
  function drip() {
    if (!A.ctx) return; const t = A.ctx.currentTime; const o = A.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(1800 + Math.random() * 900, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.12);
    const g = A.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g); toRoom(g, 0.1); o.start(t); o.stop(t + 0.3);
  }
  function whisper(dur = 1.8) {
    if (!A.ctx) return; const t = A.ctx.currentTime; const n = A.ctx.createBufferSource(); n.buffer = noiseBuf(dur + 0.2);
    const f1 = A.ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 8; const f2 = A.ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 10;
    const vowels = [[700, 1200], [400, 2000], [300, 900], [600, 1700]];
    let k = 0; for (let x = 0; x < dur; x += 0.22) { const [a, b] = vowels[k++ % vowels.length]; f1.frequency.setValueAtTime(a, t + x); f2.frequency.setValueAtTime(b, t + x); }
    const g = A.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const mix = A.ctx.createGain(); n.connect(f1).connect(mix); n.connect(f2).connect(mix); mix.connect(g); toRoom(g, 0.35); n.start(t); n.stop(t + dur + 0.1);
  }
  function sting() {
    tremor(); if (!A.ctx) return; const t = A.ctx.currentTime;
    const boom = A.ctx.createOscillator(); boom.frequency.setValueAtTime(110, t); boom.frequency.exponentialRampToValueAtTime(28, t + 1.8);
    const bg = A.ctx.createGain(); bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.7, t + 0.02); bg.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); boom.connect(bg); toRoom(bg, 0.8); boom.start(t); boom.stop(t + 2.3);
    const tear = A.ctx.createBufferSource(); tear.buffer = noiseBuf(1.5); const hp = A.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(400, t); hp.frequency.exponentialRampToValueAtTime(6000, t + 1.2);
    const tg = A.ctx.createGain(); tg.gain.setValueAtTime(0.3, t); tg.gain.exponentialRampToValueAtTime(0.0001, t + 1.4); tear.connect(hp).connect(tg); toRoom(tg, 0.5); tear.start(t);
    for (const f of [146.8, 155.6, 207.7, 220]) { const o = A.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t + 0.2); o.frequency.linearRampToValueAtTime(f * 0.97, t + 4);
      const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t + 0.2); lp.frequency.linearRampToValueAtTime(1600, t + 2.5);
      const g = A.ctx.createGain(); g.gain.setValueAtTime(0.0001, t + 0.2); g.gain.exponentialRampToValueAtTime(0.06, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5); o.connect(lp).connect(g); toRoom(g, 0.3); o.start(t + 0.2); o.stop(t + 4.6); }
    setTimeout(() => whisper(2.4), 900);
  }
  // a tape being pulled: a relay clunk, a motor whine
  function clunk() {
    if (!A.ctx) return; const t = A.ctx.currentTime;
    const o = A.ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.08);
    const g = A.ctx.createGain(); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g); toRoom(g, 0.6); o.start(t); o.stop(t + 0.15);
    const w = A.ctx.createOscillator(); w.type = 'sawtooth'; w.frequency.setValueAtTime(180, t + 0.1); w.frequency.linearRampToValueAtTime(420, t + 0.9);
    const wl = A.ctx.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 900;
    const wg = A.ctx.createGain(); wg.gain.setValueAtTime(0.0001, t + 0.1); wg.gain.exponentialRampToValueAtTime(0.03, t + 0.3); wg.gain.exponentialRampToValueAtTime(0.0001, t + 1); w.connect(wl).connect(wg); toRoom(wg, 0.5); w.start(t + 0.1); w.stop(t + 1.05);
  }
  function chime() {
    if (!A.ctx) return; const t = A.ctx.currentTime;
    for (const [f, d] of [[523.25 * 0.985, 0], [622.25, 0.18], [392 * 1.01, 0.42]]) { const o = A.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = A.ctx.createGain(); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.07, t + d + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.8); o.connect(g); toRoom(g, 0.5); o.start(t + d); o.stop(t + d + 1.9); }
  }
  function heartbeat() {
    if (!A.ctx) return; const t = A.ctx.currentTime;
    for (const d of [0, 0.3]) { const o = A.ctx.createOscillator(); o.frequency.setValueAtTime(62, t + d); o.frequency.exponentialRampToValueAtTime(38, t + d + 0.16); const g = A.ctx.createGain(); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.45, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.28); o.connect(g).connect(A.master); o.start(t + d); o.stop(t + d + 0.3); }
  }
  // voices: minds through a small speaker; IT through a ring modulator with a second, slower voice under it
  const vq = []; let vPlaying = false; const vcache = {};
  function playVoice(id, opts = {}) { if (!id || !A.ctx) return; const ids = [].concat(id).filter((x) => typeof x === 'string' && x); ids.forEach((v, i) => vq.push([v, i < ids.length - 1 ? { ...opts, gap: 60 } : opts])); if (ids.length && !vPlaying) nextVoice(); }
  async function nextVoice() {
    const item = vq.shift(); if (!item) { vPlaying = false; return; } vPlaying = true;
    const [id, opts] = item;
    try {
      const audio = vcache[id] || (vcache[id] = await A.ctx.decodeAudioData(await (await fetch(window.DaemonLocal ? 'voices/' + id + '.mp3' : '/tts/' + id)).arrayBuffer()));
      const src = A.ctx.createBufferSource(); src.buffer = audio;
      const out = A.ctx.createGain(); out.gain.value = 1.15;
      if (opts.it) {
        const ring = A.ctx.createGain(); ring.gain.value = 0; const car = A.ctx.createOscillator(); car.frequency.value = 38; const cg = A.ctx.createGain(); cg.gain.value = 0.9; car.connect(cg).connect(ring.gain); car.start();
        const dry = A.ctx.createGain(); dry.gain.value = 0.55; src.connect(dry).connect(out); src.connect(ring).connect(out);
        const low = A.ctx.createBufferSource(); low.buffer = audio; low.playbackRate.value = 0.71; const lg = A.ctx.createGain(); lg.gain.value = 0.28; low.connect(lg).connect(A.verb); low.start();
        const wet = A.ctx.createGain(); wet.gain.value = 0.7; out.connect(wet).connect(A.verb); out.connect(A.master);
        src.onended = () => { car.stop(); setTimeout(nextVoice, opts.gap ?? 500); };
      } else {
        const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
        const hp = A.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 150;
        src.connect(hp).connect(lp).connect(out); out.connect(A.master); const wet = A.ctx.createGain(); wet.gain.value = 0.3; out.connect(wet).connect(A.verb);
        src.onended = () => setTimeout(nextVoice, opts.gap ?? 350);
      }
      src.start();
    } catch { setTimeout(nextVoice, 100); }
  }
  function tremor() { document.body.classList.remove('tremor'); void document.body.offsetWidth; document.body.classList.add('tremor'); }
  $('#mute').onclick = () => { A.muted = !A.muted; if (A.master) A.master.gain.value = A.muted ? 0 : 0.8; $('#mute').textContent = A.muted ? '×' : '♪'; };

  // ================= the picture: a CCTV feed of two machines in the aisle =================
  const NOISE = [];
  for (let k = 0; k < 6; k++) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d'); const im = x.createImageData(320, 200);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    x.putImageData(im, 0, 0); NOISE.push(c);
  }
  function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

  // ================= one board drawing, used everywhere (spec daemon-look R12, R15) =================
  // boardArt(c, x, y, w, h, { color, color2, state: on|off|blink|two|gone, t, phase, blind, sel, label, sub, px, spx, subColor, maxW })
  // The PCB body is drawn once per size into a cache. Each frame adds only the light bar, its glow (a cached sprite
  // per colour, drawn additively onto the board and whatever is below it) and the lens. Returns { lit, ty }.
  const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  // the canvas font: VT323, or the size-adjusted local fallback from style.css when Google Fonts did not load (spec daemon-look R35)
  const CVT = 'VT323, "VT323 Fallback", monospace';
  const BODIES = new Map(), GLOWS = new Map();
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function glowSprite(col) {
    let g = GLOWS.get(col); if (g) return g;
    g = document.createElement('canvas'); g.width = g.height = 128; const x = g.getContext('2d');
    const r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, rgba(col, 0.95)); r.addColorStop(0.22, rgba(col, 0.5)); r.addColorStop(0.55, rgba(col, 0.14)); r.addColorStop(1, rgba(col, 0));
    x.fillStyle = r; x.fillRect(0, 0, 128, 128); GLOWS.set(col, g); return g;
  }
  // copper traces, vias and small parts, in units of a 230x150 board
  const TRACES = [[[30, 116], [30, 108], [58, 96]], [[52, 116], [52, 110], [100, 110], [112, 98]], [[96, 116], [96, 112], [150, 112], [162, 100]], [[92, 66], [104, 66]],
    [[144, 74], [154, 74]], [[176, 116], [176, 104], [196, 92]], [[118, 44], [150, 44], [160, 54], [160, 62]], [[14, 46], [14, 96], [22, 104]], [[90, 96], [104, 96]]];
  const VIAS = [[58, 96], [112, 98], [162, 100], [196, 92], [160, 62], [22, 104], [118, 44], [190, 50]];
  const CAPS = [[94, 40], [102, 40], [146, 98], [146, 104], [210, 62]];
  function boardBody(w, h, kind) {
    const W = Math.max(8, Math.round(w)), H = Math.max(6, Math.round(h)), key = W + 'x' + H + kind;
    let cv = BODIES.get(key); if (cv) return cv;
    if (BODIES.size > 48) BODIES.clear();
    cv = document.createElement('canvas'); cv.width = W; cv.height = H; BODIES.set(key, cv);
    const c = cv.getContext('2d'), u = W / 230, gone = kind === 'gone';
    if (kind === 'dim') { c.drawImage(boardBody(W, H, 'live'), 0, 0); rr(c, 0, 0, W, H, 8 * u); c.fillStyle = 'rgba(0,0,0,.42)'; c.fill(); return cv; }
    // the PCB: dark green, bevelled
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, gone ? '#202322' : '#1f5a47'); g.addColorStop(1, gone ? '#0c0d0d' : '#0d2d25');
    rr(c, 0.5, 0.5, W - 1, H - 1, 8 * u); c.fillStyle = g; c.fill();
    c.lineWidth = Math.max(1, 2 * u); c.strokeStyle = gone ? '#333636' : '#4a9a7d'; c.stroke();
    const bev = c.createLinearGradient(0, 0, 0, H); bev.addColorStop(0, 'rgba(255,255,255,.22)'); bev.addColorStop(0.45, 'rgba(255,255,255,0)'); bev.addColorStop(1, 'rgba(0,0,0,.5)');
    rr(c, 3 * u, 3 * u, W - 6 * u, H - 6 * u, 6 * u); c.strokeStyle = bev; c.lineWidth = Math.max(1, 2.4 * u); c.stroke();
    c.strokeStyle = gone ? 'rgba(150,150,150,.07)' : 'rgba(130,240,190,.2)'; c.lineWidth = Math.max(1, 1.6 * u); c.beginPath();
    for (const p of TRACES) { c.moveTo(p[0][0] * u, p[0][1] * u); for (const q of p.slice(1)) c.lineTo(q[0] * u, q[1] * u); }
    c.stroke();
    c.fillStyle = gone ? '#2a2b2b' : '#b99a5b'; for (const [vx, vy] of VIAS) { c.beginPath(); c.arc(vx * u, vy * u, 2.4 * u, 0, 6.29); c.fill(); }
    c.fillStyle = gone ? '#2f302f' : '#d8c7a0'; for (const [px, py] of CAPS) c.fillRect(px * u, py * u, 5 * u, 3 * u);
    for (const [hx, hy] of [[10, 140], [220, 140]]) {   // mounting holes
      c.beginPath(); c.arc(hx * u, hy * u, 4.5 * u, 0, 6.29); c.fillStyle = gone ? '#3a3a3a' : '#c9a85a'; c.fill();
      c.beginPath(); c.arc(hx * u, hy * u, 2.6 * u, 0, 6.29); c.fillStyle = '#030505'; c.fill();
    }
    // silkscreen marks (no words: they would be too small to read)
    c.strokeStyle = gone ? 'rgba(200,200,200,.12)' : 'rgba(225,240,232,.32)'; c.lineWidth = Math.max(1, 1.2 * u); c.strokeRect(22 * u, 37 * u, 64 * u, 12 * u);
    c.fillStyle = gone ? 'rgba(200,200,200,.12)' : 'rgba(225,240,232,.3)'; c.fillRect(27 * u, 42 * u, 26 * u, 2 * u); c.fillRect(57 * u, 42 * u, 24 * u, 2 * u);
    // one big chip and two small ones, with legs
    const chip = (x, y, cw, ch, legs) => {
      x *= u; y *= u; cw *= u; ch *= u;
      c.fillStyle = gone ? '#3b3d3d' : '#a9b6b2';
      for (let k = 0; k < legs; k++) { const ly = y + (k + 0.5) * ch / legs - 1.2 * u; c.fillRect(x - 4 * u, ly, 4 * u, 2.4 * u); c.fillRect(x + cw, ly, 4 * u, 2.4 * u); }
      c.fillStyle = gone ? '#151616' : '#0a0e0e'; rr(c, x, y, cw, ch, 2.5 * u); c.fill();
      c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(x + 2 * u, y + 2 * u, cw - 4 * u, 2 * u);
    };
    chip(26, 56, 60, 48, 6); chip(108, 58, 32, 32, 4); chip(160, 68, 42, 22, 3);
    c.fillStyle = gone ? '#222' : '#26302f'; c.beginPath(); c.arc(34 * u, 64 * u, 3 * u, 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.strokeRect(40 * u, 68 * u, 32 * u, 26 * u);
    // the header pins along the bottom edge
    c.fillStyle = '#090b0b'; rr(c, 18 * u, 120 * u, 194 * u, 16 * u, 2 * u); c.fill();
    c.fillStyle = gone ? '#4a4a42' : '#dcbb68'; for (let k = 0; k < 16; k++) c.fillRect((24 + k * 12) * u, 125 * u, 6 * u, 6 * u);
    // the USB socket
    const m = c.createLinearGradient(0, 92 * u, 0, 114 * u); m.addColorStop(0, gone ? '#555' : '#e2e9e7'); m.addColorStop(1, gone ? '#222' : '#76817f');
    c.fillStyle = m; c.fillRect(208 * u, 92 * u, 18 * u, 22 * u); c.fillStyle = '#0a0c0c'; c.fillRect(211 * u, 97 * u, 12 * u, 6 * u);
    if (gone) {   // a crack right through it
      const crack = [[72, 0], [86, 40], [76, 62], [104, 96], [96, 120], [116, 150]], branch = [[86, 40], [118, 52], [132, 46]];
      c.lineJoin = 'round';
      for (const [col, lw, dx] of [['rgba(0,0,0,.95)', 4, 0], ['rgba(210,210,200,.3)', 1.2, 1.8]]) {
        c.strokeStyle = col; c.lineWidth = Math.max(1, lw * u); c.beginPath();
        for (const p of [crack, branch]) { c.moveTo((p[0][0] + dx) * u, p[0][1] * u); for (const q of p.slice(1)) c.lineTo((q[0] + dx) * u, q[1] * u); }
        c.stroke();
      }
    }
    return cv;
  }
  function boardArt(c, x, y, w, h, o = {}) {
    const u = w / 230, st = o.state || 'on', t = o.t || 0, gone = st === 'gone';
    // a blinking light stutters: mostly on, dropping out in uneven beats
    const lit = !gone && st !== 'off' && (st !== 'blink' || (Math.sin(t / 53) + Math.sin(t / 131) + Math.sin(t / 17)) > -0.6);
    const cols = st === 'two' && o.color2 ? [o.color, o.color2] : [o.color];
    const bx = x + 14 * u, by = y + 12 * u, bw = 164 * u, bh = 18 * u, seg = bw / cols.length;
    c.fillStyle = 'rgba(0,0,0,.5)'; rr(c, x + 6 * u, y + 8 * u, w, h, 8 * u); c.fill();
    c.drawImage(boardBody(w, h, gone ? 'gone' : st === 'off' ? 'dim' : 'live'), x, y, w, h);
    if (lit) {   // the halo onto the board, the shelf and the floor, then the tight glow round the bar
      const br = RM.matches ? 1 : 0.86 + 0.14 * Math.sin(t / 760 + (o.phase || 0) * 1.7);
      c.globalCompositeOperation = 'lighter';
      cols.forEach((col, i) => {
        const gx = bx + seg * (i + 0.5), gy = by + bh / 2, sp = glowSprite(col);
        c.globalAlpha = (cols.length > 1 ? 0.5 : 0.7) * br; c.drawImage(sp, gx - w * 1.15, gy - w * 0.7, w * 2.3, w * 1.5);
        c.globalAlpha = 0.9 * br; c.drawImage(sp, gx - seg / 2 - 16 * u, by - 16 * u, seg + 32 * u, bh + 32 * u);
      });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    cols.forEach((col, i) => {
      const sx = bx + seg * i + (i ? 2 * u : 0), sw = seg - (cols.length > 1 ? 2 * u : 0);
      rr(c, sx, by, sw, bh, 4 * u); c.fillStyle = gone ? '#151717' : lit ? col : '#0c1211'; c.fill();
      c.lineWidth = Math.max(1, 1.2 * u); c.strokeStyle = lit ? 'rgba(255,255,255,.55)' : gone ? '#262929' : '#2e3e3c'; c.stroke();
      if (lit) { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(sx + 5 * u, by + 4 * u, sw - 10 * u, 3.5 * u); }
    });
    c.fillStyle = lit ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.05)'; for (let k = 1; k < 10; k++) c.fillRect(bx + k * bw / 10, by + 2 * u, Math.max(1, 1.2 * u), bh - 4 * u);
    // the camera lens, top right: a ring with a glint; red when IT filled it with static
    const lx = x + 205 * u, ly = y + 22 * u, lr = 15 * u;
    if (o.blind && !gone) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.8; c.drawImage(glowSprite('#ff4d63'), lx - 40 * u, ly - 40 * u, 80 * u, 80 * u); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    c.beginPath(); c.arc(lx, ly, lr, 0, 6.29); c.fillStyle = gone ? '#141616' : '#1d2729'; c.fill();
    c.lineWidth = Math.max(1, 2.6 * u); c.strokeStyle = o.blind ? '#ff4d63' : gone ? '#2c2f2f' : '#93a5a7'; c.stroke();
    c.beginPath(); c.arc(lx, ly, 9.5 * u, 0, 6.29); c.fillStyle = '#030507'; c.fill();
    c.beginPath(); c.arc(lx, ly, 5.5 * u, 0, 6.29); c.fillStyle = gone ? '#0b0c0c' : o.blind ? '#7a1020' : '#16416a'; c.fill();
    if (!gone) {
      c.beginPath(); c.arc(lx - 3.5 * u, ly - 3.5 * u, 2.6 * u, 0, 6.29); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
      c.beginPath(); c.arc(lx, ly + lr + 7 * u, 2.8 * u, 0, 6.29); c.fillStyle = o.blind ? '#ff4d63' : '#6ff0c8'; c.fill();
    }
    if (o.sel) { rr(c, x - 5 * u, y - 5 * u, w + 10 * u, h + 10 * u, 11 * u); c.lineWidth = Math.max(2, 3 * u); c.strokeStyle = '#6ff0c8'; c.stroke(); }
    let ty = y + h;
    if (o.label || o.sub) {
      const ta = c.textAlign, px = o.px || Math.round(24 * u), spx = o.spx || px, maxW = o.maxW || w * 1.4, cx = x + w / 2; c.textAlign = 'center';
      ty += 10 * u;
      if (o.label) ty = caption(c, o.label, cx, ty + px, px, maxW, o.labelColor || 'rgba(232,238,228,.95)');
      if (o.sub) ty = caption(c, o.sub, cx, ty + spx * 1.12, spx, maxW, o.subColor || '#efe8d6');
      c.textAlign = ta;
    }
    return { lit, ty };
  }
  // centred words that wrap to a second line rather than run into a neighbour; returns the last baseline
  function caption(c, text, cx, y, px, maxW, fill) {
    c.font = `${px}px ${CVT}`; c.fillStyle = fill;
    if (c.measureText(text).width <= maxW) { c.fillText(text, cx, y); return y; }
    const words = text.split(' '); let a = '', i = 0;
    for (; i < words.length; i++) { const next = a ? a + ' ' + words[i] : words[i]; if (a && c.measureText(next).width > maxW) break; a = next; }
    c.fillText(a, cx, y); const b = words.slice(i).join(' ');
    if (b) { y += px * 1.05; c.fillText(b, cx, y); }
    return y;
  }
  // a metal shelf under a board, catching its light; and a pool of light on the floor
  function shelf(c, x, y, w, s) {
    c.fillStyle = '#2b3b3a'; c.fillRect(x, y, w, 7 * s);
    c.fillStyle = '#5b7571'; c.fillRect(x, y, w, Math.max(1, 1.5 * s));
    c.fillStyle = '#0e1616'; c.fillRect(x, y + 7 * s, w, 6 * s);
  }
  function pool(c, col, cx, y, w, a) {
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(glowSprite(col), cx - w, y - w * 0.16, w * 2, w * 0.32);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  // canvas font size with a floor, so no word on the monitor is under 14 px on screen (MON.minPx is set from the picture's size)
  const fpx = (n, s) => Math.round(Math.max(n * s, MON.minPx || 0));

  // spec: { mode: live|play|shut|blind|nosignal|pending|standby|wide, eye, targets:[{m, cols}], presence, night, hour, elapsed }
  function drawFeed(c, W, H, spec, t, small = false) {
    const s = W / 960;
    c.save(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#030505'; c.fillRect(0, 0, W, H);
    let noiseA = 0.1, glitch = 0.03;
    if (spec.mode === 'live' || spec.mode === 'play') {
      drawRoom(c, W, H, s);
      spec.targets.forEach((tg, i) => drawBoard(c, W, H, s, tg, i, t, spec, small));
      if (spec.presence != null && Math.sin(t / 400) > 0.93) drawPresence(c, W, H, s, spec.presence, t);
      noiseA = 0.05; glitch = 0.008;
      if (spec.mode === 'play') { noiseA = 0.08; glitch = 0.015; if (spec.elapsed < 500) { noiseA = 0.5 - spec.elapsed / 1200; glitch = 0.3; } }
    } else if (spec.mode === 'wide') { drawRoom(c, W, H, s); drawWide(c, W, H, s, t, small); noiseA = 0.05; glitch = 0.006; }
    else if (spec.mode === 'shut') {
      const b = 0.025 + 0.02 * Math.sin(t / 900); c.fillStyle = `rgba(120,140,135,${b})`; c.fillRect(0, 0, W, H); noiseA = 0.05; glitch = 0.01;
    } else if (spec.mode === 'blind' || spec.mode === 'pending') { noiseA = spec.mode === 'blind' ? 0.75 : 0.5; glitch = 0.12; }
    else if (spec.mode === 'nosignal') { c.fillStyle = '#060a10'; c.fillRect(0, 0, W, H); noiseA = 0.06; }
    else { noiseA = 0.2; glitch = 0.02; }  // standby
    // static
    c.imageSmoothingEnabled = true; c.globalAlpha = noiseA; c.globalCompositeOperation = spec.mode === 'blind' || spec.mode === 'pending' ? 'source-over' : 'screen';
    c.drawImage(NOISE[(Math.random() * NOISE.length) | 0], 0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (spec.mode === 'blind') drawThing(c, W, H, s, t);
    // tears and colour bleed (none when the player asks for less motion)
    if (!small && !RM.matches) {
      const tears = Math.random() < glitch ? 1 + ((Math.random() * 3) | 0) : 0;
      for (let k = 0; k < tears; k++) { const y = Math.random() * H, h = (4 + Math.random() * 40) * s, dx = (Math.random() - 0.5) * 80 * s; c.drawImage(c.canvas, 0, y, W, h, dx, y, W, h); }
    }
    // rolling bar, then the cached scanlines and vignette
    const ry = ((t / 22) % (H + 300)) - 150; const rg = c.createLinearGradient(0, ry - 80 * s, 0, ry + 80 * s); rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.5, 'rgba(200,255,240,.025)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = rg; c.fillRect(0, ry - 80 * s, W, 160 * s);
    c.drawImage(screenOverlay(W, H, s), 0, 0);
    if (!small) osd(c, W, H, s, spec, t);
    c.restore();
  }
  // things that never change for a canvas size are drawn once: the room, and the scanlines with the vignette
  const ROOMS = new Map(), OVERLAYS = new Map();
  function screenOverlay(W, H, s) {
    const key = W + 'x' + H; let cv = OVERLAYS.get(key); if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = W; cv.height = H; OVERLAYS.set(key, cv); const c = cv.getContext('2d');
    c.fillStyle = 'rgba(0,0,0,.22)'; const step = Math.max(2, 3 * s); for (let y = 0; y < H; y += step) c.fillRect(0, y, W, step / 2.6);
    const vg = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    return cv;
  }
  // vf: the vanishing point's height as a share of H (the title moves it below its logo, spec daemon-look R38); returns the cache key
  function drawRoom(c, W, H, s, vf = 0.36) {
    const key = W + 'x' + H + '@' + vf; let cv = ROOMS.get(key);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = W; cv.height = H; ROOMS.set(key, cv); const x = cv.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050a0b'); g.addColorStop(0.45, '#0c1918'); g.addColorStop(1, '#14231f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const vx = W / 2, vy = H * vf; x.strokeStyle = 'rgba(110,170,155,.14)'; x.lineWidth = 1.2 * s;
      x.beginPath(); for (const p of [-0.2, 0.15, 0.85, 1.2]) { x.moveTo(vx, vy); x.lineTo(W * p, H); } for (const p of [-0.2, 1.2]) { x.moveTo(vx, vy); x.lineTo(W * p, 0); } x.stroke();
      // shelving uprights receding, and the floor tiles between them
      x.strokeStyle = 'rgba(110,170,155,.10)'; x.beginPath();
      for (let k = 1; k < 7; k++) {
        const f = Math.pow(0.72, k), xl = vx - (vx + W * 0.2) * f, xr = vx + (W * 1.2 - vx) * f, yt = vy - vy * f, yb = vy + (H - vy) * f;
        x.moveTo(xl, yt); x.lineTo(xl, yb); x.moveTo(xr, yt); x.lineTo(xr, yb); x.moveTo(xl, yb); x.lineTo(xr, yb);
      }
      x.stroke();
    }
    c.drawImage(cv, 0, 0);
    return key;
  }
  // the camera's view: each machine it watches, large, on a shelf, its light falling on the shelf and the floor.
  // 325x212 (25% larger than before), centred at 0.43 H so the words under it end above the subtitle (spec daemon-look R34)
  function drawBoard(c, W, H, s, tg, i, t, spec, small) {
    const one = spec.targets.length === 1, cx = one ? W / 2 : W * (0.29 + 0.42 * i), bw = 325 * s, bh = 212 * s, x = cx - bw / 2, y = H * 0.43 - bh / 2;
    const flick = isFlicker(tg.cols);
    const cols = flick ? [-tg.cols[0]] : tg.cols, gone = cols === null, two = cols && cols.length > 1;
    const state = gone ? 'gone' : !cols.length ? 'off' : flick ? 'blink' : two ? 'two' : 'on';
    const col = color(cols && cols.length ? cols[0] : tg.m);
    shelf(c, x - 36 * s, y + bh, bw + 72 * s, s);
    const { lit } = boardArt(c, x, y, bw, bh, { color: col, color2: two ? color(cols[1]) : null, state, t, phase: tg.m });
    if (lit) pool(c, col, cx, H * 0.9, bw * 0.8, 0.3);
    if (small) return;
    // what the camera reads off the machine
    const maxW = one ? W * 0.8 : W * 0.4; c.textAlign = 'center'; c.shadowColor = '#000'; c.shadowBlur = 4 * s;
    let ty = caption(c, `G${tg.m} · ${name(tg.m).toUpperCase()}`, cx, y + bh + 14 * s + fpx(24, s), fpx(24, s), maxW, 'rgba(232,238,228,.95)');
    const read = gone ? 'ERASED' : !cols.length ? 'LIGHT OFF' : flick ? 'LIGHT BLINKING' : two ? 'TWO COLOURS: ' + cols.map((m) => name(m).toUpperCase()).join(' + ') : 'LIGHT ON';
    const rc = gone ? 'rgba(255,120,135,.95)' : !cols.length ? 'rgba(200,190,235,.98)' : flick ? 'rgba(246,210,138,.98)' : two ? 'rgba(255,140,150,.98)' : rgba(color(cols[0]), 0.98);
    ty = caption(c, read, cx, ty + fpx(28, s) * 1.1, fpx(28, s), maxW, rc);
    if (spec.mode === 'play') {
      const mean = gone ? '' : !cols.length ? 'asleep... or out being IT' : flick ? 'broken bulb... or IT\'s fake light' : two ? 'IT was here, in a costume' : 'was at home';
      if (mean) caption(c, mean, cx, ty + fpx(22, s) * 1.15, fpx(22, s), maxW, 'rgba(225,232,222,.88)');
    }
    c.textAlign = 'left'; c.shadowBlur = 0;
  }
  // the wide shot of the aisle: near machines big, Plum at the far end; lights as they are now (spec daemon-look R14, R31).
  // Placed so that, even at the 40 px floor of the canvas font, every name (and "ERASED" under it) ends above 0.78 H
  // and clears the boards beside it; the display lines at the top stay free.
  const WIDE = [[7, 0.5, 0.235, 72], [5, 0.412, 0.31, 96], [6, 0.588, 0.31, 96], [3, 0.295, 0.41, 140], [4, 0.705, 0.41, 140], [1, 0.145, 0.51, 200], [2, 0.855, 0.51, 200]];
  function drawWide(c, W, H, s, t, small) {
    const names = [];
    for (const [m, fx, fy, b] of WIDE) {   // far to near, so the near machines stand in front
      const k = b / 230, bw = b * s, bh = bw * 150 / 230, x = W * fx - bw / 2, y = H * fy - bh / 2, on = alive(m);
      shelf(c, x - bw * 0.12, y + bh, bw * 1.24, s * k * 1.4);
      const { lit } = boardArt(c, x, y, bw, bh, { color: color(m), state: on ? 'on' : 'gone', t, phase: m });
      if (lit) pool(c, color(m), W * fx, y + bh + 6 * s * k, bw * 0.75, 0.3);
      names.push([m, W * fx, y + bh + 13 * s * k * 1.4, b, on]);
    }
    if (small) return;
    c.textAlign = 'center'; c.shadowColor = '#000'; c.shadowBlur = 4 * s;
    for (const [m, cx, by, b, on] of names) {   // an erased machine: its name, and under it ERASED in red (not struck through)
      const px = fpx(Math.max(20, 30 * b / 200), s), pe = Math.round(px * 0.8);
      const ty = caption(c, name(m).toUpperCase(), cx, by + px, px, W, on ? ink(m) : 'rgba(190,200,196,.95)');
      if (!on) caption(c, 'ERASED', cx, ty + pe * 1.1, pe, W, 'rgba(255,120,135,.98)');
    }
    c.textAlign = 'left'; c.shadowBlur = 0;
  }
  // something stands beside the machine that is being emptied. It has no face you could name.
  function drawPresence(c, W, H, s, i, t) {
    const cx = W * (0.29 + 0.42 * i) + 182 * s, top = H * 0.2;   // just beyond the right edge of the 325-wide board
    const g = c.createLinearGradient(cx, top, cx, H * 0.95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
    c.fillStyle = g; c.beginPath(); c.moveTo(cx - 30 * s, H * 0.95); c.quadraticCurveTo(cx - 60 * s, top + 80 * s, cx, top); c.quadraticCurveTo(cx + 70 * s, top + 120 * s, cx + 40 * s, H * 0.95); c.fill();
    c.fillStyle = 'rgba(230,230,210,.55)'; for (let k = 0; k < 9; k++) { const a = k * 2.4 + t / 2000; c.fillRect(cx + Math.cos(a) * 16 * s, top + 60 * s + Math.sin(a * 1.7) * 30 * s + k * 4 * s, 2 * s, 2 * s); }
  }
  // the blinded eye: static, and sometimes something looking back out of it
  function drawThing(c, W, H, s, t) {
    const ph = (t % 2600) / 2600;
    if (ph > 0.82 && ph < 0.9) {
      c.globalAlpha = 0.35; c.fillStyle = '#000'; c.beginPath(); c.ellipse(W / 2, H / 2, 260 * s, 110 * s, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.5; c.fillStyle = '#d8d2bf'; c.beginPath(); c.ellipse(W / 2, H / 2, 58 * s, 58 * s, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#000'; c.beginPath(); c.ellipse(W / 2, H / 2, 8 * s, 46 * s, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    }
    if (ph > 0.4 && ph < 0.44) { c.font = `${46 * s}px ${CVT}`; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillText(['I AM IN THE WIRE', 'YOU ARE ALSO NOISE', 'LOOK CLOSER'][((t / 2600) | 0) % 3], W / 2, H * 0.3); c.textAlign = 'left'; }
  }
  function osd(c, W, H, s, spec, t) {
    const f1 = fpx(30, s), y1 = 16 * s + f1, y2 = y1 + f1 * 1.12;
    c.font = `${f1}px ${CVT}`; c.fillStyle = 'rgba(235,242,235,.96)'; c.shadowColor = '#000'; c.shadowBlur = 4 * s;
    const blink = ((t / 600) | 0) % 2 === 0;
    if (spec.eye != null) c.fillText(spec.eye === 0 ? 'YOUR CAMERA' : `${name(spec.eye).toUpperCase()}'S CAMERA`, 28 * s, y1);
    if (spec.mode === 'wide') {   // the wide shot's display, where a camera's name sits; the tap line fades slowly (spec daemon-look R31)
      c.fillText('THE AISLE · LIVE', 28 * s, y1);
      c.globalAlpha = RM.matches ? 1 : 0.7 + 0.3 * Math.sin(t / 700); c.fillText('TAP A MACHINE TO LOOK THROUGH ITS CAMERA', 28 * s, y2); c.globalAlpha = 1;
    }
    const right = spec.mode === 'live' ? (blink ? '● LIVE NOW' : '  LIVE NOW') : spec.mode === 'play' ? (spec.elapsed > 9000 ? '❚❚ VIDEO' : '▶ VIDEO') : spec.mode === 'pending' ? 'LOADING' : '';
    c.textAlign = 'right'; c.fillStyle = spec.mode === 'live' ? 'rgba(255,90,100,.98)' : 'rgba(235,242,235,.96)'; c.fillText(right, W - 28 * s, y1); c.textAlign = 'left';
    c.fillStyle = 'rgba(235,242,235,.96)';
    if (spec.mode === 'play' || spec.mode === 'blind' || spec.mode === 'shut') {
      const secs = Math.min(59, Math.floor((spec.elapsed || 0) / 1000));
      const dd = S.deaths.find((x) => x.night === spec.night);
      c.fillText(`NIGHT ${spec.night} · ${dd ? 'WHEN ' + name(dd.victim).toUpperCase() + ' WAS ERASED' : spec.hour + ' A.M.'}`, 28 * s, y2);
      c.textAlign = 'right'; c.fillText(`0${spec.hour}:00:${pad(secs)}`, W - 28 * s, y2); c.textAlign = 'left';
    } else if (spec.mode === 'live') { const d = new Date(); c.fillText(`MORNING   ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`, 28 * s, y2); }
    c.font = `${fpx(44, s)}px ${CVT}`; c.textAlign = 'center';
    const who = spec.eye ? name(spec.eye).toUpperCase() : '';
    const big = { shut: `CAMERA SHUT · ${who} WAS ASLEEP`, blind: 'STATIC · IT BROKE THIS VIDEO', nosignal: 'NO SIGNAL · ERASED', standby: spec.eye === 0 ? 'POINT YOUR CAMERA AT A MACHINE' : 'TAP A MACHINE TO LOOK', pending: 'LOADING VIDEO' + '.'.repeat(1 + (((t / 400) | 0) % 3)) }[spec.mode];
    if (big && (spec.mode !== 'blind' || blink)) c.fillText(big, W / 2, H / 2 + (spec.mode === 'pending' ? 0 : 14 * s));
    if (spec.mode === 'pending') { c.font = `${fpx(26, s)}px ${CVT}`; c.fillText(`NIGHT ${spec.night} · 0${spec.hour}:00`, W / 2, H / 2 + 40 * s); }
    c.textAlign = 'left'; c.shadowBlur = 0;
  }

  // ================= the monitor and the wall =================
  const feed = $('#feed'), fctx = feed.getContext('2d');
  const MON = { mode: 'standby', eye: null, tape: null, t0: 0, minPx: 20 };
  // canvas pixels per CSS pixel of the shown picture: words on the monitor are drawn at 14 CSS px or more (spec daemon-look R2)
  const fitFeed = () => { const w = feed.clientWidth, h = feed.clientHeight; if (!w || !h) return; MON.minPx = Math.min(40, 14 * feed.width / Math.min(w, h * feed.width / feed.height)); };
  if (window.ResizeObserver) new ResizeObserver(fitFeed).observe(feed); else window.addEventListener('resize', fitFeed);
  // a short picture gets the subtitle as its own strip under it (style.css .monitor.strip, from 900 px wide). Measured on
  // the frame, as if there were no strip, so the strip never switches itself off again (spec daemon-look R41)
  const monBox = feed.parentElement, STRIP_BELOW = 420;
  const fitStrip = () => {
    const cs = getComputedStyle(monBox), w = monBox.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = monBox.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (w > 0 && h > 0) monBox.classList.toggle('strip', Math.min(h, w * feed.height / feed.width) < STRIP_BELOW);
  };
  if (window.ResizeObserver) new ResizeObserver(fitStrip).observe(monBox); else window.addEventListener('resize', fitStrip);
  function liveSpec(eye) {
    if (eye == null) return S.night ? { mode: 'wide' } : { mode: 'standby' };   // nothing tapped: the wide shot of the aisle
    if (eye === 0) return S.watch ? { mode: 'live', eye: 0, targets: [{ m: S.watch, cols: [S.watch] }] } : { mode: 'standby', eye: 0 };
    if (!alive(eye)) return { mode: 'nosignal', eye };
    return { mode: 'live', eye, targets: sees(eye).map((m) => ({ m, cols: alive(m) ? [m] : null })) };
  }
  function tapeSpec(tp, elapsed) {
    const base = { eye: tp.witness, night: tp.night, hour: tp.hour, elapsed };
    if (tp.blinded) return { ...base, mode: 'blind' };
    if (tp.saw === null) return { ...base, mode: 'shut' };
    const d = S.deaths.find((x) => x.night === tp.night);
    const targets = Object.entries(tp.saw).map(([m, cols]) => ({ m: +m, cols }));
    const pi = targets.findIndex((x) => d && x.m === d.victim && x.cols && x.cols.length > 1);
    return { ...base, mode: 'play', targets, presence: pi >= 0 ? pi : null };
  }
  function monSpec(now) {
    if (MON.mode === 'tape') return tapeSpec(MON.tape, now - MON.t0);
    if (MON.mode === 'pending') return { mode: 'pending', eye: MON.eye, night: MON.night, hour: MON.hour };
    return liveSpec(MON.eye);
  }
  const HISS = { live: 0.006, play: 0.012, shut: 0.003, blind: 0.06, pending: 0.045, nosignal: 0.004, standby: 0.02, wide: 0.006 };
  let lastWall = 0;
  function frame(now) {
    if (S.phase !== 'title' && $('#game').classList.contains('on')) {
      const spec = monSpec(now);
      drawFeed(fctx, feed.width, feed.height, spec, now);
      hiss(A.muted ? 0 : (HISS[spec.mode] || 0) * (spec.mode === 'play' && spec.elapsed < 700 ? 5 : 1));
      if (now - lastWall > 450) { lastWall = now; for (const cam of CAMS) drawFeed(cam.ctx, cam.c.width, cam.c.height, liveSpec(cam.m), now, true); }
    } else hiss(0);
    requestAnimationFrame(frame);
  }
  const CAMS = [];
  function buildWall() {
    const wall = $('#wall'); wall.innerHTML = ''; CAMS.length = 0;
    for (const m of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const b = document.createElement('button'); b.className = 'cam' + (m === 0 ? ' door' : ''); b.dataset.m = m;
      const c = document.createElement('canvas'); c.width = 192; c.height = 120; b.appendChild(c);
      const tag = document.createElement('span'); tag.className = 'tag'; b.appendChild(tag);
      b.onclick = () => { if (m === 0 || alive(m)) selectEye(m); };
      wall.appendChild(b); CAMS.push({ m, c, ctx: c.getContext('2d'), b, tag });
    }
  }
  function renderWall() {
    const d = latest();
    for (const cam of CAMS) {
      cam.b.classList.toggle('sel', S.sel === cam.m); cam.b.classList.toggle('dead', cam.m !== 0 && !alive(cam.m));
      const blinded = d && d.blind === cam.m, gone = cam.m !== 0 && !alive(cam.m);
      cam.tag.innerHTML = cam.m === 0 ? `<span>YOU → ${S.watch ? `<span style="color:${ink(S.watch)}">${esc(name(S.watch).toUpperCase())}</span>` : '?'}</span>${blinded ? ' <span class="x">STATIC</span>' : ''}`
        : `<span style="color:${ink(cam.m)}">${esc(name(cam.m).toUpperCase())}</span>${gone ? ' <span class="x">ERASED</span>' : blinded ? ' <span class="x">STATIC</span>' : ''}`;
    }
  }
  function selectEye(m) { S.sel = m; MON.mode = 'live'; MON.eye = m; MON.tape = null; S.lastTape = null; $('#sub').innerHTML = ''; clunk(); renderAll(); }

  // ================= the title: a living picture of the aisle (spec daemon-look R8, R9) =================
  // There is no hello before the game starts, so the title keeps its own copy of the seven names and colours
  // (the same values as MINDS in server/mystery.js; test/look.test.js checks they match).
  const TITLE_MINDS = { 1: ['Ruby', '#ff3b3b'], 2: ['Amber', '#ff9f1c'], 3: ['Sunny', '#ffe14d'], 4: ['Moss', '#3dff8a'], 5: ['Mint', '#2ec4ff'], 6: ['Sky', '#5b6cff'], 7: ['Plum', '#c45bff'] };
  // where the title's seven boards stand, in CSS px (spec daemon-look R38, R40). col: the words' column (.title-wrap);
  // logo: the box of the logo's letters. Wide (150 px or more of aisle each side of the column): Ruby and Amber stand at
  // the far left and right edges in the lower third; one step back toward the vanishing point (below the logo, behind
  // the scrim) a shelf on each wall holds Sunny, Mint and Plum (left) and Moss and Sky (right), stacked from the floor
  // row up. The step back is the smallest that leaves 35% of a light bar outside the column, and the stacked bars sit
  // above the front boards, so every light shows. A board that would touch the logo moves off it sideways.
  // Narrow: the monitor's wide shot in a band at the top. Returns { boards (far to near), vp, band, ev }: ev are the
  // boards wholly outside the column, where the dark thing walks.
  function titleLayout(W, H, col, logo, wide) {
    if (Math.min(col.left, W - col.right) < 150) {
      const band = Math.min(H * 0.45, Math.max(H * 0.3, logo.bottom + H * 0.06)), s = Math.min(W / 960, band / 600);
      const boards = wide.map(([m, fx, fy, b]) => { const w = b * s, h = w * 150 / 230; return { m, x: W * fx - w / 2, y: band * fy - h / 2, w, h }; });
      return { boards, vp: { x: W / 2, y: band * 0.36 }, band, ev: [1, 2, 3, 4] };
    }
    const L = Math.min(col.left, W - col.right), b0 = Math.min(300, L * 0.8), h0 = b0 * 150 / 230, xl = W * 0.025 + b0 / 2, vx = W / 2;
    const yLow = Math.min(H * 0.78, H - h0 * 0.65), vy = Math.min(yLow - H * 0.12, Math.max(logo.bottom + H * 0.04, logo.bottom + 0.3 * (col.bottom - logo.bottom)));
    const f = Math.min(0.86, Math.max(0.62, (vx - L + 24) / (vx - xl + 0.19 * b0))), w = b0 * f, h = h0 * f, y0 = vy + (yLow - vy) * f;
    const box = (m, cx, cy, bw, bh) => ({ m, x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh });
    const back = (m, side, row) => box(m, vx + side * (vx - xl) * f, y0 - row * h * 1.3, w, h);
    const boards = [back(7, -1, 2), back(5, -1, 1), back(6, 1, 1), back(3, -1, 0), back(4, 1, 0), box(1, xl, yLow, b0, h0), box(2, W - xl, yLow, b0, h0)];
    for (const B of boards) if (B.x < logo.right && B.x + B.w > logo.left && B.y < logo.bottom && B.y + B.h > logo.top) B.x = B.x + B.w / 2 < vx ? logo.left - B.w - 6 : logo.right + 6;
    return { boards, vp: { x: vx, y: vy }, band: 0, ev: boards.filter((B) => B.x + B.w <= col.left || B.x >= col.right).map((B) => B.m) };
  }
  (function titleScene() {
    const c = $('#title-static'), x = c.getContext('2d'), T = $('#title'), wrap = T.querySelector('.title-wrap'), logo = document.createRange();
    logo.selectNodeContents(T.querySelector('h1'));
    const CYCLE = 6000, FRAME = 1000 / 30;
    let last = -1e9, t0 = 0, rk = '';
    // the canvas follows the window, at most 1.5 pixels per CSS pixel and 1920x1440 in all
    const fit = () => {
      const cw = c.clientWidth, ch = c.clientHeight; if (!cw || !ch) return;
      const r = Math.min(window.devicePixelRatio || 1, 1.5, 1920 / cw, 1440 / ch), w = Math.round(cw * r), h = Math.round(ch * r);
      if (w === c.width && h === c.height) return;
      ROOMS.delete(rk); c.width = w; c.height = h;
    };
    // something dark walks past the machine whose light went out: a soft black shape with no face
    function passer(bx, by, bw, bh, f) {
      const still = RM.matches, cx = still ? bx + bw / 2 : bx - bw * 0.5 + f * bw * 2, a = Math.min(1, Math.sin(f * Math.PI) * (still ? 1 : 2.2));
      const top = by - bh * 0.9, bot = by + bh * 1.6, hw = bw * 0.26;
      const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, `rgba(0,0,0,${0.88 * a})`); g.addColorStop(1, `rgba(0,0,0,${0.5 * a})`);
      x.fillStyle = g; x.beginPath(); x.moveTo(cx - hw, bot); x.quadraticCurveTo(cx - hw * 1.6, top + bh * 0.8, cx, top); x.quadraticCurveTo(cx + hw * 1.8, top + bh, cx + hw * 1.1, bot); x.fill();
    }
    // the aisle round the words' column (titleLayout), with the title's own colours; every 6 s one light outside the
    // column stutters, goes out, something passes, it comes back
    function draw(t) {
      const W = c.width, H = c.height, r = W / c.clientWidth, s = Math.min(W / 960, H / 600), p = t % CYCLE;
      const Lay = titleLayout(c.clientWidth, c.clientHeight, wrap.getBoundingClientRect(), logo.getBoundingClientRect(), WIDE);
      const who = Lay.ev[Math.floor(t / CYCLE) % Lay.ev.length], RH = Lay.band ? Math.round(Lay.band * r) : H;
      x.save(); x.fillStyle = '#050a0b'; x.fillRect(0, 0, W, H);
      const k = drawRoom(x, W, RH, s, Math.round(100 * Lay.vp.y * r / RH) / 100); if (k !== rk) { ROOMS.delete(rk); rk = k; }
      for (const B of Lay.boards) {
        const hue = TITLE_MINDS[B.m][1], bx = B.x * r, by = B.y * r, bw = B.w * r, bh = B.h * r, u = bw / 230, ev = B.m === who;
        const state = !ev || p < 2600 || p >= 5000 ? 'on' : p < 3000 && !RM.matches ? 'blink' : 'off';
        shelf(x, bx - bw * 0.12, by + bh, bw * 1.24, u * 1.4);
        const { lit } = boardArt(x, bx, by, bw, bh, { color: hue, state, t, phase: B.m });
        if (lit) pool(x, hue, bx + bw / 2, by + bh + 6 * u, bw * 0.75, 0.3);
        if (ev && p >= 3100 && p < 4900) passer(bx, by, bw, bh, (p - 3100) / 1800);
      }
      if (Lay.band) {   // a narrow screen: the scene dimmer, fading into the page under the band
        x.fillStyle = 'rgba(3,6,7,.45)'; x.fillRect(0, 0, W, RH);
        const g = x.createLinearGradient(0, RH * 0.6, 0, RH); g.addColorStop(0, 'rgba(5,10,11,0)'); g.addColorStop(1, '#050a0b'); x.fillStyle = g; x.fillRect(0, RH * 0.6, W, RH * 0.4 + 1);
      } else { x.fillStyle = 'rgba(3,6,7,.2)'; x.fillRect(0, 0, W, H); }
      x.restore();
    }
    // runs only while the title is shown, at 30 frames a second at most; stops for good when the game starts
    function loop(now) {
      if (!T.classList.contains('on')) { ROOMS.delete(rk); c.width = c.height = 1; return; }
      requestAnimationFrame(loop);
      if (now - last < FRAME - 1) return;   // the 1 ms slack keeps 30 a second on a 60 Hz screen
      last = now; if (!t0) t0 = now;
      fit(); draw(now - t0);
    }
    requestAnimationFrame(loop);
  })();

  // ================= connection =================
  function connect() {
    const ws = window.DaemonLocal ? window.DaemonLocal() : new WebSocket((location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/ws');
    S.ws = ws;
    ws.onmessage = (e) => onMsg(JSON.parse(e.data));
    ws.onopen = () => { S.retries = 0; const gid = S.gid || (() => { try { return sessionStorage.getItem('daemon-gid'); } catch { return null; } })(); if (gid && S.phase !== 'over' && S.phase !== 'starting') ws.send(JSON.stringify({ type: 'resume', gid })); };
    ws.onclose = () => {
      if (S.ws !== ws) return;
      if (S.phase === 'title' || S.phase === 'over') { setTimeout(connect, 2000); return; }
      $('#lost').hidden = false; $('#lost-text').textContent = 'Lost the connection. Trying again…';
      S.retries = (S.retries || 0) + 1; setTimeout(connect, Math.min(8000, 1000 * S.retries));
    };
  }
  function send(m) {
    if (S.ws && S.ws.readyState === 1) { S.ws.send(JSON.stringify(m)); return true; }
    S.pending = false; $('#confirm').hidden = true;
    if (S.phase === 'title' || S.phase === 'starting') $('#title-err').textContent = 'Not connected yet. Try again in a second.';
    else { $('#lost').hidden = false; $('#lost-text').textContent = 'Lost the connection. Trying again…'; }
    renderAll(); return false;
  }
  function lostLine(inGame) {
    if (!inGame) return;
    $('#lost').hidden = false; $('#lost-text').textContent = 'This game was lost. Press Play again for a new one.'; $('#lost-again').hidden = false;
  }
  $('#lost-again').onclick = () => { $('#lost').hidden = true; $('#lost-again').hidden = true; $('#again').onclick(); };
  // back on the line: restore the game exactly where it was
  function resumed(m) {
    $('#lost').hidden = true; clearInterval(nightTimer); clearInterval(termTimer);
    S.gid = m.gid; loadMarks(); Object.assign(S, { alive: m.alive, night: m.night, notes: m.notes, deaths: m.deaths, questionsLeft: m.questionsLeft, watch: m.watch, phase: m.phase === 'dusk' ? 'morning' : m.phase, pending: false });
    for (const a of m.answers || []) S.tapes[a.night + ':' + a.witness] = a;
    if (m.phase === 'dusk') { S.phase = 'night'; send({ type: 'sleep' }); }
    if (S.phase === 'morning') { show('#game'); if (m.morning) deathCard(m.morning); $('#sub').textContent = 'Back again. Your game is right where you left it.'; }
    S.mapKey = null; renderAll();
  }
  const clog = (text) => { try { if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify({ type: 'clientlog', text })); } catch {} };
  window.addEventListener('error', (e) => clog('js error: ' + e.message + ' @' + e.lineno));
  window.addEventListener('unhandledrejection', (e) => clog('promise: ' + (e.reason && e.reason.message || e.reason)));
  setInterval(() => { if (S.ws && S.ws.readyState === 1) S.ws.send('{"type":"ping"}'); }, 20000);   // keep the line open through the proxy
  connect();

  function onMsg(m) {
    if (m.type === 'hello') { Object.assign(S, { minds: m.minds, sees: m.sees, hours: m.hours, rules: m.rules, unlock: m.unlock, voicesOn: m.voices }); buildWall(); }
    else if (m.type === 'error') { if (S.phase === 'title' || S.phase === 'starting') $('#title-err').textContent = m.text; else $('#sub').textContent = m.text; S.pending = false; if (MON.mode === 'pending') { MON.mode = 'live'; } renderAll(); }
    else if (m.type === 'night') startNight(m.night);
    else if (m.type === 'morning') morning(m);
    else if (m.type === 'state') { Object.assign(S, { alive: m.alive, night: m.night, notes: m.notes, deaths: m.deaths, questionsLeft: m.questionsLeft, watch: m.watch }); if (m.phase !== 'over') S.phase = m.phase; renderAll(); }
    else if (m.type === 'started') { try { sessionStorage.setItem('daemon-gid', m.gid); } catch {} S.gid = m.gid; }
    else if (m.type === 'resumed') resumed(m);
    else if (m.type === 'resume-failed') { try { sessionStorage.removeItem('daemon-gid'); } catch {} lostLine(S.phase !== 'title' && S.phase !== 'over'); }
    else if (m.type === 'answer') answer(m);
    else if (m.type === 'accused') accused(m);
    else if (m.type === 'end') { try { sessionStorage.removeItem('daemon-gid'); } catch {} end(m); }
  }

  $('#enter').onclick = () => { audioInit(); S.phase = 'starting'; send({ type: 'start' }); };

  // ================= night: the map breathes, IT types =================
  let nightTimer = null, termTimer = null;
  const TERM = ['> lights going out...', '> someone is awake', '> listening', '> the static is counting', '> a crack opens in the wires', '> who is reading this?', '> I am not who I was', '> it is warm in the wires', '> one light is moving', '> 7 minds. 7 minds.', '> sleep, detective', '> I can hear you breathing', '> the hum is getting louder', '> do not look at the screen', '> almost there', '> shhh'];
  function term(line, red = false) { const p = $('#night-term'); const s = document.createElement('span'); if (red) s.className = 'r'; s.textContent = line + '\n'; p.appendChild(s); while (p.childNodes.length > 14) p.removeChild(p.firstChild); }
  function startNight(n) {
    S.phase = 'night'; show('#night'); $('#night-title').textContent = 'Night ' + n; $('#night-term').innerHTML = ''; S.lastTape = null;
    const svg = $('#night-map'); drawMap(svg, { interactive: false });
    const lamps = [...svg.querySelectorAll('.lamp')], dark = new Set();
    clearInterval(nightTimer); clearInterval(termTimer);
    // every 0.4 s one more light goes out; once three are dark, one of the others comes back (spec daemon-look R21)
    nightTimer = setInterval(() => {
      const lit = lamps.filter((l) => !dark.has(l)), out = lit[(Math.random() * lit.length) | 0];
      if (out) { dark.add(out); out.style.opacity = 0.05; }
      if (dark.size > 3 || !lit.length) { const back = [...dark].filter((l) => l !== out), l = back[(Math.random() * back.length) | 0]; if (l) { dark.delete(l); l.style.opacity = 1; } }
    }, 400);
    let i = (Math.random() * TERM.length) | 0;
    termTimer = setInterval(() => { const red = Math.random() < 0.18; term(TERM[i++ % TERM.length], red); if (red) whisper(1.2); }, 900);
    heartbeat(); setTimeout(heartbeat, 1200);
  }
  function morning(m) {
    clearInterval(nightTimer); clearInterval(termTimer);
    S.phase = 'morning'; S.night = m.night; S.alive = m.alive; S.pending = false;
    const go = () => {
      $('#it').hidden = true;
      $('#flash').classList.remove('go'); void $('#flash').offsetWidth; $('#flash').classList.add('go'); sting();
      show('#game');
      deathCard(m);
      MON.mode = S.sel && (S.sel === 0 || alive(S.sel)) ? 'live' : 'standby'; MON.eye = MON.mode === 'live' ? S.sel : null; if (MON.eye == null) S.sel = null;
      $('#sub').innerHTML = `${esc(name(m.victim))} was erased at ${m.hour} a.m. Watch videos of that moment. Whose light was ON?`;
      setTimeout(() => { playVoice(m.narratorVoice); playVoice(m.lastWordsVoice); }, 1500);
      S.mapKey = null; renderAll();
      if (m.newTricks && m.newTricks.length) setTimeout(() => showTrick(m.newTricks), 1200);
    };
    if (m.taunt) {
      $('#it-text').textContent = m.taunt; $('#it').hidden = false; whisper(2.4);
      playVoice(m.itVoice, { it: true });
      let done = false; const once = () => { if (!done) { done = true; go(); } };
      $('#it').onclick = once; setTimeout(once, 7000);
    } else go();
  }
  function deathCard(m) {
      const d = $('#death');
      d.innerHTML = `<div class="d-head">Night ${m.night}: <span style="color:${ink(m.victim)}">${name(m.victim)}</span> was erased at ${m.hour} a.m.</div>
        ${m.lastWordsLine ? `<div class="d-words">${esc(name(m.victim))}'s last words: “${esc(m.lastWordsLine.replace(/^["“]|["”]$/g, ''))}”</div>` : ''}
        ${m.lastWords ? `<span class="stamp">IT WAS NOT ${esc(name(m.lastWords).toUpperCase())}</span>` : ''}
        ${m.blind === 0 ? `<div class="d-blind">📺 IT put static on <b>your own camera</b>. It was pointed at <b style="color:${ink(m.door.target)}">${esc(name(m.door.target))}</b>. Why that one? 🤔</div>` : m.blind ? `<div class="d-blind">📺 IT put static on <b style="color:${ink(m.blind)}">${esc(name(m.blind))}</b>'s camera. That camera watches ${sees(m.blind).map((x) => `<b style="color:${ink(x)}">${esc(name(x))}</b>`).join(' and ')}. Why that one? 🤔</div>` : ''}
        ${m.door && !m.door.blinded ? `<div class="d-door">🎯 Your camera: ${esc(doorLine(m))}</div>` : ''}`;
  }

  // ================= map: the aisle from above, each machine drawn as a board on its shelf (spec daemon-look R11 to R13) =================
  const PINS = Array.from({ length: 12 }, (_, k) => `M${14 + k * 10.6} 88.5h4v4h-4z`).join('');
  const lensAt = (m) => [POS[m][0] - 75 + 134, POS[m][1] - 50 + 15];
  function drawMap(svg, { interactive }) {
    svg.innerHTML = '';
    const id = svg.id, defs = el('defs', {}, svg);
    const lin = (gid, a, b) => { const g = el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs); el('stop', { offset: 0, 'stop-color': a }, g); el('stop', { offset: 1, 'stop-color': b }, g); };
    lin(id + '-pcb', '#1f5a47', '#0d2d25'); lin(id + '-dead', '#202322', '#0c0d0d');
    for (let m = 1; m <= 7; m++) {
      const g = el('radialGradient', { id: `${id}-g${m}` }, defs);
      for (const [o, a] of [[0, 0.75], [0.4, 0.3], [1, 0]]) el('stop', { offset: o, 'stop-color': color(m), 'stop-opacity': a }, g);
    }
    const soft = el('filter', { id: id + '-soft', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs); el('feGaussianBlur', { stdDeviation: '6' }, soft);
    // the walls and the shelves; the seven machines fill the viewBox 0 0 400 580 (no door: spec daemon-look R25, R26)
    el('rect', { x: 4, y: 6, width: 392, height: 568, rx: 4, fill: 'none', stroke: '#2a3f43', 'stroke-width': 2 }, svg);
    for (const [sx, sy] of [[6, 557], [228, 557], [6, 407], [228, 407], [6, 257], [228, 257], [117, 122]]) {
      el('rect', { x: sx, y: sy, width: 166, height: 7, fill: '#2b3b3a' }, svg); el('rect', { x: sx, y: sy, width: 166, height: 1.4, fill: '#5b7571' }, svg);
    }
    const d = latest(); const blindEye = interactive && d ? d.blind : null;
    // every camera's sight lines, faint and dashed, under the boards
    const lines = el('g', {}, svg);
    for (const [w, ts] of Object.entries(S.sees)) for (const t of ts) {
      const [x1, y1] = POS[w], [x2, y2] = POS[t]; const mx = (x1 + x2) / 2 + (y1 === y2 ? 0 : (x1 < 200 ? 31 : -31)), my = (y1 + y2) / 2 + (y1 === y2 ? -36 : 0);
      el('path', { d: `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`, class: 'eye-line' + (+w === blindEye ? ' blinded' : ''), 'data-w': w }, lines);
    }
    const boards = el('g', {}, svg), beamLayer = el('g', {}, svg), beams = {};
    for (let m = 1; m <= 7; m++) {
      const [cx, cy] = POS[m]; const dead = !alive(m) && S.night > 0, mine = !dead && interactive && S.myMarks[m], sel = S.sel === m && interactive;
      const g = el('g', { class: 'm-box' + (dead ? ' dead' : '') + (sel ? ' sel' : '') + (mine ? ' mine' : ''), transform: `translate(${cx - 75} ${cy - 50})`, 'data-m': m }, boards);
      if (sel) el('rect', { x: -6, y: -6, width: 162, height: 112, rx: 10, class: 'sel-ring' }, g);
      el('rect', { x: 0, y: 0, width: 150, height: 100, rx: 6, class: 'shell', fill: `url(#${id}-${dead ? 'dead' : 'pcb'})` }, g);
      el('rect', { x: 2.5, y: 2.5, width: 145, height: 95, rx: 4.5, fill: 'none', stroke: 'rgba(255,255,255,.1)', 'stroke-width': 1 }, g);
      el('path', { d: 'M20 86V80L36 72M34 86V82H62L70 75M60 86V84H96L104 78M122 86V77L134 69M56 64H62', fill: 'none', stroke: dead ? 'rgba(150,150,150,.08)' : 'rgba(130,240,190,.22)', 'stroke-width': 1.2 }, g);
      // chips with legs, the header pins
      el('path', { d: 'M11 58h3M11 64h3M11 70h3M11 76h3M52 58h3M52 64h3M52 70h3M52 76h3M59 60h3M59 66h3M59 72h3M82 60h3M82 66h3M82 72h3', stroke: dead ? '#3b3d3d' : '#a9b6b2', 'stroke-width': 1.6 }, g);
      for (const [x, y, w, h] of [[14, 54, 38, 26], [62, 56, 20, 20], [92, 60, 26, 14]]) el('rect', { x, y, width: w, height: h, rx: 1.5, fill: dead ? '#151616' : '#0a0e0e', stroke: '#2c3a37', 'stroke-width': 0.8 }, g);
      el('rect', { x: 10, y: 86, width: 130, height: 9, rx: 1.5, fill: '#090b0b' }, g);
      el('path', { d: PINS, fill: dead ? '#4a4a42' : '#dcbb68' }, g);
      // the name on a dark label, in the mind's colour
      const nw = name(m).length * 10.5 + 10;
      el('rect', { x: 6, y: 27, width: nw, height: 25, rx: 3, fill: 'rgba(0,0,0,.6)' }, g);
      const t = el('text', { x: 11, y: 45, class: 'm-name', fill: dead ? '#a3b3ad' : ink(m) }, g); t.textContent = name(m);
      const gid = el('text', { x: 142, y: 80, 'text-anchor': 'end', class: 'm-id' }, g); gid.textContent = 'G' + m;
      if (dead) {   // the name struck on its label, and ERASED on its own line under it (spec daemon-look R32)
        el('line', { x1: 8, y1: 39, x2: nw + 4, y2: 39, stroke: '#ff8a98', 'stroke-width': 2.2 }, g);
        el('rect', { x: 9, y: 7, width: 106, height: 13, rx: 3, fill: '#151717', stroke: '#262929' }, g);
        el('path', { d: 'M44 0L54 26L47 40L66 62L60 78L72 100M54 26L76 34L84 30', fill: 'none', stroke: '#000', 'stroke-width': 3, 'stroke-linejoin': 'round' }, g);
        el('path', { d: 'M45.2 0L55.2 26L48.2 40L67.2 62L61.2 78L73.2 100M55.2 26L77.2 34L85.2 30', fill: 'none', stroke: 'rgba(210,210,200,.3)', 'stroke-width': 1 }, g);
        el('rect', { x: 6, y: 56, width: 58, height: 21, rx: 3, fill: 'rgba(0,0,0,.72)' }, g);
        const c = el('text', { x: 11, y: 72, class: 'gone-mark' }, g); c.textContent = 'ERASED';
      } else {
        if (m === blindEye) { const c = el('text', { x: 142, y: 45, 'text-anchor': 'end', class: 'blind-mark' }, g); c.textContent = 'BLINDED'; }
        else if (mine) { const c = el('text', { x: 142, y: 45, 'text-anchor': 'end', class: 'mine-mark' }, g); c.textContent = 'NOT IT'; }
        // the light bar and the glow it throws (one .lamp group, so the night screen can dim it)
        const lamp = el('g', { class: 'lamp' }, g);
        el('ellipse', { cx: 62, cy: 14, rx: 92, ry: 40, fill: `url(#${id}-g${m})`, class: 'glow' + (interactive ? ' breath' : ''), style: `animation-delay:-${(m * 0.65).toFixed(2)}s` }, lamp);
        el('rect', { x: 9, y: 7, width: 106, height: 13, rx: 3, fill: color(m), stroke: 'rgba(255,255,255,.55)', 'stroke-width': 0.8 }, lamp);
        el('rect', { x: 13, y: 10, width: 98, height: 3, rx: 1.5, fill: '#fff', opacity: 0.55 }, lamp);
      }
      // the camera lens, top right
      const blind = m === blindEye && !dead;
      el('circle', { cx: 134, cy: 15, r: 10, fill: dead ? '#141616' : '#1d2729', stroke: blind ? '#ff4d63' : dead ? '#2c2f2f' : '#93a5a7', 'stroke-width': 2 }, g);
      el('circle', { cx: 134, cy: 15, r: 6, fill: '#030507' }, g);
      el('circle', { cx: 134, cy: 15, r: 3.6, fill: dead ? '#0b0c0c' : blind ? '#7a1020' : '#16416a' }, g);
      if (!dead) { el('circle', { cx: 131.6, cy: 12.6, r: 1.7, fill: '#fff', opacity: 0.9 }, g); el('circle', { cx: 134, cy: 31, r: 2, fill: blind ? '#ff4d63' : '#6ff0c8' }, g); }
      // what this camera sees: two soft beams in its colour, shown when it is selected or pointed at
      if (!dead && interactive) {
        const bg = el('g', { class: 'beam' + (sel ? ' on' : '') }, beamLayer); beams[m] = bg;
        const [ax, ay] = lensAt(m);
        for (const tm of sees(m)) {
          const [tx, ty] = POS[tm], dx = tx - ax, dy = ty - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 46, ny = dx / L * 46;
          el('path', { d: `M${ax} ${ay} L${(tx + nx).toFixed(1)} ${(ty + ny).toFixed(1)} L${(tx - nx).toFixed(1)} ${(ty - ny).toFixed(1)} Z`, fill: color(m), opacity: 0.22, filter: `url(#${id}-soft)` }, bg);
          el('line', { x1: ax, y1: ay, x2: tx, y2: ty, stroke: color(m), 'stroke-width': 1.8, opacity: 0.9 }, bg);
          el('circle', { cx: tx, cy: ty, r: 3.5, fill: color(m) }, bg);
        }
      }
      if (interactive && !dead) {
        g.addEventListener('click', () => selectEye(m));
        const faint = (show) => { for (const p of svg.querySelectorAll(`.eye-line[data-w="${m}"]`)) p.style.display = show ? '' : 'none'; };
        g.addEventListener('pointerenter', () => { if (beams[m]) { beams[m].classList.add('on'); faint(false); } });
        g.addEventListener('pointerleave', () => { if (beams[m] && S.sel !== m) { beams[m].classList.remove('on'); faint(true); } });
      }
    }
    // the machine the player's own camera films tonight: a gold badge on its top-left corner (spec daemon-look R27)
    const wg = interactive && S.watch && alive(S.watch) ? boards.querySelector(`[data-m="${S.watch}"]`) : null;
    if (wg) {
      const bdg = el('g', { class: 'cam-badge' }, wg);
      const r = el('rect', { x: 2, y: -15, width: 128, height: 24, rx: 5, fill: '#e6c27a', stroke: '#fff0c4', 'stroke-width': 1 }, bdg);
      const tx = el('text', { x: 8, y: 3, class: 'cam-mark' }, bdg); tx.textContent = '🎯 YOUR CAMERA';
      const tw = tx.getComputedTextLength ? tx.getComputedTextLength() : 0; if (tw > 40) r.setAttribute('width', Math.ceil(tw + 13));
    }
    if (interactive && S.sel) for (const p of svg.querySelectorAll(`.eye-line[data-w="${S.sel}"]`)) p.style.display = 'none';   // the beam already shows this sight line: one line per pair, not two
  }

  // ================= the deck: pull a recording, replay old ones =================
  const key = (night, eye) => night + ':' + eye;
  function renderDeck() {
    if (S.sel === 0) return renderDoorDeck();
    $('#who-name').innerHTML = S.sel ? `📷 <span style="color:${ink(S.sel)}">${esc(name(S.sel))}</span>'s camera <span class="persona">sees ${sees(S.sel).map((x) => `<span style="color:${ink(x)}">${esc(name(x))}</span>`).join(' & ')}</span>` : 'Tap a machine on the map';
    const box = $('#tapes'); box.innerHTML = '';
    if (S.sel && alive(S.sel)) for (const d of [...S.deaths].reverse()) {
      const tp = S.tapes[key(d.night, S.sel)] || S.notes.find((n) => n.night === d.night && n.witness === S.sel);
      const b = document.createElement('button');
      const label = `when ${esc(name(d.victim))} was erased <small>night ${d.night} · ${d.hour} a.m.</small>`;
      if (tp) { b.className = 'tape play'; b.innerHTML = `▶ Watch again: ${label}`; b.onclick = () => playTape(S.tapes[key(d.night, S.sel)] || tp); }
      else if (d.blind === S.sel) { b.className = 'tape blinded'; b.innerHTML = `📺 Static: IT broke this video <small>night ${d.night}</small>`; b.disabled = true; }
      else { b.className = 'tape pull'; b.innerHTML = `📼 Watch: ${label}`; b.disabled = S.questionsLeft <= 0 || S.pending || S.phase !== 'morning'; b.onclick = () => pull(S.sel, d); }
      box.appendChild(b);
    }
    if (S.sel && alive(S.sel) && S.phase === 'morning') {
      const a = document.createElement('button'); a.className = 'tape aim' + (S.watch === S.sel ? ' on' : '');
      a.innerHTML = S.watch === S.sel ? `🎯 Your camera is on ${esc(name(S.sel))}<small>it will film this machine tonight</small>` : `🎯 Point YOUR camera here<small>free · films ${esc(name(S.sel))} tonight</small>`;
      a.disabled = S.watch === S.sel || S.pending; a.onclick = () => { clunk(); send({ type: 'watch', mind: S.sel }); };
      box.appendChild(a);
    }
    renderCandles();
  }
  function renderDoorDeck() {
    $('#who-name').innerHTML = `🎯 Your own camera <span class="persona">${S.watch ? `films <span style="color:${ink(S.watch)}">${esc(name(S.watch))}</span> tonight` : 'not pointed yet: tap a machine, then “Point YOUR camera here”'}</span>`;
    const box = $('#tapes'); box.innerHTML = '';
    for (const d of [...S.deaths].reverse()) {
      if (!d.door) continue;
      const b = document.createElement('button'); const label = `when ${esc(name(d.victim))} was erased <small>night ${d.night} · filmed ${esc(name(d.door.target))} · free</small>`;
      if (d.door.blinded) { b.className = 'tape blinded'; b.innerHTML = `📺 Static: IT broke your video <small>night ${d.night}</small>`; b.disabled = true; }
      else { b.className = 'tape play'; b.innerHTML = `▶ Watch: ${label}`; b.onclick = () => playTape({ witness: 0, night: d.night, hour: d.hour, saw: { [d.door.target]: d.door.saw }, me: 'awake', line: doorLine(d) }); }
      box.appendChild(b);
    }
    if (!box.children.length) box.innerHTML = '<span class="hint">No videos yet. Point it at a machine, then sleep.</span>';
    renderCandles();
  }
  function doorLine(d) {
    const v = d.door.saw, m = d.door.target;
    return d.door.blinded ? 'Static. IT broke your own camera.' : v === null ? `${name(m)}'s machine was already gone.` : !v.length ? `${name(m)}'s light was OFF at ${d.hour} a.m.: asleep, or out being IT.` : isFlicker(v) ? `${name(m)}'s light was BLINKING at ${d.hour} a.m.: a broken bulb, or IT's fake light.` : v.length > 1 ? `Two colours in ${name(m)}'s machine: IT was there in a costume.` : `${name(m)}'s light was ON at ${d.hour} a.m.: it was at home.`;
  }
  function renderCandles() {
    const c = $('#candles'); c.innerHTML = '';
    for (let i = 0; i < (S.rules.questionsPerMorning || 3); i++) { const d = document.createElement('div'); d.className = 'vid' + (i >= S.questionsLeft ? ' out' : ''); d.textContent = '📼'; c.appendChild(d); }
    $('#accuse-btn').disabled = S.pending || S.phase !== 'morning';
    $('#sleep-btn').disabled = S.pending || S.phase !== 'morning';
    $('#sleep-btn').classList.toggle('ready', S.questionsLeft <= 0);   // no videos left: Sleep becomes the bright, filled button
  }
  function pull(eye, d) {
    S.pending = true; MON.mode = 'pending'; MON.eye = eye; MON.night = d.night; MON.hour = d.hour; $('#sub').innerHTML = ''; clunk(); renderAll();
    send({ type: 'ask', witness: eye, night: d.night });
  }
  function answer(m) {
    S.pending = false;
    const tp = { ...m }; S.tapes[key(m.night, m.witness)] = tp;
    renderAll(); playTape(tp, true);
  }
  // which mind spoke: the server tags each answer with provider "kiro" or "claude-fallback", the static page's host with
  // "kiro-bank" (a line written ahead of time by Kiro: no badge); no tag, no badge
  const mindBadge = (p) => (p === 'kiro' ? ' <span class="mind-badge">Kiro</span>' : p === 'claude-fallback' ? ' <span class="mind-badge fallback">Claude fallback</span>' : '');
  function playTape(tp, first = false) {
    MON.mode = 'tape'; MON.tape = tp; MON.eye = tp.witness; MON.t0 = performance.now(); $('#sub').innerHTML = ''; clunk(); S.lastTape = tp; renderCoach();
    if (tp.blinded) whisper(2.2);
    setTimeout(() => { if (MON.tape !== tp) return; if (tp.line) $('#sub').innerHTML = `<b style="color:${color(tp.witness)}">${esc(name(tp.witness).toUpperCase())}</b>${esc(tp.line)}${mindBadge(tp.provider)}`; if (first) chime(); if (tp.voice) playVoice(tp.voice); }, 900);
  }

  // ================= suspects =================
  function maskedAt(m, d) {
    const r = S.notes.filter((n) => n.night === d.night && n.saw && Array.isArray(n.saw[d.victim]) && n.saw[d.victim].slice(1).includes(m));
    if (d.door && d.door.target === d.victim && Array.isArray(d.door.saw) && d.door.saw.slice(1).includes(m)) r.push({ witness: 0 });
    return r;
  }
  function statusAt(m, d) {
    if (d.lastWords === m) return { k: 'vision', t: `${name(d.victim)}'s last words: it was not ${name(m)}` };
    const reps = S.notes.filter((n) => n.night === d.night && n.saw && n.saw[m] !== undefined && n.witness !== m);
    if (d.door && !d.door.blinded && d.door.target === m) reps.push({ witness: 0, saw: { [m]: d.door.saw } });
    const lit = reps.filter((n) => isSteady(n.saw[m], m)), dark = reps.filter((n) => n.saw[m] && !n.saw[m].length), flick = reps.filter((n) => isFlicker(n.saw[m]));
    const self = S.notes.find((n) => n.night === d.night && n.witness === m && !n.blinded);
    const who = (a) => a.map((n) => name(n.witness)).join(', ');
    if (lit.length && dark.length) return { k: 'clash', t: `${who(lit)}'s video shows its light ON, ${who(dark)}'s shows it OFF. One video is FAKE` };
    if (dark.length && self && self.me === 'awake') return { k: 'clash', t: `says it was awake, but ${who(dark)}'s video shows its light OFF. It LIED` };
    if (lit.length) return { k: 'lit', t: `light ON in ${who(lit)}'s video: it was at home` };
    const mk = maskedAt(m, d);
    if (mk.length) return { k: 'mask', t: `its colour was IT's costume in ${name(d.victim)}'s machine (${who(mk)}'s video). IT never wears its own colour` };
    if (dark.length) return { k: 'dark', t: `light OFF in ${who(dark)}'s video: sleeping, or out being IT${self ? ` · says it was ${self.me}` : ''}` };
    if (flick.length) return { k: 'flicker', t: `light BLINKING in ${who(flick)}'s video: a broken bulb, or IT's fake light${self ? ` · says it was ${self.me}` : ''}` };
    if (self) return { k: 'claim', t: `says it was ${self.me} (no camera checked)` };
    return { k: 'unk' };
  }
  function renderBook() {
    const book = $('#book'); book.innerHTML = '';
    if (!S.deaths.length) return;
    const victims = S.deaths.map((d) => d.victim);
    const SHORT = { lit: '💡 ON', dark: '⚫ OFF', vision: '🗣 not them', clash: '⚡ FAKE', mask: '🎭 costume', flicker: '〰 blinks' };
    let html = '<table class="sb"><tr><th></th><th></th>' + S.deaths.map((d) => `<th>when <span style="color:${ink(d.victim)}">${esc(name(d.victim))}</span><small>was erased</small></th>`).join('') + '</tr>';
    const facts = [];
    for (const d of S.deaths) if (d.blind === 0) facts.push(`Night ${d.night}: IT put static on <b>your camera</b>, which was pointed at <b style="color:${ink(d.door.target)}">${esc(name(d.door.target))}</b>. Hiding IT? Or a trick?`);
    for (const d of S.deaths) if (d.blind) facts.push(`Night ${d.night}: IT put static on <b style="color:${ink(d.blind)}">${esc(name(d.blind))}</b>'s camera, which watches ${sees(d.blind).map((x) => `<b style="color:${ink(x)}">${esc(name(x))}</b>`).join(' and ')}. Hiding IT? Or a trick?`);
    for (let m = 1; m <= 7; m++) {
      if (victims.includes(m)) continue;
      const gone = !alive(m);
      const cells = S.deaths.map((d) => {
        const st = statusAt(m, d);
        if (st.k === 'unk') return '<td><span class="nil">·</span></td>';
        facts.push(`<b style="color:${ink(m)}">${esc(name(m))}</b> at ${esc(name(d.victim))}'s death: ${esc(st.t)}.`);
        return `<td><span class="mk ${st.k}" title="${esc(st.t)}">${st.k === 'claim' ? '💬 ' + (st.t.includes('awake') ? 'awake?' : 'asleep?') : SHORT[st.k]}</span></td>`;
      }).join('');
      const mine = !gone && S.myMarks[m];
      const toggle = gone ? '<span class="s-verdict cleared">ERASED</span>' : `<button class="mark-btn${mine ? ' on' : ''}" data-m="${m}" title="${mine ? 'Tap again to make it a suspect again' : 'Tap if you are sure this one is not IT'}">${mine ? '☑ not IT' : '☐ not IT'}</button>`;
      html += `<tr class="${gone || mine ? 'is-cleared' : ''}${mine ? ' mine' : ''}"><td class="s-name" style="color:${ink(m)}"><i class="cdot" style="--mc:${color(m)}"></i>${esc(name(m))}</td><td>${toggle}</td>${cells}</tr>`;
    }
    book.onclick = (e) => { const b = e.target.closest('.mark-btn'); if (!b) return; const m = +b.dataset.m; S.myMarks[m] = !S.myMarks[m]; saveMarks(); S.mapKey = null; renderAll(); };
    book.innerHTML = html + '</table>' + (facts.length ? `<ul class="facts">${facts.map((f) => `<li>${f}</li>`).join('')}</ul>` : '<p class="nb-tip">Watch videos. What the cameras saw shows up here.</p>');
  }

  // what the lights mean (spec daemon-look R43): the BLINKING row from the first night IT can make a light blink, as
  // the help box counts its tricks; the panel shrinks before the map and is hidden whole when it would be cut
  const legend = $('#legend');
  function fitLegend() { legend.classList.remove('nofit'); legend.classList.toggle('nofit', legend.scrollHeight > legend.clientHeight + 1); }
  function renderLegend() {
    const U = S.unlock || { blind: 2, badBulbs: 3, puppet: 3 }, hide = !(S.night >= Math.min(U.badBulbs, U.puppet));
    if ($('#legend-blink').hidden !== hide) { $('#legend-blink').hidden = hide; fitLegend(); }
  }
  if (window.ResizeObserver) new ResizeObserver(fitLegend).observe(legend.parentElement); else window.addEventListener('resize', fitLegend);
  // the footer is cut to one line on a wide screen; its full text (whatever the build wrote) stays in its tooltip (R44)
  const foot = document.querySelector('footer.minds-foot'); if (foot) foot.title = foot.textContent;

  function renderAll() {
    renderLegend();
    $('#night-label').textContent = S.night ? 'NIGHT ' + S.night : '';
    $('#alive-label').innerHTML = S.night ? `${S.alive.length} LEFT<span class="long"> · IT WINS AT ${S.rules.loseAtAlive || 2}</span>` : '';
    if (S.phase === 'morning' || S.phase === 'dusk') {
      const k = JSON.stringify([S.alive, S.sel, S.night, S.notes.length, S.watch, S.myMarks]); if (k !== S.mapKey) { S.mapKey = k; drawMap($('#map'), { interactive: true }); }
      renderDeck(); renderBook(); renderWall();
    }
    renderCoach();
  }

  // ================= the helper: always says the next step, in plain words =================
  const suspects = () => S.alive.filter((m) => !S.myMarks[m]);
  function tapeTip(tp) {
    const n = name(tp.witness);
    if (tp.blinded) return `📺 Static! IT broke ${n}'s video. Why would IT hide what this camera saw? Look at who it watches.`;
    if (tp.saw === null) return `😴 ${n} says it was asleep, so its camera saw nothing. Try another camera.`;
    const vals = Object.values(tp.saw || {});
    if (vals.some((v) => Array.isArray(v) && v.length > 1)) return '🎭 Two colours in one machine: IT was there, wearing a costume colour. IT never wears its own colour.';
    if (vals.some((v) => isFlicker(v))) return '〰 A BLINKING light could be a broken bulb, or IT\'s fake light. It does not prove anything.';
    return '👀 Look at each light. 💡 ON = it was at home. ⚫ OFF = sleeping, or out being IT. If you are sure someone is not IT, tap ✓.';
  }
  function renderCoach() {
    const c = $('#coach'); if (!c) return;
    let t = '';
    if (S.phase === 'morning') {
      const sus = suspects(), d = latest();
      const pullable = S.sel && S.sel !== 0 && alive(S.sel) && S.deaths.some((x) => !S.tapes[key(x.night, S.sel)] && !S.notes.find((n) => n.night === x.night && n.witness === S.sel) && x.blind !== S.sel);
      if (S.pending) t = '⏳ Wait a moment…';
      else if (sus.length === 1) t = `👉 Only <b style="color:${ink(sus[0])}">${esc(name(sus[0]))}</b> is left on your suspect list. Press <b>I know who IT is!</b>`;
      else if (S.lastTape && MON.mode === 'tape') t = tapeTip(S.lastTape);
      else if (S.questionsLeft <= 0) t = '👉 No videos left today. Tap a suspect\'s machine and press 🎯 to film it tonight, then press 🌙 <b>Sleep</b>. Sure who IT is? Press <b>I know who IT is!</b>';
      else if (S.sel == null) t = S.night === 1 && S.questionsLeft === (S.rules.questionsPerMorning || 3) ? `👉 Step 1: tap a machine on the map. You will see through its camera.` : `👉 Tap a machine whose camera watches someone on your suspect list. ${S.questionsLeft} video${S.questionsLeft === 1 ? '' : 's'} left.`;
      else if (S.sel === 0) t = '👉 This is your own camera. Tap a machine, then press 🎯 to point your camera at it for tonight.';
      else if (pullable) t = `👉 Press 📼 <b>Watch</b> to see what ${esc(name(S.sel))}'s camera saw when ${esc(name(d.victim))} was erased.`;
      else t = `👉 Nothing new on ${esc(name(S.sel))}'s camera. Tap another machine. ${S.questionsLeft} video${S.questionsLeft === 1 ? '' : 's'} left.`;
    }
    if (c.innerHTML !== t) c.innerHTML = t;
  }

  // ================= new tricks and how to play =================
  const TRICKS = {
    blind: '📺 <b>Static.</b> Each night IT can fill one camera with static, so its video shows only snow. Ask yourself: why that camera? Who was it watching?',
    badBulbs: '〰 <b>Broken bulbs.</b> Each night one innocent mind has a broken bulb, so its light BLINKS. Blinking does not prove anything.',
    puppet: '🎭 <b>Fake light.</b> Once in the game, IT can leave a BLINKING light at home while it sneaks out. So blinking could be IT, or a broken bulb. Only a light that is ON clears someone.',
  };
  function showTrick(list) {
    $('#trick-text').innerHTML = list.map((k) => `<p>${TRICKS[k] || ''}</p>`).join('');
    $('#trick').hidden = false;
  }
  $('#trick-ok').onclick = () => { $('#trick').hidden = true; };
  $('#help-btn').onclick = () => {
    const U = S.unlock || { blind: 2, badBulbs: 3, puppet: 3 }; const tr = ['blind', 'badBulbs', 'puppet'].filter((k) => S.night >= U[k]);
    $('#help-text').innerHTML = `<h3>How to play</h3><ol class="help-list">
      <li>💡 <b>Light ON</b> when someone was erased = that mind was at home. <b>Not IT.</b></li>
      <li>🌙 <b>Light OFF</b> = asleep… or IT, out of its machine.</li>
      <li>📼 Watch <b>3 videos</b> each morning. Tick the minds that are <b>not IT</b>.</li>
      <li>🤥 <b>IT lies</b>, and learns a new trick each night. When you are sure, press <b>I know who IT is!</b></li></ol>
      <p class="help-quiet">Only two minds left = IT wins.</p>
      ${tr.length ? `<h3>IT's tricks so far</h3>${tr.map((k) => `<p>${TRICKS[k]}</p>`).join('')}` : '<p class="nb-tip">IT will learn new tricks. Each one is explained when it happens.</p>'}`;
    $('#help').hidden = false;
  };
  $('#help-ok').onclick = () => { $('#help').hidden = true; };

  // ================= accuse / sleep =================
  $('#accuse-btn').onclick = () => {
    clog(`ui: Name IT opened (phase ${S.phase}, pending ${S.pending}, alive ${S.alive.join(',')})`);
    const list = $('#confirm-list'); list.innerHTML = '';
    for (const m of [...S.alive].sort((a, b) => (S.myMarks[a] ? 1 : 0) - (S.myMarks[b] ? 1 : 0))) { const b = document.createElement('button'); b.className = 'chip' + (S.myMarks[m] ? ' marked' : ''); b.style.color = color(m); b.textContent = name(m) + (S.myMarks[m] ? ' (you said not IT)' : ''); b.onclick = () => { clog('ui: named ' + m); $('#confirm').hidden = true; S.pending = true; renderAll(); heartbeat(); send({ type: 'accuse', mind: m }); }; list.appendChild(b); }
    $('#confirm').hidden = false;
  };
  $('#confirm-cancel').onclick = () => ($('#confirm').hidden = true);
  function accused(m) {
    S.pending = false;
    if (!m.correct) {
      S.erased.push({ mind: m.mind, night: S.night });
      $('#flash').classList.remove('go'); void $('#flash').offsetWidth; $('#flash').classList.add('go'); sting();
      $('#sub').innerHTML = `${esc(name(m.mind))} was not IT. IT laughed, and erased ${esc(name(m.mind))}. Keep looking.`;
      if (S.sel === m.mind) { S.sel = null; MON.mode = 'standby'; MON.eye = null; }
    }
    renderAll();
  }
  $('#sleep-btn').onclick = () => { S.pending = true; renderAll(); send({ type: 'sleep' }); };

  // ================= end =================
  // the board IT wore, large: lit in its own colour and its last costume colour if IT got away, dark and full of static if
  // the detective found it (spec daemon-look R23). Redrawn at 30 frames a second at most, only while the end screen is shown.
  function endBoard(m) {
    const c = $('#end-board'), x = c.getContext('2d'), scr = $('#end'), W = c.width, H = c.height, won = m.result === 'won', FRAME = 1000 / 30;
    const plan = m.nights && m.nights.length ? m.nights[m.nights.length - 1].plan : null, mask = plan && plan.mask !== m.killer ? plan.mask : null;
    const bw = 300, bh = 196, bx = (W - bw) / 2, by = 30, col = color(m.killer);
    let prev = -1e9;
    const draw = (t) => {
      x.clearRect(0, 0, W, H);
      shelf(x, bx - 40, by + bh, bw + 80, 1.3);
      if (!won) pool(x, col, W / 2, by + bh + 24, bw * 0.8, 0.3);
      boardArt(x, bx, by, bw, bh, { color: col, color2: mask ? color(mask) : null, state: won ? 'gone' : mask ? 'two' : 'on', t, phase: m.killer,
        label: name(m.killer).toUpperCase(), labelColor: ink(m.killer), sub: won ? 'IT IS STATIC NOW' : 'IT IS STILL HERE', subColor: won ? '#c9d4cf' : '#ff9aa6', px: 36, spx: 26, maxW: W - 20 });
      if (won) {   // what is left of IT: snow on a dead board
        x.save(); rr(x, bx, by, bw, bh, 10); x.clip(); x.globalAlpha = 0.3; x.globalCompositeOperation = 'screen';
        x.drawImage(NOISE[RM.matches ? 0 : (Math.random() * NOISE.length) | 0], bx, by, bw, bh); x.restore();
      }
    };
    const loop = (now) => { if (!scr.classList.contains('on')) return; requestAnimationFrame(loop); if (now - prev < FRAME - 1) return; prev = now; draw(now); };
    requestAnimationFrame(loop);
  }
  function end(m) {
    S.phase = 'over'; clearInterval(nightTimer); clearInterval(termTimer);
    setTimeout(() => {
      show('#end'); endBoard(m);
      const t = $('#end-title'); t.className = m.result; t.textContent = m.result === 'won' ? 'YOU FOUND IT!' : 'IT GOT AWAY';
      $('#end-sub').innerHTML = m.result === 'won'
        ? `IT was hiding inside <b style="color:${ink(m.killer)}">${esc(name(m.killer))}</b>. You said its name and it melted into static.`
        : `IT was <b style="color:${ink(m.killer)}">${esc(name(m.killer))}</b> all along. Only two lights are left. Try again?`;
      $('#end-it').textContent = m.itWords || '';
      if (m.result === 'won') chime(); else sting();
      setTimeout(() => playVoice(m.itVoice, { it: true }), 900);
      const rv = $('#reveal'); rv.innerHTML = '';
      const erasedBy = (n) => S.erased.filter((e) => e.night < n).map((e) => e.mind);
      for (const nt of m.nights) {
        const p = nt.plan; const box = document.createElement('div'); box.className = 'rv-night';
        box.innerHTML = `<div class="rv-plan"><b>Night ${nt.night}.</b> IT (${esc(name(m.killer))}) sneaked out at ${p.hour} a.m. in a <span style="color:${ink(p.mask)}">${esc(name(p.mask))}</span>-coloured costume and erased <span style="color:${ink(p.victim)}">${esc(name(p.victim))}</span>.${p.blind === 0 ? ' It put static on your camera.' : p.blind ? ` It put static on <span style="color:${ink(p.blind)}">${esc(name(p.blind))}</span>'s camera.` : ''}${p.puppet ? ' It left a <b>fake blinking light</b> at home.' : ''}${nt.bulbs && nt.bulbs.length ? ` Broken bulb: ${nt.bulbs.map((b) => `<span style="color:${ink(b)}">${esc(name(b))}</span>`).join(', ')}.` : ''} ${p.why && !/^fallback/.test(p.why) ? `<span class="why">What IT was thinking: “${esc(p.why)}”</span>` : ''}</div>`;
        const grids = document.createElement('div'); grids.className = 'rv-grids';
        const deadBefore = m.nights.filter((x) => x.night < nt.night).map((x) => x.plan.victim).concat(erasedBy(nt.night));
        let truth = '<tr><th></th>' + S.hours.map((h) => `<th class="${h === p.hour ? 'killhour' : ''}">${h}</th>`).join('') + '</tr>';
        for (let x = 1; x <= 7; x++) {
          if (deadBefore.includes(x)) continue;
          truth += `<tr><td class="name" style="color:${ink(x)}">${esc(name(x))}${x === m.killer ? ' ◆' : ''}</td>`;
          for (const h of S.hours) {
            let cls = 'c' + (h === p.hour ? ' killcol' : ''), inner = '';
            const ring = `<i class="dot ring" style="--dc:${color(x)}"></i>`;
            if (x === m.killer) { if (h === p.hour) { if (p.puppet) inner = ring; else cls += ' dark'; } else inner = `<i class="dot" style="--dc:${color(x)}"></i>`; }
            else if (x === p.victim && h > p.hour) cls += ' gone';
            else if (x === p.victim && h === p.hour) inner = `<i class="dot" style="--dc:${color(x)}"></i><i class="dot" style="--dc:${color(p.mask)}"></i>`;
            else if ((nt.naps[x] || []).includes(h)) cls += ' dark';
            else if ((nt.bulbs || []).includes(x)) inner = ring;
            else inner = `<i class="dot" style="--dc:${color(x)}"></i>`;
            truth += `<td class="${cls}">${inner}</td>`;
          }
          truth += '</tr>';
        }
        grids.innerHTML = `<p>What really happened, hour by hour (● light on · ◯ blinking · empty = off · red column = the erasing)</p><table class="nb">${truth}</table>`;
        box.appendChild(grids); rv.appendChild(box);
      }
      const lies = document.createElement('p'); lies.className = 'nb-tip'; lies.textContent = `IT showed you ${m.lies} fake video${m.lies === 1 ? '' : 's'}.`; rv.appendChild(lies);
    }, m.result === 'won' ? 600 : 1400);
  }
  $('#again').onclick = () => { Object.assign(S, { notes: [], deaths: [], erased: [], tapes: {}, myMarks: {}, mapKey: null, night: 0, sel: null, watch: null, gid: null, alive: [1, 2, 3, 4, 5, 6, 7], phase: 'starting' }); MON.mode = 'standby'; MON.eye = null; send({ type: 'start' }); };

  requestAnimationFrame(frame);
})();
