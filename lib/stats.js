// Live figures about this computer.
const os = require('os'), fs = require('fs'), { execFile } = require('child_process');
const snap = () => os.cpus().reduce((a, c) => { const t = Object.values(c.times).reduce((x, y) => x + y); return [a[0] + c.times.idle, a[1] + t]; }, [0, 0]);
let last = snap();
function quick() { const n = snap(), t = n[1] - last[1], cpu = t > 0 ? Math.round(100 * (1 - (n[0] - last[0]) / t)) : 0; last = n; return { cpu, mem: Math.round(100 * (1 - os.freemem() / os.totalmem())) }; }
const run = (c, a) => new Promise(ok => execFile(c, a, { windowsHide: true, timeout: 5000 }, (e, o) => ok(e ? '' : o.trim())));
async function full() {
  last = snap(); await new Promise(r => setTimeout(r, 400)); const q = quick(), up = os.uptime() / 3600; let disk = null; try { const s = await fs.promises.statfs(process.platform === 'win32' ? (process.env.SystemDrive || 'C:') + '\\' : '/'); disk = { free: Math.round(s.bavail * s.bsize / 1e9), total: Math.round(s.blocks * s.bsize / 1e9) }; } catch {}
  const g = (await run('nvidia-smi', ['--query-gpu=utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits'])).split('\n')[0].split(',').map(Number);
  return { ...q, memGB: Math.round((os.totalmem() - os.freemem()) / 1e9), totalGB: Math.round(os.totalmem() / 1e9), up, disk, gpu: g.length === 2 && g.every(Number.isFinite) ? { use: g[0], temp: g[1] } : null };
}
const words = s => `Processor at ${s.cpu} percent. Memory at ${s.mem} percent, ${s.memGB} of ${s.totalGB} gigabytes.${s.gpu ? ` Graphics card at ${s.gpu.use} percent and ${s.gpu.temp} degrees Celsius.` : ''}${s.disk ? ` ${s.disk.free} gigabytes free on the main drive.` : ''} Running for ${s.up < 1 ? 'under an hour' : s.up < 48 ? Math.round(s.up) + (Math.round(s.up) === 1 ? ' hour' : ' hours') : Math.round(s.up / 24) + ' days'}.`;
module.exports = { quick, full, words };
