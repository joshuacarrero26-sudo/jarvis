// Fetches Jarvis's own new code from his public GitHub page. The download must match its published checksum before it is used.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const newer = (a, b) => { const p = v => v.replace(/^v/, '').split('.').map(Number), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const home = repo => `https://raw.githubusercontent.com/${repo}/main/updates/`, V = /^\d+\.\d+\.\d+$/;
// version: what is running now. base: the version of the installed app underneath it.
async function check(repo, version, base, get = fetch) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return null; const r = await get(home(repo) + 'latest.json?t=' + Math.floor(Date.now() / 6e4), { signal: AbortSignal.timeout(15000) }); if (r.status === 404) return null; if (!r.ok) throw new Error('my update page did not answer');
  const j = await r.json(); if (!V.test(j.version) || !V.test(j.base) || !/^[0-9a-f]{64}$/.test(j.sha256) || !newer(j.version, version)) return null;
  return { version: j.version, sum: j.sha256, url: `${home(repo)}jarvis-${j.version}.json.gz`, notes: String(j.notes || '').slice(0, 300), full: newer(j.base, base) };
}
const allowed = f => /^(?:(?:main|preload|viewer-preload)\.js|package\.json|(?:lib|ui)\/[\w.-]+\.(?:js|html|css))$/.test(f) && !f.includes('..');
async function fetchCode(u, dir, get = fetch) {
  const r = await get(u.url, { signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error('the update did not download'); const b = Buffer.from(await r.arrayBuffer());
  if (crypto.createHash('sha256').update(b).digest('hex') !== u.sum) throw new Error('the update was damaged, so I threw it away');
  const files = JSON.parse(zlib.gunzipSync(b, { maxOutputLength: 80e6 })), names = Object.keys(files); if (!names.includes('main.js') || !names.every(allowed)) throw new Error('the update looked wrong, so I threw it away');
  const to = path.join(dir, u.version), tmp = to + '.new'; fs.rmSync(tmp, { recursive: true, force: true }); for (const f of names) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), Buffer.from(files[f], 'base64')); }
  if (JSON.parse(fs.readFileSync(path.join(tmp, 'package.json'), 'utf8')).version !== u.version) throw new Error('the update looked wrong, so I threw it away');
  fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(tmp, to); for (const v of fs.readdirSync(dir).filter(v => V.test(v)).sort((a, b) => newer(a, b) ? -1 : 1).slice(3)) fs.rmSync(path.join(dir, v), { recursive: true, force: true }); return to;
}
module.exports = { check, fetchCode, newer, allowed };
