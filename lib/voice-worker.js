// Runs in its own process so a speech engine crash can never take Jarvis down with it.
if (process.argv[3]) module.paths.push(process.argv[3]);
const path = require('path'), fs = require('fs');
const dir = process.argv[2], engines = {};
const K = 'kokoro-multi-lang-v1_0', VOICES = { daniel: [K, 24, 1], fable: [K, 25, 1], george: [K, 26, 1], lewis: [K, 27, 1] };
function engine(name) {
  if (engines[name]) return engines[name];
  const d = path.join(dir, name), k = name.startsWith('kokoro'), f = fs.readdirSync(d).find(x => x.endsWith('.onnx'));
  const { OfflineTts } = require('sherpa-onnx-node');
  return (engines[name] = new OfflineTts({ model: { [k ? 'kokoro' : 'vits']: { model: path.join(d, f), tokens: path.join(d, 'tokens.txt'), dataDir: path.join(d, 'espeak-ng-data'), ...(k && { voices: path.join(d, 'voices.bin'), lexicon: path.join(d, 'lexicon-gb-en.txt') }) }, numThreads: 4, provider: 'cpu' }, maxNumSentences: 1 }));
}
process.parentPort.on('message', ({ data: { id, text, voice, speed: rate = 1 } }) => {
  try { const [name, sid, speed] = VOICES[voice] || VOICES.daniel; const g = engine(name).generate({ text, sid, speed: speed * rate, enableExternalBuffer: false }); process.parentPort.postMessage({ id, samples: g.samples, rate: g.sampleRate }); }
  catch (e) { process.parentPort.postMessage({ id, error: e.message }); }
});
