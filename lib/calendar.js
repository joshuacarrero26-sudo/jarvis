// Local calendar stored as JSON, plus optional read-only feed (Google/Outlook "secret iCal address").
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const chrono = require('chrono-node');
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
// Speech gives "three thirty p m"; the date parser wants "3:30 pm".
function digits(s) {
  return s.replace(/\b([ap])\.? m\b\.?/gi, '$1m')
    .replace(new RegExp(`\\b(${Object.keys(NUM).join('|')})\\b(?: (fifteen|thirty|forty five))?(?=\\s*(?:am|pm|o'?clock|$)| (?:in the|tonight|tomorrow|today|on))`, 'gi'),
      (_, h, m) => NUM[h.toLowerCase()] + (m ? ':' + { fifteen: 15, thirty: 30, 'forty five': 45 }[m.toLowerCase()] : ''))
    .replace(/\bin (one|two|three|four|five|six|seven|eight|nine|ten) (minutes?|hours?|days?|weeks?)/gi, (_, n, u) => `in ${NUM[n.toLowerCase()]} ${u}`);
}
const dayKey = d => { d = new Date(d); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

class Calendar {
  constructor(dir) { this.file = path.join(dir, 'calendar.json'); this.events = []; this.feed = [];
    try { this.events = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { fs.copyFileSync(this.file, this.file + '.bad'); } } }
  save() { fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.events, null, 1)); fs.renameSync(this.file + '.tmp', this.file); }
  parseWhen(text, now = new Date()) { return chrono.parse(digits(text), now, { forwardDate: true })[0] || null; }
  addText(text, now = new Date()) {
    const t = digits(text), r = chrono.parse(t, now, { forwardDate: true })[0];
    if (!r) return null;
    let title = (t.slice(0, r.index) + ' ' + t.slice(r.index + r.text.length)).replace(/\s+/g, ' ').trim()
      .replace(/^(?:an?|the)\s+/i, '').replace(/^(?:event|appointment) (?:called|for|named)\s+/i, '').replace(/\s+(?:at|on|for|to)$/i, '').trim() || 'Event';
    return this.add(title[0].toUpperCase() + title.slice(1), r.start.date(), r.end && r.end.date(), !r.start.isCertain('hour') && !/\bin \d/.test(r.text));
  }
  add(title, start, end, allDay = false) {
    const e = { id: crypto.randomUUID(), title, start: new Date(start).toISOString(), end: new Date(end || +new Date(start) + 36e5).toISOString(), allDay };
    this.events.push(e); this.save(); return e;
  }
  find(q) { const w = q.toLowerCase().replace(/^(?:my|the)\s+/, ''); return this.events.filter(e => e.title.toLowerCase().includes(w) && +new Date(e.end) > Date.now() - 864e5); }
  remove(id) { this.events = this.events.filter(e => e.id !== id); this.save(); }
  on(date) { return this.all().filter(e => dayKey(e.start) === dayKey(date)); }
  all() { return [...this.events, ...this.feed].sort((a, b) => new Date(a.start) - new Date(b.start)); }
  next(now = Date.now()) { return this.all().find(e => +new Date(e.start) > now); }
  async sync(url) {
    if (!url) { this.feed = []; return; }
    const r = await fetch(url.replace(/^webcal:/, 'https:'), { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('Calendar feed returned ' + r.status);
    this.feed = Calendar.fromICS(await r.text());
  }
  static fromICS(txt, now = Date.now()) {
    const data = require('node-ical').sync.parseICS(txt), out = [], from = new Date(now - 864e5), to = new Date(now + 60 * 864e5);
    for (const e of Object.values(data)) {
      if (e.type !== 'VEVENT' || !e.start) continue;
      const len = (e.end || e.start) - e.start, title = String(e.summary?.val || e.summary || 'Busy');
      const push = s => out.push({ id: e.uid + +s, title, start: new Date(s).toISOString(), end: new Date(+s + len).toISOString(), allDay: e.datetype === 'date', feed: true });
      if (e.rrule) {
        const skip = new Set(Object.values(e.exdate || {}).map(d => +d)), moved = Object.values(e.recurrences || {});
        for (const s of e.rrule.between(from, to, true)) if (!skip.has(+s) && !moved.some(m => +m.recurrenceid === +s)) push(s);
        for (const m of moved) if (m.start >= from && m.start <= to) push(m.start);
      } else if (e.start >= from && e.start <= to) push(e.start);
    }
    return out;
  }
}
module.exports = { Calendar, digits };
