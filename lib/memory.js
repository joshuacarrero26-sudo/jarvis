// What Jarvis has learned about his person, kept on this computer: facts, standing rules, taught commands, daily routines, and homework.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const norm = s => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const key = d => { d = new Date(d); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const words = s => norm(s).split(' ').filter(w => w.length > 2 && !/^(the|and|for|that|this|you|your|about|homework|assignment)$/.test(w));
class Memory {
  constructor(dir) { this.file = path.join(dir, 'memory.json'); this.d = { facts: [], rules: [], commands: [], routines: [], homework: [], wishes: [], discord: { servers: {}, home: '' } };
    try { this.d = { ...this.d, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) }; } catch (e) { if (e.code !== 'ENOENT') try { fs.copyFileSync(this.file, this.file + '.bad'); } catch {} } }
  save() { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.d, null, 1), { mode: 0o600 }); fs.renameSync(this.file + '.tmp', this.file); }
  note(kind, text) { text = text.trim().slice(0, 300); const l = this.d[kind]; if (!l.some(x => norm(x.text) === norm(text))) l.push({ id: crypto.randomUUID(), text }); if (l.length > 60) l.shift(); this.save(); }
  learnServer(name, chans) { const d = this.d.discord ||= { servers: {}, home: '' }; name = name.slice(0, 80); if (JSON.stringify(d.servers[name]) === JSON.stringify(chans)) return; delete d.servers[name]; d.servers[name] = chans; const k = Object.keys(d.servers); if (k.length > 40) delete d.servers[k[0]]; this.save(); }
  topic(text, at) { (this.d.topics ||= []).push({ text: text.slice(0, 120), at }); if (this.d.topics.length > 12) this.d.topics.shift(); this.save(); }
  teach(phrase, steps) { const p = norm(phrase); this.d.commands = this.d.commands.filter(c => c.phrase !== p); this.d.commands.push({ id: crypto.randomUUID(), phrase: p, text: `When you say ${p}: ${steps}`, steps }); this.save(); }
  command(text) { const p = norm(text); return this.d.commands.find(c => c.phrase === p); }
  routine(at, days, steps) { this.d.routines.push({ id: crypto.randomUUID(), at, days, steps, last: '', text: `At ${at}: ${steps}` }); this.save(); }
  dueRoutines(now) { const d = new Date(now), m = d.getHours() * 60 + d.getMinutes(), k = key(d), out = this.d.routines.filter(r => { const [h, n] = r.at.split(':'), late = m - (h * 60 + +n); return r.days.includes(d.getDay()) && late >= 0 && late < 10 && r.last !== k; }); if (out.length) { out.forEach(r => { r.last = k; }); this.save(); } return out; }
  find(q) { const w = words(q); if (!w.length) return null; for (const kind of ['commands', 'routines', 'rules', 'facts']) for (const x of this.d[kind]) { const t = norm(x.text); if (w.every(k => t.includes(k))) return { kind, x }; } return null; }
  drop({ kind, x }) { this.d[kind] = this.d[kind].filter(y => y.id !== x.id); this.save(); }
  // homework
  addWork(title, due) { const h = { id: crypto.randomUUID(), title, due: due ? key(due) : null, done: false, told: {} }; this.d.homework.push(h); this.save(); return h; }
  setDue(id, due) { const h = this.d.homework.find(x => x.id === id); if (h) { h.due = key(due); this.save(); } return h; }
  open() { return this.d.homework.filter(h => !h.done).sort((a, b) => (a.due ? +this.date(a) : 9e15) - (b.due ? +this.date(b) : 9e15)); }
  date(h) { const [y, m, d] = h.due.split('-'); return new Date(y, m - 1, d); }
  days(h, now) { const n = new Date(now); return h.due ? Math.round((this.date(h) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5) : null; }
  finish(q) { const w = words(q), l = this.open(), h = w.length ? l.find(x => w.every(k => norm(x.title).includes(k))) : l.length === 1 ? l[0] : null; if (h) { h.done = true; this.save(); } return h; }
  tidy(now) { const n = this.d.homework.length; this.d.homework = this.d.homework.filter(h => !h.done || !h.due || now - this.date(h) < 14 * 864e5); if (n !== this.d.homework.length) this.save(); return n - this.d.homework.length; }
  // One nudge the evening before, and two on the day.
  nudges(now) { const h = new Date(now).getHours(), out = []; for (const x of this.open()) { const d = this.days(x, now), slot = d === 1 && h >= 18 ? 'before' : d === 0 && h >= 19 ? 'late' : d === 0 && h >= 15 ? 'today' : null; if (slot && !x.told[slot]) { x.told[slot] = 1; if (slot === 'late') x.told.today = 1; out.push({ x, d }); } } if (out.length) this.save(); return out; }
}
module.exports = { Memory, norm };
