const pic = document.getElementById('pic'), mark = document.getElementById('mark'); let k = 1, x = 0, y = 0, box = null;
const W = () => innerWidth, H = () => innerHeight - 38, fit = () => Math.min(W() / pic.naturalWidth, H() / pic.naturalHeight);
function draw() {
  const w = pic.naturalWidth * k, h = pic.naturalHeight * k; x = w <= W() ? (W() - w) / 2 : Math.min(0, Math.max(W() - w, x)); y = h <= H() ? (H() - h) / 2 : Math.min(0, Math.max(H() - h, y)); pic.style.transform = `translate(${x}px,${y}px) scale(${k})`;
  mark.style.display = box ? 'block' : 'none'; if (box) Object.assign(mark.style, { left: x + box.x * w - 6 + 'px', top: y + box.y * h - 6 + 'px', width: box.w * w + 12 + 'px', height: box.h * h + 12 + 'px' });
}
function zoom(f, cx = W() / 2, cy = H() / 2) { const n = Math.max(fit(), Math.min(fit() * 20, k * f)); x = cx - (cx - x) * n / k; y = cy - (cy - y) * n / k; k = n; draw(); }
function whole() { k = fit(); x = y = 0; box = null; draw(); }
scan.on(c => {
  if (c.src) { pic.onload = whole; pic.src = c.src; return; } const s = c.by || 1;
  if (c.op === 'in') zoom(1.5 ** s); else if (c.op === 'out') zoom(1 / 1.5 ** s); else if (c.op === 'whole') whole();
  else if (c.op === 'left') { x += W() * .4 * s; draw(); } else if (c.op === 'right') { x -= W() * .4 * s; draw(); } else if (c.op === 'up') { y += H() * .4 * s; draw(); } else if (c.op === 'down') { y -= H() * .4 * s; draw(); }
  else if (c.op === 'box') { box = c.box; const w = pic.naturalWidth, h = pic.naturalHeight; k = Math.max(fit(), Math.min(fit() * 20, W() * .35 / (box.w * w), H() * .2 / (box.h * h))); x = W() / 2 - (box.x + box.w / 2) * w * k; y = H() / 2 - (box.y + box.h / 2) * h * k; draw(); }
});
addEventListener('resize', whole); addEventListener('wheel', e => zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY));
addEventListener('pointermove', e => { if (e.buttons === 1) { x += e.movementX; y += e.movementY; draw(); } }); addEventListener('dragstart', e => e.preventDefault());
