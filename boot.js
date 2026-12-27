// Starts Jarvis from the newest copy of his code: the one he was installed with, or an update he fetched himself.
// An update that fails to get going twice is dropped, and the last good copy runs instead.
const { app } = require('electron'), path = require('path'), fs = require('fs'), Module = require('module');
if (process.env.JARVIS_DATA) app.setPath('userData', process.env.JARVIS_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  const { newer } = require('./lib/update'), dir = path.join(app.getPath('userData'), 'code'), note = path.join(dir, 'state.json');
  let st = { tries: {}, good: [] }; try { st = { ...st, ...JSON.parse(fs.readFileSync(note, 'utf8')) }; } catch {}
  const save = () => { try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(note, JSON.stringify(st)); } catch {} };
  global.JARVIS = { base: __dirname, healthy: v => { if (!st.good.includes(v)) st.good = [...st.good, v].slice(-5); delete st.tries[v]; save(); } };
  process.env.NODE_PATH = path.join(__dirname, 'node_modules'); Module._initPaths(); // updates carry code only; libraries stay here
  let list = []; try { list = fs.readdirSync(dir).filter(v => /^\d+\.\d+\.\d+$/.test(v) && newer(v, app.getVersion()) && fs.existsSync(path.join(dir, v, 'main.js'))).sort((a, b) => newer(a, b) ? -1 : 1); } catch {}
  const pick = list.find(v => st.good.includes(v) || (st.tries[v] || 0) < 2);
  if (pick && !st.good.includes(pick)) { st.tries[pick] = (st.tries[pick] || 0) + 1; save(); }
  try { require(pick ? path.join(dir, pick, 'main.js') : './main.js'); }
  catch (e) { console.error('start', e); if (!pick) throw e; st.tries[pick] = 9; st.good = st.good.filter(v => v !== pick); save(); app.relaunch(); app.exit(1); }
}
