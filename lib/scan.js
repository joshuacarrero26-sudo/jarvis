// Shows a picture from Discord large, zooms where told, and finds words in it with the text reader built into Windows. Nothing leaves this PC.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'); const { ps } = require('./apps'), { plain, match } = require('./server');
const OCR = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]; [void][Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]; [void][Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics,ContentType=WindowsRuntime]
$g = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' } | Select-Object -First 1
function Await($op, $t) { $k = $g.MakeGenericMethod($t).Invoke($null, @($op)); [void]$k.Wait(20000); $k.Result }
$f = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:J_FILE)) ([Windows.Storage.StorageFile]); $s = Await ($f.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$d = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder]); $b = Await ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$e = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages(); if (-not $e) { throw 'Windows has no text reader for your language' }; $r = Await ($e.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult]); $s.Dispose()
@{ lines = @($r.Lines | ForEach-Object { ,@($_.Words | ForEach-Object { @{ t = $_.Text; x = $_.BoundingRect.X; y = $_.BoundingRect.Y; w = $_.BoundingRect.Width; h = $_.BoundingRect.Height } }) }) } | ConvertTo-Json -Compress -Depth 5`;
// Where a spoken word or phrase sits in the picture. Boxes are fractions of its size.
function locate(lines, want) {
  const k = plain(want).split(' '), box = ws => { const x = Math.min(...ws.map(w => w.x)), y = Math.min(...ws.map(w => w.y)); return { x, y, w: Math.max(...ws.map(w => w.x + w.w)) - x, h: Math.max(...ws.map(w => w.y + w.h)) - y, text: ws.map(w => w.t).join(' ') }; }, exact = [], loose = [];
  const all = k.length > 1 ? [lines.flat()] : lines; // a quote can run over several lines
  for (const l of all) for (let i = 0; i + k.length <= l.length; i++) { const ws = l.slice(i, i + k.length), t = plain(ws.map(w => w.t).join(' ')); if (t === k.join(' ')) exact.push(box(ws)); else if (match([t], k.join(' '), x => x).length) loose.push(box(ws)); }
  return exact.length ? exact : loose;
}
class Scan {
  constructor(view) { this.view = view; this.lines = null; this.hits = []; } // view: { show(image), send(cmd), close(), open() }
  open() { return this.view.open(); }
  show(img) { this.img = img; this.lines = null; this.hits = []; this.reading = null; this.view.show(img); this.read().catch(() => {}); }
  read() {
    return this.reading ||= (async () => {
      const { width: w, height: h } = this.img.getSize(), k = Math.min(2500 / Math.max(w, h), Math.max(w, h) < 1200 ? 2 : 1), pic = k === 1 ? this.img : this.img.resize({ width: Math.round(w * k), height: Math.round(h * k), quality: 'best' }), f = path.join(os.tmpdir(), `jarvis-${crypto.randomUUID()}.png`), z = pic.getSize();
      try { fs.writeFileSync(f, pic.toPNG(), { mode: 0o600 }); const l = JSON.parse(await ps(OCR, { J_FILE: f }, 45000)).lines || []; return (this.lines = (Array.isArray(l) ? l : [l]).map(x => (Array.isArray(x) ? x : [x]).map(o => ({ t: o.t, x: o.x / z.width, y: o.y / z.height, w: o.w / z.width, h: o.h / z.height })))); } finally { fs.rmSync(f, { force: true }); }
    })().catch(e => { this.reading = null; throw e; });
  }
  async text() { return (await this.read()).map(l => l.map(w => w.t).join(' ')).join('\n'); }
  async find(word) { this.hits = locate(await this.read(), word); this.at = 0; if (this.hits.length) this.view.send({ op: 'box', box: this.hits[0] }); return this.hits; }
  next() { if (!this.hits.length) return null; this.at = (this.at + 1) % this.hits.length; this.view.send({ op: 'box', box: this.hits[this.at] }); return this.at + 1; }
  do(op, by) { this.view.send({ op, by }); }
  close() { this.view.close(); this.img = null; this.lines = null; this.hits = []; this.reading = null; }
}
module.exports = { Scan, locate, OCR };
