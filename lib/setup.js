// Installs Ollama on Windows from its official GitHub release. The file must match the published checksum before it is run.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const BASE = 'https://github.com/ollama/ollama/releases/latest/download/';
async function download(dir, tell, get = fetch) {
  const sums = await get(BASE + 'sha256sum.txt'); if (!sums.ok) throw new Error('could not reach the Ollama download');
  const want = (await sums.text()).match(/([0-9a-f]{64})\s+\*?(?:\.\/)?OllamaSetup\.exe/)?.[1]; if (!want) throw new Error('no checksum published for Ollama');
  const r = await get(BASE + 'OllamaSetup.exe'); if (!r.ok) throw new Error('the Ollama download failed');
  const total = +r.headers.get('content-length'), hash = crypto.createHash('sha256'), file = path.join(dir, 'OllamaSetup.exe'), out = fs.createWriteStream(file); let got = 0, last = -1;
  try {
    const failed = new Promise((_, no) => out.once('error', no)); failed.catch(() => {});
    for await (const c of r.body) { hash.update(c); got += c.length; if (!out.write(c)) await Promise.race([new Promise(ok => out.once('drain', ok)), failed]); const p = total ? Math.floor(got / total * 100) : 0; if (p !== last) tell(`Step 1 of 2: downloading Ollama: ${last = p}%`); }
    await Promise.race([new Promise(ok => out.end(ok)), failed]);
    if (hash.digest('hex') !== want) throw new Error('the Ollama download was damaged');
    return file;
  } catch (e) { out.destroy(); fs.rmSync(file, { force: true }); throw e; }
}
async function installOllama(dir, tell) {
  const file = await download(dir, tell); tell('Step 1 of 2: installing Ollama');
  try { await new Promise((ok, no) => { const c = spawn(file, ['/VERYSILENT', '/NORESTART', '/SUPPRESSMSGBOXES']); c.on('error', no); c.on('exit', n => n ? no(new Error('the Ollama installer stopped, code ' + n)) : ok()); }); }
  finally { fs.rmSync(file, { force: true, maxRetries: 5, retryDelay: 500 }); }
}
module.exports = { download, installOllama };
