const $ = i => document.getElementById(i), body = document.body;
let S, awake = false, busy = false, speaking = false, muted = false, idle, current = null, turn = 0, live = null, greetedOn = '';
let chats = []; try { chats = JSON.parse(localStorage.chats || '[]'); } catch {}
const store = () => { localStorage.chats = JSON.stringify(chats.slice(0, 200)); };

/* ---- state ---- */
let voiceProblem = '', setup = '', doing = '';
function show() {
  const s = held ? 'listening' : speaking ? 'speaking' : busy ? 'thinking' : awake && !muted ? 'listening' : 'idle'; Orb.set(s);
  body.classList.toggle('hearing', s === 'listening'); $('status').textContent = setup || voiceProblem || (muted ? 'Mic is off. You can still type.' : { speaking: 'Speaking', thinking: doing || 'Thinking', listening: 'Listening', idle: 'Say "Hey Jarvis"' }[s]);
  $('go').textContent = busy || speaking ? 'Stop' : 'Send';
}
function touch() { clearTimeout(idle); if (awake) idle = setTimeout(() => { if (busy || speaking) return touch(); sleep(); }, S.idleMinutes * 60e3); }
function sleep() { awake = false; clearTimeout(idle); if (body.classList.contains('orb')) J.hide(); show(); }
const globe = on => { body.classList.toggle('empty', on); $('view').textContent = on ? 'Chat' : 'Globe'; if (on) lit(); };
async function wakeUp(greet) {
  awake = true; touch(); await J.ui(greet ? 'wake' : 'peek'); if (greet) globe(true); refresh(); lit(); show();
  if (!greet) return; const today = new Date().toDateString(), first = greetedOn !== today; greetedOn = today;
  busy = true; show(); const t = await J.greet(first); busy = false; if (!Orb.running()) return show(); caption(t); speak(t, true); opener = t; // hidden meanwhile: stay quiet
}
function lit() { body.classList.remove('lit'); requestAnimationFrame(() => requestAnimationFrame(() => { Orb.lines(); requestAnimationFrame(() => body.classList.add('lit')); })); }
const caption = t => { t = t.replace(/\s*\[\d+(?:,\s*\d+)*\]/g, ''); $('caption').textContent = t.length > 170 ? '…' + t.slice(-168) : t; };

/* ---- speaking ---- */
// Sentences are generated ahead while the current one plays, so there are no long gaps.
let cur = null, mine = [], held = null, heldTimer, line = [], playing = false, epoch = 0, source = null, out = null;
const systemVoice = () => { const v = speechSynthesis.getVoices(), n = S.voice.startsWith('sys:') && S.voice.slice(4); return v.find(x => x.name === n) || v.find(x => /en-GB/i.test(x.lang) && /ryan|george|daniel|thomas/i.test(x.name)) || v.find(x => /en-GB/i.test(x.lang)) || v.find(x => /^en/i.test(x.lang)); };
function speaker() {
  if (out && out.effect === S.effect) return out; out?.c.close(); const c = new AudioContext(), hp = new BiquadFilterNode(c, { type: 'highpass', frequency: 95 }), clear = new BiquadFilterNode(c, { type: 'peaking', frequency: 2800, gain: 2.5, Q: .8 }), meter = new AnalyserNode(c, { fftSize: 512 }), gain = new GainNode(c, { gain: 1.35 }), limit = new DynamicsCompressorNode(c, { threshold: -10, ratio: 4 }), vol = new GainNode(c);
  // Movie-AI finish: warmth low down, a crisp top, a faint doubled "electronic" edge, and a trace of polished room.
  if (!S.effect) { hp.connect(clear).connect(gain).connect(limit); limit.connect(meter); meter.connect(vol).connect(c.destination); } else {
  const warm = new BiquadFilterNode(c, { type: 'lowshelf', frequency: 210, gain: 2 }), air = new BiquadFilterNode(c, { type: 'highshelf', frequency: 6000, gain: 3 });
  hp.connect(warm).connect(clear).connect(air).connect(gain).connect(limit);
  for (const [time, rate, depth, amount, pan] of [[.011, .23, .0011, .2, -.5], [.017, .31, .0014, .17, .5]]) { const d = new DelayNode(c, { delayTime: time, maxDelayTime: .05 }), lfo = new OscillatorNode(c, { frequency: rate }), by = new GainNode(c, { gain: depth }); lfo.connect(by).connect(d.delayTime); lfo.start(); air.connect(d).connect(new GainNode(c, { gain: amount })).connect(new StereoPannerNode(c, { pan })).connect(gain); }
  const n = c.sampleRate * .3 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; }
  const room = new ConvolverNode(c, { buffer: ir }); air.connect(room).connect(new GainNode(c, { gain: .07 })).connect(limit); limit.connect(meter); meter.connect(vol).connect(c.destination); }
  const buf = new Float32Array(512); return (out = { gain, vol, effect: S.effect, c, input: hp, level: () => { meter.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return Math.min(1, Math.sqrt(s / 512) * 2.6); } });
}
const unstar = t => t.replace(/\*+(?=\S)|(?<=\S)\*+/g, ''); // no stray asterisks in the chat
const say = t => t.replace(/\s*\[\d+(?:,\s*\d+)*\]/g, '').replace(/[*_#`]/g, '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '').trim();
function speak(text, fresh) {
  if (fresh) hush(); const into = held || line, own = !S.voice.startsWith('sys:');
  for (const t of (say(text).match(/[^.!?]+(?:[.!?]+(?!\s|$)[^.!?]*)*[.!?]*\s*/g) || []).map(x => x.trim()).filter(x => /\w/.test(x))) into.push({ t, audio: own ? J.tts(t, S.voice || 'daniel').catch(e => { console.warn('voice', e.message); return null; }) : null });
  if (!held && line.length && !playing) play();
}
async function play() {
  playing = speaking = true; show(); const id = epoch;
  while (line.length) {
    const { t, audio } = cur = line.shift(); mine = [...mine.slice(-2), t]; const a = await audio; if (id !== epoch) return;
    if (a) { const o = speaker(); await o.c.resume(); const b = o.c.createBuffer(1, a.samples.length, a.rate); b.copyToChannel(new Float32Array(a.samples), 0); source = new AudioBufferSourceNode(o.c, { buffer: b, playbackRate: S.effect ? .97 : 1 }); o.gain.gain.value = 1.35 * S.volume; o.vol.gain.value = 1; source.connect(o.input); Orb.voice(o.level); await new Promise(r => { source.onended = r; source.start(); }); }
    else { Orb.voice(null); await new Promise(r => { const u = new SpeechSynthesisUtterance(t), v = systemVoice(), w = setTimeout(r, 4000 + t.length * 110); if (v) u.voice = v; u.onend = u.onerror = () => { clearTimeout(w); r(); }; speechSynthesis.speak(u); }); }
    if (id !== epoch) return;
  }
  await new Promise(r => setTimeout(r, 350)); if (id !== epoch) return; // let the room go quiet before listening again
  playing = false; if (line.length) return play(); speaking = false; touch(); show(); lull();
}
// Being interrupted: he stops at once and listens. If it turns out nobody was talking to him, he picks up where he left off.
const plainWords = t => t.toLowerCase().replace(/[^a-z' ]+/g, ' ').split(/\s+/).filter(Boolean);
let needWords = 2;
function isOther(p) { // words that aren't just his own voice coming back through the microphone
  const his = new Set(plainWords(mine.join(' '))), w = plainWords(p).filter(x => !NOISE.test(x)), fresh = w.filter(x => !his.has(x));
  return (fresh.length >= needWords && fresh.length >= w.length / 2) || (/^(stop|wait|hold on|hang on|jarvis|hey jarvis|never mind|listen)\b/.test(p) && !his.has(plainWords(p)[0]));
}
function notHis(t) { // drop any of his own words caught at the start
  const his = ' ' + plainWords(mine.join(' ')).join(' ') + ' ', w = t.split(' '); for (let n = w.length; n >= 2; n--) if (his.includes(' ' + w.slice(0, n).join(' ') + ' ')) return w.slice(n).join(' '); return t;
}
function cutIn() { if (held || !speaking) return; held = [cur, ...line].filter(Boolean); epoch++; line = []; playing = speaking = false; if (source) { source.onended = null; try { source.stop(); } catch {} source = null; } speechSynthesis.cancel(); awake = true; touch(); show(); clearTimeout(heldTimer); heldTimer = setTimeout(goOn, 7000); }
function goOn() { if (!held) return; clearTimeout(heldTimer); needWords = Math.min(4, needWords + 1); line = held; held = null; if (line.length) play(); else show(); }
function hush() { epoch++; clearTimeout(heldTimer); if (held?.length) J.ttsCancel(); held = null; if (line.length) J.ttsCancel(); line = []; playing = speaking = false; if (source) { source.onended = null; try { source.stop(); } catch {} source = null; } speechSynthesis.cancel(); }

// What he said first, so your reply to it makes sense to him.
let opener = '', quiet, nudged = false, waiting;
// If he needs a moment to think, he says so instead of going silent.
const THINKING = ['Let me think.', 'One moment.', 'Good question. Let me see.', 'Working on it.'], said = new Map();
function filler(id) { clearTimeout(waiting); waiting = setTimeout(() => { if (turn !== id || !busy || live?.text || speaking || S.chatty === 'some') return; const t = THINKING[Math.floor(Math.random() * THINKING.length)], k = S.voice + S.speed + t; if (!said.has(k) && !S.voice.startsWith('sys:')) said.set(k, J.tts(t, S.voice || 'daniel').catch(() => { said.delete(k); return null; })); line.push({ t, audio: said.get(k) || null }); if (!playing) play(); }, 1800); }
// After a lull he checks in once, then lets you be.
function lull() { clearTimeout(quiet); if (!awake || nudged || muted) return; quiet = setTimeout(async () => { if (!awake || nudged || busy || speaking || muted || !Orb.running() || $('settings').open || $('voice').open || $('text').value) return; nudged = true; const t = await J.checkin(); if (!t || busy || speaking) return; caption(t); speak(t, true); if (current) { current.msgs.push({ role: 'assistant', content: t }); bubble('assistant', t); store(); } else opener = t; }, 40e3); }

/* ---- chat ---- */
// Clickable sources, under the answer and beneath the globe.
function linkRow(list) { const d = document.createElement('div'); d.className = 'src'; for (const [n, x] of (list || []).entries()) { const b = document.createElement('button'), i = document.createElement('small'); b.type = 'button'; b.title = x.url; b.textContent = `${n + 1}. ${x.title}`; i.textContent = x.site; b.append(i); b.onclick = () => J.openLink(x.url).catch(e => caption(e.message)); d.append(b); } return d; }
const showLinks = list => $('sources').replaceChildren(...linkRow((list || []).slice(0, body.classList.contains('orb') ? 3 : 4)).children);
const bubble = (role, text, links) => { const d = document.createElement('div'); d.className = 'm ' + role; d.textContent = unstar(text); if (links?.length) d.append(linkRow(links)); $('log').append(d); $('log').scrollTop = 1e9; return d; };
function openChat(c) { current = c; $('log').replaceChildren(); (c?.msgs || []).forEach(m => bubble(m.role, m.content, m.sources)); showLinks(); globe(!c?.msgs.length); caption(''); listChats(); if (!c) lit(); }
function listChats() { const q = $('find').value.toLowerCase(); $('chats').replaceChildren(...chats.filter(c => !q || c.msgs.some(m => m.content.toLowerCase().includes(q))).map(c => { const b = document.createElement('button'); b.textContent = c.msgs[0].content; b.className = c === current ? 'on' : ''; b.onclick = () => openChat(c); return b; })); }
async function submit(text, spoken) { // spoken: stay on the globe; typed: show the written chat
  text = text.trim(); if (!text) return; if (live?.text && current && !live.shut) { current.msgs.push({ role: 'assistant', content: live.text.trim() + '…' }); live.shut = true; } const id = ++turn; hush(); awake = true; touch(); clearTimeout(quiet); nudged = false;
  if (!current) { current = { id: Date.now(), msgs: [] }; chats.unshift(current); }
  const chat = current, history = chat.msgs.map(m => ({ role: m.role, content: m.content })); if (!history.length && opener) history.push({ role: 'assistant', content: opener }); chat.msgs.push({ role: 'user', content: text }); if (!spoken) globe(false); bubble('user', text); caption(text); showLinks(); listChats();
  busy = true; doing = ''; show(); live = { id, el: null, text: '', said: 0 }; filler(id);
  const r = await J.say(text, history); if (id !== turn) return;
  busy = false; const out = (r.streamed ? live.text || r.say : r.say) || ''; const rest = r.streamed ? out.slice(live.said) : out;
  if (out) { chat.msgs.push({ role: 'assistant', content: out, ...(r.sources && { sources: r.sources }) }); if (live.el) { live.el.textContent = unstar(out); if (r.sources) live.el.append(linkRow(r.sources)); } else if (chat === current) bubble('assistant', out, r.sources); showLinks(r.sources); $('log').scrollTop = 1e9; caption(out); if (!r.stopped) speak(rest); }
  live = null; store(); show(); if (r.sleep) { const w = setInterval(() => { if (!speaking) { clearInterval(w); if (turn === id) { if (r.quit) return J.quit(); if (r.restart) return J.restart(); sleep(); J.hide(); } } }, 150); }
}
J.on('delta', d => { if (!live || live.id !== turn) return; live.text += d; live.el ||= bubble('assistant', ''); live.el.textContent = unstar(live.text); $('log').scrollTop = 1e9; caption(live.text);
  const m = live.text.slice(live.said).match(/^[\s\S]*[.!?](?=\s)/); if (m) { live.said += m[0].length; speak(m[0]); } });
function stop() { turn++; J.stop(); hush(); busy = false; live = null; show(); }

/* ---- listening: offline speech recognition, nothing leaves the computer ---- */
const NOISE = /^(the|a|huh|uh|um|hmm|and|but|i|oh)?$/;
async function heard({ text, woke, rest }) {
  if (muted) return; if (NOISE.test(text)) return held && goOn();
  if (!awake) { if (!woke) return; if (/^(open|show|show me|open up|(open|show)( me)? yourself( up)?( (to|for) me)?|open the app)$/i.test(rest)) return wakeUp(true); wakeUp(!rest); if (rest) submit(rest, true); return; }
  const was = held || busy; if (held) { rest = notHis(rest); if (!rest || NOISE.test(rest)) { if (woke) { hush(); if (busy) stop(); return show(); } return goOn(); } needWords = 2; }
  if (was && await J.isCut(rest || text)) { stop(); awake = true; touch(); return speak(['Go ahead.', "I'm listening.", 'Sure, go on.'][Math.floor(Math.random() * 3)]); }
  if (busy && !woke && rest.split(' ').length < 2) return;
  if (woke && !rest) { if (/^\W*(open|come|welcome|wake)/i.test(text)) J.ui('expand'); wakeUp(true); } else submit(rest, true);
}
// The two listeners finish a moment apart, so wait briefly and judge them together.
let floor = .004, loudAt = -1e9, pair = {}, pairTimer, doneAt = 0;
function got(kind, r) {
  const start = r.result?.[0]?.start; if (!r.text || (start !== undefined && start < doneAt - .1)) return;
  pair[kind] = r; clearTimeout(pairTimer);
  pairTimer = setTimeout(async () => { const p = pair; pair = {}; doneAt = Math.max(doneAt, ...[p.free, p.phrase].map(x => x?.result?.at(-1)?.end || 0)); heard(await J.hear(p.free, p.phrase)); }, p2(pair) ? 0 : 700);
}
const p2 = p => p.free && p.phrase;
async function listen() {
  try {
    voiceProblem = 'Loading speech recognition'; show();
    const [stream, model] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }), Vosk.createModel(location.origin.replace('null', 'jarvis://app') + '/assets/vosk-model.tar.gz')]);
    const ac = new AudioContext({ sampleRate: 16000 }), rec = new model.KaldiRecognizer(ac.sampleRate), set = new model.KaldiRecognizer(ac.sampleRate, JSON.stringify(await J.phrases())); rec.setWords(true); set.setWords(true);
    rec.on('result', m => { if (!speaking) { if (held && !m.result.text) return goOn(); got('free', m.result); } }); set.on('result', m => { if (!speaking) return got('phrase', m.result); if (/^((hey )?jarvis( stop)?|stop|wait|hold on|never mind)$/.test(m.result.text) && isOther(m.result.text)) { stop(); awake = true; touch(); show(); } }); // cutting in while he talks
    rec.on('partialresult', m => { const p = m.result.partial; if (speaking && S.bargeIn && !muted && p && performance.now() - loudAt < 900 && isOther(p)) { cutIn(); caption(notHis(p)); return; } if (held && p) { clearTimeout(heldTimer); heldTimer = setTimeout(goOn, 7000); } if (awake && !busy && !speaking && !muted && p && !NOISE.test(p)) { caption(p); touch(); clearTimeout(quiet); } });
    const node = ac.createScriptProcessor(4096, 1, 1), src = ac.createMediaStreamSource(stream);
    node.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); let s = 0; for (const v of d) s += v * v; const rms = Math.sqrt(s / d.length); Orb.mic(muted || speaking ? 0 : Math.min(1, rms * 7));
      if (speaking && !muted) { floor += (Math.min(rms, floor * 3 + .002) - floor) * .06; const loud = rms > Math.max(.009, floor * 1.7); if (loud) loudAt = performance.now(); if (out && S.bargeIn) out.vol.gain.setTargetAtTime(performance.now() - loudAt < 500 ? .35 : 1, out.c.currentTime, .05); } else floor = .004; // he drops his voice the moment you start
      if (muted || (speaking && !S.bargeIn)) { const z = ac.createBuffer(1, d.length, ac.sampleRate); rec.acceptWaveform(z); set.acceptWaveform(muted ? z : e.inputBuffer); } else { rec.acceptWaveform(e.inputBuffer); set.acceptWaveform(e.inputBuffer); } }; // his own voice is removed by echo cancelling, and isOther() ignores what slips through
    src.connect(node); node.connect(ac.destination); voiceProblem = '';
  } catch (e) { console.error('voice', e); voiceProblem = e.name === 'NotAllowedError' ? 'Microphone blocked. Allow it in your system settings.' : e.name === 'NotFoundError' ? 'No microphone found. You can still type.' : 'Voice is unavailable. You can still type.'; }
  show();
}

/* ---- panels ---- */
let offset = 0, zone, shownDay = '';
function tickClock() { // live date and time; at midnight everything else catches up too
  const d = new Date(Date.now() + offset), el = $('c-date'), day = d.toLocaleDateString('en', { timeZone: zone }); if (!el.firstChild) el.append(document.createElement('b'), document.createElement('span'));
  el.firstChild.textContent = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', timeZone: zone }); el.lastChild.textContent = d.toLocaleDateString([], { year: 'numeric', timeZone: zone }) + ', ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: zone });
  if (shownDay && shownDay !== day) { shownDay = day; refresh(); } shownDay = day;
}
setInterval(tickClock, 1000);
async function refresh() {
  const [c, ev] = await Promise.all([J.cards(), J.events()]);
  offset = c.offset; zone = c.zone; tickClock();
  for (const k of ['weather', 'next', 'faith', 'work']) { const el = $('c-' + k); el.replaceChildren(); if (c[k]) { const b = document.createElement('b'), s = document.createElement('span'); b.textContent = c[k].a; s.textContent = c[k].b; el.append(b, s); } }
  Orb.lines();
  $('events').replaceChildren(...(ev.length ? ev.slice(0, 6).map(e => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = e.title; d.append(b, new Date(e.start).toLocaleString([], e.allDay ? { weekday: 'short', month: 'short', day: 'numeric', timeZone: zone } : { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })); return d; }) : ['Nothing scheduled']));
}
setInterval(async () => { if (!Orb.running()) return; const s = await J.stats(), el = $('c-system'), b = document.createElement('b'), t = document.createElement('span'), was = el.childElementCount; b.textContent = `Processor ${s.cpu}%`; t.textContent = `Memory ${s.mem}%`; el.replaceChildren(b, t); if (!was) Orb.lines(); }, 3000);
const F = $('settings').querySelector('form'), cloud = () => { const c = F.provider.value === 'cloud'; F.querySelectorAll('.cloud').forEach(e => { e.style.display = c ? '' : 'none'; }); $('pick').style.display = c ? 'none' : ''; $('other').style.display = c || !$('local').value ? '' : 'none'; };
async function openSettings() {
  S = await J.settings(); for (const [k, v] of Object.entries(S)) { const el = F.elements[k]; if (!el) continue; if (el.type === 'checkbox') el.checked = v; else if (k !== 'voice') el.value = Array.isArray(v) ? v.join(', ') : v; }
  F.voice.replaceChildren(new Option('Daniel: steady, composed', ''), new Option('George: formal', 'george'), new Option('Lewis: deepest', 'lewis'), new Option('Fable: expressive', 'fable'), ...S.elevenVoices.map(v => new Option('ElevenLabs: ' + v.name, 'el:' + v.id)), ...speechSynthesis.getVoices().map(v => new Option('Computer voice: ' + v.name, 'sys:' + v.name))); F.voice.value = S.voice; if (!F.voice.value) F.voice.value = ''; $('found').textContent = S.platform === 'win32' ? (S.found.opera ? 'Found on this PC: ' + ['Opera', S.found.discord && 'Discord', S.found.spotify && 'Spotify', 'YouTube Music (through Opera)'].filter(Boolean).join(', ') : 'Opera was not found. Paste its location below.') : ''; $('own').style.display = S.platform === 'win32' ? '' : 'none'; F.key.value = ''; F.key.placeholder = S.hasKey ? 'Saved. Type to replace.' : '';
  $('sp-hint').textContent = S.spotifyLinked ? 'Spotify is linked.' : `Lets me play a song by name. Needs Spotify Premium. Create a free app at developer.spotify.com with the redirect address ${S.redirect}, then paste its client ID here.`; $('err').textContent = ''; $('local').value = ['qwen3:8b', 'qwen3.5:4b'].includes(S.model) ? S.model : ''; cloud(); $('settings').showModal();
}
const values = () => ({ names: F.names.value.split(',').map(s => s.trim()).filter(Boolean), city: F.city.value.trim(), voice: F.voice.value, idleMinutes: Math.max(1, +F.idleMinutes.value || 3), faith: F.faith.checked, effect: F.effect.checked, ownOpera: F.ownOpera.checked, music: F.music.value, chatty: F.chatty.value, bargeIn: F.bargeIn.checked, updateRepo: F.updateRepo.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), startup: F.startup.checked, provider: F.provider.value, model: F.model.value.trim(), url: F.url.value.trim(), icsUrl: F.icsUrl.value.trim(), operaPath: F.operaPath.value.trim(), spotifyId: F.spotifyId.value.trim(), key: F.key.value });
const why = e => { $('err').textContent = e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); };
F.provider.onchange = () => { if (F.provider.value === 'cloud' && /^qwen/.test(F.model.value)) F.model.value = 'claude-sonnet-5-6'; cloud(); }; $('local').onchange = () => { if ($('local').value) F.model.value = $('local').value; cloud(); };
/* the voice panel */
const plain = x => x.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
function voices() {
  const row = (id, name) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', (S.voice || '') === id);
    b.onclick = async () => { const t = 'Good evening, sir. How do I sound?'; $('el-hint').textContent = 'Trying ' + name; if (id.startsWith('el:')) try { await J.elevenTry(id.slice(3), t); } catch (x) { $('el-hint').textContent = `${plain(x)}. Pick a different voice.`; return; } S = await J.save({ voice: id }); $('el-hint').textContent = `Saved. Jarvis now sounds like ${name}.`; voices(); speak(t, true); }; return b; };
  $('ellist').replaceChildren(...S.elevenVoices.map(v => row('el:' + v.id, v.name + (v.mine ? '' : ' (ElevenLabs)'))), row('', 'Daniel (built in)'), row('george', 'George (built in)'), row('lewis', 'Lewis (built in)'), row('fable', 'Fable (built in)'));
}
async function openVoice() { S = await J.settings(); $('elkey').value = ''; $('elkey').placeholder = S.hasEleven ? 'Saved. Paste a new one to replace it.' : 'Paste it here'; $('el-hint').textContent = S.hasEleven ? 'Connected. Click a voice to hear it and use it.' : 'Or click a built-in voice below.'; voices(); if (!$('voice').open) $('voice').showModal(); }
$('open-voice').onclick = openVoice; J.on('voice', openVoice); $('elkey').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('elgo').click(); } };
$('elgo').onclick = async () => { $('el-hint').textContent = 'Connecting'; try { S = await J.eleven($('elkey').value.trim()); $('elkey').value = ''; $('elkey').placeholder = 'Saved. Paste a new one to replace it.'; $('el-hint').textContent = `3. Connected. Click a voice to hear it and use it.`; voices(); } catch (x) { $('el-hint').textContent = plain(x) + '.'; } };
// A job he finished in the background while you were talking.
J.on('done', t => { const tell = () => { if (busy || held) return setTimeout(tell, 800); if (current) { current.msgs.push({ role: 'assistant', content: t }); bubble('assistant', t); store(); } speak(t); }; tell(); });
const paint = () => { Orb.colors(S.color, S.earColor); document.body.style.setProperty('--globe', Orb.css(S.color)); document.body.style.setProperty('--ear', Orb.css(S.earColor)); };
J.on('changed', n => { S = n; paint(); });
J.on('progress', t => { if (!busy) return; doing = t; show(); if (!live?.text) caption(t + '…'); });
J.on('relisten', () => { if (voiceProblem && voiceProblem !== 'Loading speech recognition') listen(); });
J.on('found', async () => { S = { ...S, found: (await J.settings()).found }; });
$('settings').addEventListener('close', async () => { S = await J.settings(); }); $('try').onclick = () => { S.effect = F.effect.checked; S.voice = F.voice.value; speak('Good evening, sir. All systems are online, and I am at your disposal.', true); }; $('save').onclick = async e => { e.preventDefault(); try { S = await J.save(values()); $('settings').close(); brain(); refresh(); } catch (x) { why(x); } };
$('link').onclick = async () => { try { S = await J.save(values()); $('sp-hint').textContent = 'Finish signing in from your browser.'; S = await J.linkSpotify(); $('sp-hint').textContent = 'Spotify is linked.'; } catch (x) { why(x); } };

$('bar').onsubmit = e => { e.preventDefault(); if (busy || (speaking && !$('text').value)) return stop(); const t = $('text').value; $('text').value = ''; submit(t); };
const brain = () => { $('brain').style.display = S.provider === 'cloud' ? 'none' : ''; for (const b of $('brain').children) b.setAttribute('aria-pressed', b.dataset.m === S.model); };
$('brain').onclick = e => { if (e.target.dataset.m) J.model(e.target.dataset.m); }; J.on('model', m => { S.model = m; brain(); });
$('mic').onclick = () => { muted = !muted; $('mic').textContent = muted ? 'Mic off' : 'Mic on'; $('mic').setAttribute('aria-pressed', !muted); show(); };
$('view').onclick = () => globe(!body.classList.contains('empty')); $('c-work').onclick = () => submit('What homework do I have?', true); $('c-system').onclick = () => submit('System status', true); J.on('settings', openSettings); J.on('routine', async t => { if (busy) return; awake = true; touch(); await J.ui('peek'); submit(t, true); });
$('new').onclick = () => { stop(); openChat(null); }; $('find').oninput = listChats; $('open-settings').onclick = openSettings; $('shrink').onclick = () => { awake = true; touch(); J.ui('shrink'); }; $('expand').onclick = () => J.ui('expand'); $('off').onclick = () => { stop(); J.quit(); }; $('close').onclick = () => { stop(); awake = false; J.hide(); show(); };
$('c-date').onclick = () => submit("What's the date?", true); $('c-weather').onclick = () => submit("What's the weather?", true); $('c-next').onclick = () => submit("What's on my calendar today?", true); $('c-faith').onclick = () => submit('Read me the verse', true);
J.on('mode', m => { body.classList.toggle('orb', m === 'orb'); body.classList.toggle('full', m === 'full'); lit(); show(); }); J.on('refresh', refresh); J.on('visible', v => { Orb.show(v); if (!v) { hush(); awake = false; clearTimeout(idle); show(); } }); J.on('setup', t => { setup = t; show(); }); J.on('notice', caption); J.on('wake', () => wakeUp(true)); J.on('slept', () => { awake = false; show(); });
J.on('announce', async t => { awake = true; touch(); await J.ui('peek'); caption(t); speak(t); opener = t; });
(async () => { S = await J.settings(); $('ver').textContent = S.version; paint(); brain(); openChat(null); J.prepare(); await refresh(); if (!S.quiet) await wakeUp(true); else Orb.show(false); listen(); setInterval(refresh, 10 * 60e3); })();
