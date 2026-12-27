// Downloads Jarvis's voices once and checks they are exactly the files this app was tested with.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const V = { 'kokoro-multi-lang-v1_0': '554078e536e7f426be00f3bda601307dbc26b3baa3607af962abe61fe167c25c' };
const dir = path.join(__dirname, '../assets/voices'); fs.mkdirSync(dir, { recursive: true });
(async () => { for (const [n, sum] of Object.entries(V)) {
  if (fs.existsSync(path.join(dir, n, '.ok'))) continue; console.log('Downloading voice: ' + n);
  const r = await fetch('https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/' + n + '.tar.bz2'); if (!r.ok) throw new Error('Download failed: ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()); if (crypto.createHash('sha256').update(b).digest('hex') !== sum) throw new Error('Voice file did not match its checksum');
  const f = path.join(dir, n + '.tar.bz2'); fs.writeFileSync(f, b); execFileSync('tar', ['-xjf', n + '.tar.bz2'], { cwd: dir }); fs.rmSync(f); fs.writeFileSync(path.join(dir, n, '.ok'), '');
} console.log('Voices ready.'); })().catch(e => { console.error(e.message); process.exit(1); });
