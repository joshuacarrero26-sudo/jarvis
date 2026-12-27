const { app, BrowserWindow, ipcMain, protocol, net, screen, Tray, Menu, session, shell, safeStorage, utilityProcess, Notification, globalShortcut, clipboard } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), { spawn } = require('child_process');
const update = require('./lib/update'), clock = require('./lib/clock'), eleven = require('./lib/eleven'), { Opera, InApp } = require('./lib/opera'), { Memory } = require('./lib/memory'), stats = require('./lib/stats'), I = require('./lib/intents'), { Assistant } = require('./lib/assistant'), { Calendar } = require('./lib/calendar'), { Browser } = require('./lib/browser'), { Spotify, REDIRECT } = require('./lib/spotify');
if (process.env.JARVIS_DATA) app.setPath('userData', process.env.JARVIS_DATA);
const BASE = global.JARVIS?.base || __dirname, VER = require('./package.json').version; // BASE holds the big files; this folder may be a downloaded update
if (!app.requestSingleInstanceLock()) { app.quit(); return; }
protocol.registerSchemesAsPrivileged([{ scheme: 'jarvis', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.setAppUserModelId('local.jarvis.desktop'); // lets Windows show his notifications
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const dir = app.getPath('userData'), file = path.join(dir, 'settings.json');
let S = { names: ['sir'], city: '', faith: true, effect: false, chatty: 'lots', bargeIn: true, speed: 1, volume: 1, size: 1, color: 'blue', earColor: 'yellow', updateRepo: '', zone: '', ownOpera: true, music: 'spotify', found: {}, elevenVoices: [], provider: 'auto', url: 'https://api.anthropic.com/v1', model: 'qwen3:8b', operaPath: '', icsUrl: '', spotifyId: '', voice: '', corner: { x: 'right', y: 'bottom' }, startup: false, idleMinutes: 3, secrets: {} };
try { S = { ...S, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch {}
S.updateRepo ||= 'joshuacarrero26-sudo/jarvis'; // where his own new versions are posted
if (S.model === 'qwen3.5:4b' && !S.v3) S.model = 'qwen3:8b'; S.v3 = true; S.v4 = true; if (S.voice === 'alan') S.voice = ''; // earlier default, moved once
if (S.city && S.zone) clock.setZone(S.zone);
const save = () => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(S, null, 1), { mode: 0o600 }); };
const secret = { get: k => { try { return S.secrets[k] ? safeStorage.decryptString(Buffer.from(S.secrets[k], 'base64')) : ''; } catch { return ''; } },
  set: (k, v) => { if (!v) delete S.secrets[k]; else { if (!safeStorage.isEncryptionAvailable()) throw new Error('This computer has no secure key storage'); S.secrets[k] = safeStorage.encryptString(v).toString('base64'); } save(); } };

let fixClock = async () => {}, win, tray, mode = 'orb', A;
const send = (c, d) => win && !win.isDestroyed() && win.webContents.send(c, d);
function place() {
  const wa = screen.getDisplayMatching(win.getBounds()).workArea;
  const [w, h] = mode === 'orb' ? [Math.round(460 * S.size), Math.round(480 * S.size)] : [Math.min(1120, wa.width - 40), Math.min(760, wa.height - 40)];
  const x = mode === 'orb' ? (S.corner.x === 'left' ? wa.x + 12 : wa.x + wa.width - w - 12) : wa.x + Math.round((wa.width - w) / 2);
  const y = mode === 'orb' ? (S.corner.y === 'top' ? wa.y + 12 : wa.y + wa.height - h - 12) : wa.y + Math.round((wa.height - h) / 2);
  win.setBounds({ x, y, width: w, height: h }); win.setAlwaysOnTop(mode === 'orb', 'floating'); send('mode', mode);
}
function ui(action, arg) {
  if (action === 'expand') { mode = 'full'; place(); win.show(); win.focus(); }
  else if (action === 'shrink') { mode = 'orb'; place(); win.showInactive(); }
  else if (action === 'wake') { if (!win.isVisible()) { mode = 'full'; place(); win.show(); } } // greeted while hidden: open right up
  else if (action === 'settings' || action === 'voice') send(action);
  else if (action === 'peek') { if (!win.isVisible()) { mode = 'orb'; place(); win.showInactive(); } } // no focus steal: he may be typing elsewhere
  else if (action === 'move') { S.corner = { x: arg.x, y: arg.y || S.corner.y }; save(); mode = 'orb'; place(); win.showInactive(); }
  else if (action === 'refresh') send('refresh');
}
const NEWS = 'Everything you taught me is still here.';
const quiet = process.argv.includes('--hidden'); // started with the computer: wait, unseen, for "Hello Jarvis"
const login = () => app.setLoginItemSettings({ openAtLogin: S.startup, args: ['--hidden'] });
const pub = () => { const { secrets, ...r } = S; return { ...r, version: VER, quiet, hasKey: !!secrets.key, hasEleven: !!secrets.eleven, spotifyLinked: !!secrets.spotify, redirect: REDIRECT, platform: process.platform }; };

app.on('second-instance', () => ui('expand'));
app.on('activate', () => app.isReady() && win && ui('expand')); // Dock icon
app.on('window-all-closed', () => {});
app.whenReady().then(() => {
  const roots = { ui: path.join(__dirname, 'ui'), assets: path.join(BASE, 'assets') };
  protocol.handle('jarvis', q => {
    const [, r, ...rest] = decodeURIComponent(new URL(q.url).pathname).split('/'), base = roots[r], f = base && path.join(base, ...rest);
    return f && f.startsWith(base + path.sep) ? net.fetch(pathToFileURL(f).href) : new Response('', { status: 404 });
  });
  const ours = u => String(u).startsWith('jarvis://app');
  session.defaultSession.setPermissionRequestHandler((wc, p, cb, d) => cb(p === 'media' && ours(d.requestingUrl) && !(d.mediaTypes || []).includes('video')));
  session.defaultSession.setPermissionCheckHandler((wc, p, origin) => p === 'media' && ours(origin));

  const memory = new Memory(dir), calendar = new Calendar(dir), spotify = new Spotify({ get: () => { try { return JSON.parse(secret.get('spotify')); } catch { return null; } }, set: t => secret.set('spotify', JSON.stringify(t)) });
  const settings = () => ({ ...S, key: secret.get('key') });
  const own = new Opera(() => S.operaPath || S.found.opera), jarvisOpera = new Browser(dir, () => S.operaPath || S.found.opera);
  require('./lib/find').find().then(f => { S.found = f; save(); send('found'); });
  // The scan viewer: a plain window that can only show a picture and be told where to look.
  let v, vReady; const view = { open: () => !!v && !v.isDestroyed(), send: c => vReady?.then(() => v && !v.isDestroyed() && v.webContents.send('scan', c)), close: () => { if (v && !v.isDestroyed()) v.close(); },
    show: img => { if (!v || v.isDestroyed()) { const wa = screen.getPrimaryDisplay().workArea, w = Math.round(wa.width * .8), h = Math.round(wa.height * .88); v = new BrowserWindow({ x: wa.x + Math.round((wa.width - w) / 2), y: wa.y + Math.round((wa.height - h) / 2), width: w, height: h, show: false, title: 'Jarvis scan', backgroundColor: '#030914', autoHideMenuBar: true, icon: path.join(BASE, 'assets/icon.png'), webPreferences: { preload: path.join(__dirname, 'viewer-preload.js'), contextIsolation: true, sandbox: true } });
      v.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); v.webContents.on('will-navigate', e => e.preventDefault()); vReady = new Promise(r => v.webContents.once('did-finish-load', r)); v.loadURL('jarvis://app/ui/viewer.html'); } if (mode === 'full' && win.isVisible()) ui('shrink'); view.send({ src: img.toDataURL() }); v.show(); v.moveTop(); } };
  const clip = { image: () => { const i = clipboard.readImage(); return i.isEmpty() ? null : i; }, save: () => { const t = clipboard.readText(), i = clipboard.readImage(); clipboard.clear(); return () => i.isEmpty() ? t ? clipboard.writeText(t) : clipboard.clear() : clipboard.writeImage(i); } };
  A = new Assistant({ apps: require('./lib/apps'), browser: new Proxy({}, { get: (_, k) => { const b = process.platform === 'win32' && S.ownOpera ? own : jarvisOpera; return typeof b[k] === 'function' ? b[k].bind(b) : b[k]; } }), calendar, progress: t => send('progress', t), weather: require('./lib/weather'), spotify, settings, memory, discord: new (require('./lib/discord').Discord)(undefined, clip), scan: new (require('./lib/scan').Scan)(view), found: () => S.found, fixClock: () => fixClock(), self: { version: VER, linked: () => !!S.updateRepo, check: () => update.check(S.updateRepo, VER, app.getVersion()),
install: u => { send('setup', 'Updating myself'); update.fetchCode(u, path.join(dir, 'code')).then(() => { app.relaunch({ args: [] }); app.quit(); }).catch(e => { send('setup', ''); errors.push('update: ' + e.message); send('announce', `I couldn't update myself, because ${e.message}. I'm still running as I was.`); }); },
    change: set => { const old = Object.fromEntries(Object.keys(set).map(k => [k, S[k]])); Object.assign(S, set); save(); if ('size' in set && mode === 'orb') place(); if ('city' in set) fixClock(); send('changed', pub()); send('refresh'); return old; }, repair: () => repairSelf(), clean: () => cleanSelf(), report: () => clipboard.writeText(report()) }, setMusic: m => { S.music = m; save(); }, inApp: n => { if (process.platform !== 'win32') throw new Error('Working inside other apps works on Windows only'); return new InApp(n); }, setNames: n => { S.names = n; save(); }, setStartup: () => { S.startup = true; save(); login(); }, openFolder: async n => { const e = await shell.openPath(app.getPath(n)); if (e) throw new Error(e); }, setModel: m => setModel(m), ui, openUrl: u => shell.openExternal(u) });
  const sync = () => calendar.sync(S.icsUrl).then(() => send('refresh')).catch(e => send('notice', 'Calendar feed: ' + e.message));
  sync(); setInterval(sync, 15 * 60e3);
  const zone = async () => { if (!S.city) { if (S.zone) { S.zone = ''; save(); clock.setZone(''); } return; } const w = await require('./lib/weather').weather(S.city); if (clock.setZone(w.zone)) { S.zone = w.zone; save(); } };
  fixClock = async () => { await Promise.all([clock.sync(), zone().catch(() => {})]); };
  const tick = () => fixClock().then(() => send('refresh')); tick(); setInterval(tick, 30 * 60e3); require('electron').powerMonitor.on('resume', tick);
  const told = new Set(); setInterval(() => { for (const e of calendar.all()) { const t = new Date(e.start) - clock.now(); if (!e.allDay && t > -60e3 && t <= 10 * 60e3 && !told.has(e.id)) { told.add(e.id); const m = t < 60e3 ? 'now' : `in ${Math.round(t / 60e3)} minutes`; new Notification({ title: e.title, body: 'Starts ' + m }).show(); send('announce', `${e.title} starts ${m}.`); } } }, 20e3);

  setInterval(() => {
    for (const { x, d } of memory.nudges(clock.now())) { const m = `${x.title} is due ${d ? 'tomorrow' : 'today'}.`; new Notification({ title: 'Homework', body: m }).show(); send('announce', `Just a heads up. ${m} Want to work on it together?`); A.workOffer(x.title); }
    for (const r of memory.dueRoutines(clock.now())) send('routine', r.steps);
  }, 20e3);
  const look = () => S.updateRepo && A.newVersion(true).then(r => { if (r.say) send('announce', r.say); }).catch(() => {}); setTimeout(look, 90e3); setInterval(look, 12 * 36e5);
  win = new BrowserWindow({ width: 460, height: 480, show: false, frame: false, transparent: true, resizable: false, maximizable: false, skipTaskbar: false, hasShadow: false, title: 'Jarvis', icon: path.join(BASE, 'assets/icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('show', () => send('visible', true)); win.on('hide', () => send('visible', false));
  win.on('close', e => { if (!app.quitting) { e.preventDefault(); win.hide(); send('slept'); freeBrain(); } });
  win.loadURL('jarvis://app/ui/index.html'); win.once('ready-to-show', () => { setTimeout(() => global.JARVIS?.healthy(VER), 12e3); if (S.ran && S.ran !== VER) setTimeout(() => send('announce', `I've updated myself to version ${VER}. ${NEWS}`), 9e3); if (S.ran !== VER) { S.ran = VER; save(); } if (!quiet) ui('expand'); });

  tray = new Tray(require('electron').nativeImage.createFromPath(path.join(BASE, 'assets/icon.png')).resize({ width: 18, height: 18 }));
  tray.setToolTip('Jarvis'); tray.on('click', () => ui('expand'));
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open Jarvis', click: () => ui('expand') }, { label: 'Bubble', click: () => ui('shrink') }, { type: 'separator' }, { label: 'Quit completely', click: () => app.quit() }]));
  globalShortcut.register('CommandOrControl+Shift+J', () => { ui('expand'); send('wake'); });

  // Bring up the OpenJarvis server if it is installed and not already running.
  const j = [path.join(app.getPath('home'), '.local/bin/jarvis'), path.join(app.getPath('home'), '.openjarvis/.venv/Scripts/jarvis.exe')].find(p => fs.existsSync(p));
  if (j && S.provider === 'auto') fetch('http://127.0.0.1:8000/health').catch(() => { const c = spawn(j, ['serve', '--host', '127.0.0.1', '--port', '8000'], { stdio: 'ignore', windowsHide: true }); c.on('error', () => {}); app.on('will-quit', () => c.kill()); });
});
// First launch: start Ollama if it's installed and fetch the AI model, showing progress.
const OLLAMA = 'http://127.0.0.1:11434';
// Hand the graphics memory back at once (Ollama would otherwise hold it for minutes), so games get it.
const freeBrain = () => { if (S.provider !== 'cloud') fetch(OLLAMA + '/api/generate', { method: 'POST', body: JSON.stringify({ model: S.model, keep_alive: 0 }), signal: AbortSignal.timeout(5000) }).catch(() => {}); };
// Loads the model ahead of time so the first answer isn't slow.
const warmBrain = () => { if (S.provider !== 'cloud') fetch(OLLAMA + '/api/generate', { method: 'POST', body: JSON.stringify({ model: S.model }) }).catch(() => {}); };
function setModel(m) { if (m === S.model) return; freeBrain(); S.model = m; save(); send('model', m); prepareBrain().then(warmBrain).catch(e => send('setup', 'Could not download the AI model: ' + e.message)); }
let preparing = null;
const prepareBrain = () => preparing ||= prepareOnce().finally(() => { preparing = null; if (wanted !== S.model) return prepareBrain(); });
let wanted = '', started = null;
async function prepareOnce() {
  wanted = S.model;
  if (S.provider === 'cloud') return send('setup', '');
  const tags = async () => { try { return (await (await fetch(OLLAMA + '/api/tags', { signal: AbortSignal.timeout(2000) })).json()).models.map(m => m.name); } catch { return null; } };
  let have = await tags();
  const L = process.env.LOCALAPPDATA || '', cmd = process.platform === 'darwin' ? ['open', ['-ga', 'Ollama'], '/Applications/Ollama.app'] : [path.join(L, 'Programs/Ollama/ollama.exe'), ['serve'], path.join(L, 'Programs/Ollama/ollama.exe')];
  if (!have && process.platform === 'win32' && !fs.existsSync(cmd[2])) { try { await require('./lib/setup').installOllama(app.getPath('temp'), t => send('setup', t)); } catch (e) { return send('setup', `Setup stopped: ${e.message}. Reopen Jarvis to try again.`); } }
  if (!have && fs.existsSync(cmd[2])) { send('setup', 'Waking up my brain'); const c = started = spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true, windowsHide: true }); c.on('error', () => {}); c.unref(); for (let i = 0; !have && i < 20; i++) { await new Promise(r => setTimeout(r, 1500)); have = await tags(); } }
  if (!have) return send('setup', 'One thing left: install Ollama from ollama.com/download, then reopen Jarvis.');
  if (have.some(n => n === S.model || n === S.model + ':latest')) return send('setup', '');
  const r = await fetch(OLLAMA + '/api/pull', { method: 'POST', body: JSON.stringify({ model: S.model }) }); let buf = '', last = -1; const dec = new TextDecoder();
  for await (const c of r.body) { buf += dec.decode(c, { stream: true }); const ls = buf.split('\n'); buf = ls.pop(); for (const l of ls.filter(Boolean)) { const j = JSON.parse(l); if (j.error) throw new Error(j.error); const p = j.total > 1e8 ? Math.floor((j.completed || 0) / j.total * 100) : -1; if (p !== last && p >= 0) { last = p; send('setup', `Step 2 of 2: downloading my brain: ${p}%`); } if (j.status === 'success') send('setup', ''); } }
}
// Off means off: empty the graphics card and stop anything Jarvis started.
app.on('before-quit', e => {
  if (app.quitting) return; app.quitting = true; e.preventDefault(); win?.hide();
  const free = S.provider === 'cloud' ? null : fetch(OLLAMA + '/api/generate', { method: 'POST', body: JSON.stringify({ model: S.model, keep_alive: 0 }), signal: AbortSignal.timeout(2000) }).catch(() => {});
  Promise.resolve(free).then(() => { if (process.platform === 'win32') try { started?.kill(); } catch {} app.quit(); });
});

const handle = (c, f) => ipcMain.handle(c, async (e, ...a) => { if (!e.senderFrame.url.startsWith('jarvis://app/')) throw new Error('blocked'); return f(...a); });
// ---- voice ----
const out = p => p.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep), jobs = new Map(); let vp, vid = 0, waiting = []; // one sentence at a time, so an interruption can drop the rest
const pump = () => { if (!jobs.size && waiting.length) { const w = waiting.shift(); jobs.set(w.id, w); vp.postMessage(w.msg); } };
function speech(text, voice) {
  if (!fs.existsSync(out(path.join(BASE, 'assets/voices', 'kokoro-multi-lang-v1_0', 'tokens.txt')))) throw new Error('voice not installed');
  if (!vp) { const p = vp = utilityProcess.fork(out(path.join(__dirname, 'lib/voice-worker.js')), [out(path.join(BASE, 'assets/voices')), out(path.join(BASE, 'node_modules'))]);
    p.on('message', m => { const j = jobs.get(m.id); jobs.delete(m.id); m.error ? j?.no(new Error(m.error)) : j?.ok(m); pump(); });
    p.on('exit', () => { if (vp === p) vp = null; for (const j of [...jobs.values(), ...waiting]) j.no(new Error('voice engine stopped')); jobs.clear(); waiting = []; }); }
  return new Promise((ok, no) => { const id = ++vid; waiting.push({ id, ok, no, msg: { id, text: String(text).slice(0, 1000), voice, speed: S.speed } }); pump(); });
}
let elevenTold = 0;
handle('tts', async (text, voice) => {
  if (!voice.startsWith('el:')) return speech(text, voice);
  try { return await eleven.speak(secret.get('eleven'), voice.slice(3), String(text).slice(0, 1000), S.speed); }
  catch (e) { if (Date.now() - elevenTold > 60e3) { elevenTold = Date.now(); send('notice', e.message + '. Using my built-in voice for now.'); } return speech(text, 'daniel'); }
});
handle('eleven:try', (id, text) => eleven.speak(secret.get('eleven'), id, String(text).slice(0, 200)));
handle('eleven:connect', async key => { const k = key || secret.get('eleven'); if (!k) throw new Error('Paste your ElevenLabs API key first'); const v = await eleven.voices(k); if (key) secret.set('eleven', key); S.elevenVoices = v; save(); return pub(); }); handle('tts:cancel', () => { for (const w of waiting) w.ok(null); waiting = []; });
handle('prepare', () => prepareBrain().then(warmBrain).catch(e => send('setup', 'Could not download the AI model: ' + e.message)));
handle('model', m => { if (!['qwen3:8b', 'qwen3.5:4b'].includes(m)) throw new Error('Unknown model'); setModel(m); });
handle('settings', pub);
handle('phrases', () => I.PHRASES);
handle('hear', (free, ph) => { const text = I.combine(free, ph); return { text, ...I.wake(text) }; });
handle('settings:save', ({ key, ...n }) => {
  const swap = (n.model && n.model !== S.model) || (n.provider && n.provider !== S.provider); if (swap) freeBrain();
  for (const k of ['names', 'city', 'faith', 'effect', 'ownOpera', 'music', 'chatty', 'bargeIn', 'updateRepo', 'provider', 'url', 'model', 'operaPath', 'icsUrl', 'spotifyId', 'voice', 'startup', 'idleMinutes']) if (k in n) S[k] = n[k];
  if (key) secret.set('key', key); save(); fixClock().then(() => send('refresh')); if (swap) prepareBrain().catch(e => send('setup', 'Could not download the AI model: ' + e.message)); login(); A.calendar.sync(S.icsUrl).then(() => send('refresh')).catch(e => send('notice', 'Calendar feed: ' + e.message)); return pub();
});
handle('spotify:link', async () => { if (!S.spotifyId) throw new Error('Paste your Spotify client ID and save first'); await A.spotify.link(S.spotifyId, u => shell.openExternal(u)); return pub(); });
// ---- looking after himself ----
const errors = []; let lastCheck = null;
const report = () => ['Jarvis problem report', `Version ${VER}, installed ${app.getVersion()}, ${process.platform} ${require('os').release()}`, `Brain ${S.provider} ${S.model}, voice ${S.voice.startsWith('el:') ? 'ElevenLabs' : S.voice || 'daniel'}, zone ${S.zone || 'PC'}`, `Found: ${JSON.stringify(S.found)}`, ...(lastCheck ? [`Last self-check: fixed ${lastCheck.fixed.join(', ') || 'nothing'}; still broken: ${lastCheck.bad.map(b => `${b.name} (${b.why})`).join('; ') || 'nothing'}`] : []), ...(A.memory.d.wishes.length ? ['Upgrade list:', ...A.memory.d.wishes.map(x => '- ' + x.text)] : []), 'Recent errors:', ...(errors.length ? errors.slice(-15) : ['none'])].join('\n'); // error text only, never what was said
async function repairSelf() {
  const { repair, words } = require('./lib/repair'), wait = ms => new Promise(r => setTimeout(r, ms)), ui = c => win.webContents.executeJavaScript(c);
  lastCheck = await repair([
    { name: 'clock', test: async () => { await fixClock(); return true; } },
    { name: 'brain', test: async () => { if (S.provider === 'cloud') return !!secret.get('key') || 'there is no cloud key in Settings'; const t = await fetch(OLLAMA + '/api/tags', { signal: AbortSignal.timeout(3000) }).then(r => r.json()).catch(() => null); return !t ? "Ollama isn't running" : t.models.some(m => m.name === S.model || m.name === S.model + ':latest') || 'its download has not finished yet'; }, fix: () => Promise.race([prepareBrain(), wait(25000)]) },
    { name: 'voice', test: async () => { if (S.voice.startsWith('el:')) await eleven.voices(secret.get('eleven')); return (await Promise.race([speech('Test.', 'daniel'), wait(15000)]))?.samples?.length > 0 || 'the speech engine did not answer'; }, fix: async () => { vp?.kill(); await wait(800); } },
    { name: 'hearing', test: async () => (await ui('voiceProblem')) || true, fix: async () => { send('relisten'); await wait(9000); } },
    { name: 'link to your apps', test: async () => { if (process.platform !== 'win32') return true; S.found = await require('./lib/find').find(); save(); return !!(S.operaPath || S.found.opera) || "I can't find Opera on this PC"; } },
    { name: 'weather', test: async () => { await require('./lib/weather').weather(S.city); return true; } }
  ]);
  if (lastCheck.bad.length) clipboard.writeText(report()); send('refresh'); return words(lastCheck);
}
async function cleanSelf() {
  const before = await session.defaultSession.getCacheSize(); await session.defaultSession.clearCache(); const old = path.join(app.getPath('temp'), 'OllamaSetup.exe'); let mb = before / 1e6; try { mb += fs.statSync(old).size / 1e6; fs.rmSync(old); } catch {}
  const n = A.memory.tidy(clock.now()); errors.length = 0; return `All tidy. I cleared ${Math.round(mb)} megabytes of leftovers${n ? ` and ${n} finished homework ${n === 1 ? 'item' : 'items'}` : ''}. Everything you taught me is still here.`;
}
handle('open-link', async u => { if (!/^https?:\/\//i.test(String(u))) throw new Error('blocked'); await A.exec({ type: 'web.open', url: String(u) }); });
handle('restart', () => { app.relaunch(); app.quit(); });
handle('checkin', () => A.checkin()); handle('cards', () => A.cards()); handle('stats', () => stats.quick()); handle('events', () => A.calendar.all().filter(e => +new Date(e.end) > Date.now() - 864e5));
handle('greet', async full => { warmBrain(); let t = await A.greeting(full); if (!S.startup && !S.askedStartup && process.platform === 'win32') { S.askedStartup = true; save(); t += ' One question: shall I start with your computer, so I can always hear you say hello?'; A.expecting(async x => { const k = I.parse(x).type; return k === 'yes' ? A.exec({ type: 'startup' }) : k === 'no' ? { say: 'No problem. You can turn it on in Settings.' } : null; }); } return t; }); handle('quit', () => app.quit()); handle('ui', a => ui(a)); handle('hide', () => { win.hide(); freeBrain(); }); handle('stop', () => { for (const r of runs) r.c.abort('stop'); }); handle('is-cut', t => I.CUT.test(I.wake(String(t)).rest.toLowerCase().replace(/[.,!?]/g, '').trim() || 'x'));
// A new sentence replaces talk at once. But a job already under way carries on quietly, and he reports back when it's done.
const runs = new Set(); let now = null;
handle('say', async (text, history) => {
  for (const r of runs) if (r.c.signal.task) r.quiet = true; else r.c.abort('newer');
  const r = now = { c: new AbortController(), quiet: false }; runs.add(r); const c = r.c;
  try { const out = await A.handle(String(text).slice(0, 4000), history, d => { if (r === now && !r.quiet) send('delta', d); }, c.signal); if (r.quiet && out.say) send('done', out.say); return out; }
  catch (e) { if (!c.signal.aborted) errors.push(`${new Date(clock.now()).toLocaleTimeString()} ${I.parse(String(text)).type}: ${String(e.message).slice(0, 200)}`); if (c.signal.aborted) return { say: '', stopped: true }; const m = `Sorry, ${e.message}.`.replace(/\.\.$/, '.'); if (r.quiet) send('done', m); return { say: m, error: true }; }
  finally { runs.delete(r); }
});
