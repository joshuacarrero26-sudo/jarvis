// What Jarvis knows about the person's Discord: which servers, categories and channels exist. Names only, kept on this PC; messages are never stored.
const plain = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const label = s => String(s).replace(/^(?:(?:unread|\d+ (?:unread )?mentions?|\d+ new messages?),?\s*)+/i, '').replace(/\s*\((?:category|(?:text|voice|announcement|forum|stage|limited|private|active|locked)[^)]*)\).*$/i, '').replace(/,\s*\d+ (?:unread )?mentions?$/i, '').trim();
const near = (a, b) => { const g = s => { const o = []; const t = ` ${s} `; for (let i = 0; i < t.length - 1; i++) o.push(t.slice(i, i + 2)); return o; }, x = g(a), y = g(b), n = x.length + y.length; let hit = 0; for (const k of x) { const i = y.indexOf(k); if (i >= 0) { hit++; y.splice(i, 1); } } return 2 * hit / n; };
// Best matches for a spoken name. Speech never carries the emoji and dashes people put in channel names.
function match(items, want, name = x => x.name) {
  const w = plain(want), sq = s => s.replace(/ /g, ''), num = s => s.replace(/\bone\b/g, '1').replace(/\btwo\b/g, '2').replace(/\bthree\b/g, '3').replace(/\bfour\b/g, '4').replace(/\bfive\b/g, '5'); if (!w) return [];
  const scored = items.map(x => { const n = plain(name(x)); return { x, s: !n ? 0 : sq(num(n)) === sq(num(w)) ? 4 : ` ${n} `.includes(` ${w} `) ? 3 : w.split(' ').every(k => n.includes(k)) ? 2.5 : near(n, w) >= .6 ? 1 + near(n, w) : 0 }; }).filter(o => o.s), top = Math.max(0, ...scored.map(o => o.s));
  return scored.filter(o => o.s === top).map(o => o.x);
}
// The channel panel in screen order -> [{ name, raw, cat, kind }]
function channels(tree, known = []) {
  let cat = null; const out = [];
  for (const raw of tree) { const name = label(raw); if (/\(category\)/i.test(raw)) { cat = name; out.push({ name, raw, kind: 'category' }); continue; }
    const kind = /\((?:[^)]*)voice|\(stage/i.test(raw) ? 'voice' : 'text'; out.push({ name, raw, kind, cat: cat ?? known.find(k => k.name === name && k.kind === kind)?.cat ?? '' }); }
  return out;
}
const id = c => `${c.kind}|${c.cat || ''}|${c.name}`;
function merge(old, seen) { const have = new Set(old.map(id)), out = [...old]; let at = -1; for (const c of seen) { const i = out.findIndex(o => id(o) === id(c)); if (i >= 0) at = i; else if (!have.has(id(c))) { out.splice(at < 0 ? out.length : at + 1, 0, { name: c.name, kind: c.kind, ...(c.kind !== 'category' && { cat: c.cat }) }); at = at < 0 ? out.length - 1 : at + 1; } } return out.slice(0, 400); }
// "my school server, the biology category, notes channel" -> { server, cat, name }
function places(body) {
  let rest = ` ${body.replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim()} `; const out = {}, key = { server: 'server', category: 'cat', channel: 'name' };
  rest = rest.replace(/ (?:the |my |our )?(server|category|channel) (?:called|named) ((?:(?!(?: in | on | under | inside | and | then )).)+?)(?= (?:in|on|under|inside|and|then) | $)/gi, (_, k, n) => { out[key[k.toLowerCase()]] = n.trim(); return ' '; });
  rest = rest.replace(/ (?:(?:and|then|in|on|under|inside|of|to|from|go|go to|open|the|my|our|that|this|discord) )*((?:(?! (?:server|category|channel) ).)*?) ?(?:discord )?(server|category|channel)(?= )/gi, (_, n, k) => { n = n.trim(); k = key[k.toLowerCase()]; if (n) out[k] = n; else if (k === 'server') out.mine = true; else if (!out[k]) out.which = k; return ''; });
  return rest.replace(/\b(?:and|then|please|for me|in|on|discord|the|my|in it)\b/gi, '').trim() || (!out.server && !out.cat && !out.name && !out.mine && !out.which) ? null : out;
}
module.exports = { plain, label, match, channels, merge, places };
