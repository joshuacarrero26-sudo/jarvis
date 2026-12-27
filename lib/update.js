// Fetches Jarvis's own new versions from his GitHub release page. A download must match GitHub's published checksum before it can run.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const newer = (a, b) => { const p = v => v.replace(/^v/, '').split('.').map(Number), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function check(repo, version, get = fetch) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return null; const r = await get(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) }); if (r.status === 404) return null; if (!r.ok) throw new Error('the update page did not answer');
  const j = await r.json(), a = (j.assets || []).find(x => /^Jarvis-[\d.]+-Setup\.exe$/.test(x.name)), sum = a?.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1];
  return a && sum && /^v?\d+\.\d+\.\d+$/.test(j.tag_name) && newer(j.tag_name, version) && a.browser_download_url.startsWith(`https://github.com/${repo}/releases/download/`) ? { version: j.tag_name.replace(/^v/, ''), url: a.browser_download_url, sum, notes: String(j.body || '').replace(/[#*_`]/g, '').slice(0, 300) } : null;
}
async function download(u, dir, tell, get = fetch) {
  fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, 'Jarvis-update-Setup.exe'), h = crypto.createHash('sha256'), r = await get(u.url); if (!r.ok) throw new Error('the update did not download');
  const total = +r.headers.get('content-length'), f = await fs.promises.open(file, 'w'); let got = 0, last = -1;
  try { for await (const c of r.body) { h.update(c); await f.write(c); got += c.length; const p = total ? Math.floor(got / total * 100) : 0; if (p !== last) tell(`Downloading my update: ${last = p}%`); } } finally { await f.close(); }
  if (h.digest('hex') !== u.sum) { fs.rmSync(file, { force: true }); throw new Error('the update was damaged, so I threw it away'); } return file;
}
module.exports = { check, download, newer };
