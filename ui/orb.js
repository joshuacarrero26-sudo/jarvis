// The bubble, a holographic sphere of light: breathes while idle, draws in when you talk, swells out when Jarvis talks.
const Orb = (() => {
  const c = document.getElementById('orb'), x = c.getContext('2d'), stage = document.getElementById('stage'), svg = document.getElementById('lines');
  // Blue at rest and when he talks; gold while he is listening to you.
  const PAINT = { blue: null, red: [255, 70, 60], green: [60, 230, 120], purple: [170, 90, 255], pink: [255, 110, 190], orange: [255, 140, 40], yellow: [255, 205, 50], gold: [255, 190, 60], white: [225, 235, 245], teal: [40, 220, 210], cyan: [60, 225, 255] };
  let warm = 0, restC = null, earC = PAINT.yellow; const to = (c, r, g, b) => { if (!c) return [r, g, b]; const w = r / 255, k = Math.max(r, g, b) / 255; return c.map(v => (v + (255 - v) * w * w) * k); };
  const tint = v => typeof v !== 'string' || (warm < .01 && !restC) ? v : v.replace(/rgba\((\d+),\s*(\d+),\s*(\d+)/, (_, r, g, b) => { const p = to(restC, +r, +g, +b), q = to(earC, +r, +g, +b); return `rgba(${p.map((n, i) => Math.round(n + (q[i] - n) * warm)).join()}`; });
  for (const k of ['fillStyle', 'strokeStyle']) { const p = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, k); Object.defineProperty(x, k, { set(v) { p.set.call(x, tint(v)); }, get() { return p.get.call(x); } }); }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let state = 'idle', mic = 0, lvl = 0, scale = 1, W = 0, H = 0, talk = 0, voice = null;
  const radius = () => Math.min(W, H) * (document.body.classList.contains('orb') ? .2 : .23);
  function size() { const d = devicePixelRatio; W = stage.clientWidth; H = stage.clientHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); lines(); }
  function lines() {
    svg.replaceChildren(); const s = stage.getBoundingClientRect(), cx = W / 2, cy = H / 2, R = radius() * 1.25;
    for (const el of stage.querySelectorAll('.card:not(:empty)')) {
      const b = el.getBoundingClientRect(); if (!b.width) continue;
      const left = b.left + b.width / 2 - s.left < cx, top = b.top - s.top < cy, ex = left ? b.left - s.left + 8 : b.right - s.left - 8, ey = top ? b.bottom - s.top + 5 : b.top - s.top - 5;
      if (el.classList.contains('mid') && !document.body.classList.contains('orb')) { const y = b.bottom - s.top + 5, sx = cx + (left ? -1 : 1) * Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)), q = document.createElementNS('http://www.w3.org/2000/svg', 'path'), o = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); q.setAttribute('d', `M${sx} ${y}L${ex} ${y}`); q.setAttribute('pathLength', 1); o.setAttribute('cx', sx); o.setAttribute('cy', y); o.setAttribute('r', 2.5); svg.append(q, o); continue; }
      const a = Math.atan2(top ? -1 : 1, left ? -1 : 1), sx = cx + Math.cos(a) * R, sy = cy + Math.sin(a) * R, kx = sx + (sy - ey) * (left ? -1 : 1) * (top ? 1 : -1) * .6;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', `M${sx} ${sy}L${left ? Math.max(kx, ex) : Math.min(kx, ex)} ${ey}L${ex} ${ey}`); p.setAttribute('pathLength', 1);
      const o = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); o.setAttribute('cx', sx); o.setAttribute('cy', sy); o.setAttribute('r', 2.5); svg.append(p, o);
    }
  }
  // Hundreds of broken arcs of light on nested shells, each shell turning its own way, wrapped round a dense core.
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const SHELLS = [[.42, 34, 1.5], [.62, 40, -.9], [.82, 52, .6], [1, 60, -.35]].map(([r, n, v]) => ({ v, arcs: Array.from({ length: n }, () => { const t = Math.acos(2 * rnd() - 1), p = rnd() * 6.283, u = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)], h = Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let e = [u[1] * h[2] - u[2] * h[1], u[2] * h[0] - u[0] * h[2], u[0] * h[1] - u[1] * h[0]]; const l = Math.hypot(...e); e = e.map(q => q / l); const f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]], s = rnd() * 6.283, len = .25 + rnd() ** 2 * 2.1, rr = r * (.94 + rnd() * .12), tilt = rnd() < .35 ? (rnd() - .5) * 1.1 : 0, c = Math.cos(tilt), d = Math.sin(tilt), k = Math.ceil(len * 9) + 2; return { w: rnd() < .14 ? 2.2 : .8, node: rnd() < .4, ph: rnd() * 6.28, pts: Array.from({ length: k }, (_, i) => { const a = s + len * i / (k - 1); return [0, 1, 2].map(j => rr * (c * (Math.cos(a) * e[j] + Math.sin(a) * f[j]) + d * u[j])); }) }; }) }));
  const RAYS = Array.from({ length: 44 }, () => { const t = Math.acos(2 * rnd() - 1), p = rnd() * 6.283; return [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p), rnd() * 6.28, .7 + rnd() * .55]; });
  const DUST = Array.from({ length: 46 }, () => [rnd() * 6.28, 1.05 + rnd() * .5, .08 + rnd() * .25, rnd()]);
  let spin = 0, before = 0, on = true;
  function draw(ms) {
    if (!on) return; requestAnimationFrame(draw); const t = ms / 1000, dt = Math.min(.05, t - before); before = t; x.clearRect(0, 0, W, H); if (!W || !H) return;
    talk = state !== 'speaking' ? 0 : voice ? voice() : .35 + .35 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1));
    lvl += ((state === 'speaking' ? talk : mic) - lvl) * .2;
    warm += ((state === 'listening' ? 1 : 0) - warm) * .12;
    const want = state === 'speaking' ? 1.04 + lvl * .3 : state === 'thinking' ? .88 : state === 'listening' ? 1 - Math.min(.32, lvl * .5) : .94;
    scale += (want - scale) * .14; if (!calm) spin += dt * (state === 'thinking' ? 1.9 : state === 'speaking' ? .55 : .28);
    const R = radius() * scale * (calm ? 1 : 1 + Math.sin(t * 1.4) * .015), cx = W / 2, cy = H / 2, k = calm ? 0 : t;
    x.save(); x.translate(cx, cy); x.globalCompositeOperation = 'lighter';
    let g = x.createRadialGradient(0, 0, 0, 0, 0, R * 1.8); g.addColorStop(0, tint(`rgba(70,185,255,${.34 + lvl * .25})`)); g.addColorStop(.5, tint('rgba(20,110,230,.16)')); g.addColorStop(1, tint('rgba(0,60,180,0)')); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * 1.8, 0, 7); x.fill();
    const core = R * (.3 + lvl * .2); g = x.createRadialGradient(0, 0, 0, 0, 0, core * 1.9); g.addColorStop(0, tint('rgba(240,253,255,.95)')); g.addColorStop(.25, tint('rgba(130,220,255,.7)')); g.addColorStop(1, tint('rgba(20,120,255,0)')); x.fillStyle = g; x.beginPath(); x.arc(0, 0, core * 1.9, 0, 7); x.fill();
    const ct = Math.cos(.35), st = Math.sin(.35), turn = (v, cs, sn, q) => { const u = v[0] * cs + v[2] * sn, z = v[2] * cs - v[0] * sn; return [u * q, (v[1] * ct - z * st) * q, v[1] * st + z * ct]; };
    { const cs = Math.cos(spin * .8), sn = Math.sin(spin * .8); for (const y of RAYS) { const pulse = (k * .5 + y[3]) % 1, e = turn(y, cs, sn, R * y[4] * (1 + lvl * .25)); x.strokeStyle = `rgba(90,190,255,${.1 + lvl * .25})`; x.lineWidth = .7; x.beginPath(); x.moveTo(e[0] * .2, e[1] * .2); x.lineTo(e[0], e[1]); x.stroke(); x.fillStyle = `rgba(210,245,255,${.75 * (1 - pulse)})`; x.fillRect(e[0] * (.2 + .8 * pulse) - 1, e[1] * (.2 + .8 * pulse) - 1, 2, 2); } }
    SHELLS.forEach(({ v, arcs }, n) => { const cs = Math.cos(spin * v * 1.6), sn = Math.sin(spin * v * 1.6), swell = 1 + lvl * (.08 + n * .06); for (const a of arcs) { const q = R * swell * (1 + lvl * .1 * Math.sin(k * 8 + a.ph)); let z = 0, last; x.beginPath(); a.pts.forEach((p, i) => { last = turn(p, cs, sn, q); z += last[2]; i ? x.lineTo(last[0], last[1]) : x.moveTo(last[0], last[1]); }); const d = Math.max(0, Math.min(1, z / a.pts.length / 2 + .5)), al = (.12 + d * .62) * (.7 + .3 * Math.sin(k * 1.7 + a.ph)); x.strokeStyle = `rgba(${70 + d * 110 | 0},${170 + d * 65 | 0},255,${al})`; x.lineWidth = a.w * Math.max(.8, R / 150); x.stroke(); if (a.node) { x.fillStyle = `rgba(225,248,255,${.2 + d * .8})`; x.beginPath(); x.arc(last[0], last[1], 1 + d * 1.3, 0, 7); x.fill(); } } });
    // tilted orbit rings, broken into arcs, each with a bright runner
    [[1.16, .3, .5, .55], [1.24, -.55, -.35, .4], [1.1, 1.25, .8, .45]].forEach(([m, tilt, v, al], i) => { x.save(); x.rotate(tilt); x.scale(1, .3 + .06 * Math.sin(k * .5 + i)); const o = spin * v * 2.4 + i * 2, r = R * m; x.lineWidth = 1.5; x.strokeStyle = `rgba(100,205,255,${al})`; for (let n = 0; n < 3; n++) { x.beginPath(); x.arc(0, 0, r, o + n * 2.094, o + n * 2.094 + 1.55); x.stroke(); } x.restore();
      const ea = o + 1.55, ex = Math.cos(ea) * r, ey = Math.sin(ea) * r * (.3 + .06 * Math.sin(k * .5 + i)), rx = ex * Math.cos(tilt) - ey * Math.sin(tilt), ry = ex * Math.sin(tilt) + ey * Math.cos(tilt); x.fillStyle = 'rgba(225,250,255,.95)'; x.beginPath(); x.arc(rx, ry, 2.2, 0, 7); x.fill(); });
    // instrument dial: fine ticks that rise with the sound
    x.strokeStyle = 'rgba(120,215,255,.55)'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i < 96; i++) { const a = i / 96 * 6.2832 - spin * .3, l = R * (.025 + (i % 8 ? 0 : .03) + lvl * .13 * Math.abs(Math.sin(i * .7 + k * 6))); x.moveTo(Math.cos(a) * R * 1.32, Math.sin(a) * R * 1.32); x.lineTo(Math.cos(a) * (R * 1.32 + l), Math.sin(a) * (R * 1.32 + l)); } x.stroke();
    for (const [a, r, v, f] of DUST) { const q = a + k * v, d = R * (r + lvl * .25); x.fillStyle = `rgba(150,225,255,${.2 + .5 * Math.abs(Math.sin(k * .8 + f * 6))})`; x.fillRect(Math.cos(q) * d, Math.sin(q) * d, 1.6, 1.6); }
    x.restore();
  }
  new ResizeObserver(size).observe(stage); requestAnimationFrame(draw);
  return { colors: (a, b) => { restC = PAINT[a] || null; earC = PAINT[b] || null; }, css: n => PAINT[n] ? `rgb(${PAINT[n].join()})` : '#38b6ff', show: v => { if (v && !on) { on = true; requestAnimationFrame(draw); } on = v; }, running: () => on, set: s => { state = s; }, voice: f => { voice = f; }, mic: v => { mic = v; }, lines };
})();
