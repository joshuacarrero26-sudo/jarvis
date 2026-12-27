// Searches the web like a research assistant: finds articles, reads them, and keeps their links. Also published research (Crossref) and news. Links always come from the search, never from the AI's memory.
const strip = s => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } };
const NEWS = /\b(?:news|latest|recent(?:ly)?|today|this (?:week|month|year)|happening|right now|current(?:ly)?|update on)\b/i;
async function get(url, ms, f) { const r = await f(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'JarvisDesktop/1.0' } }); if (!r.ok) throw new Error('no answer'); return r; }
const SKIP = /(^|\.)(wikipedia|wikimedia|wikiwand|pinterest|facebook|instagram|tiktok|quora)\.\w+$/i, host = u => new URL(u).hostname.replace(/^www\./, '');
// An ordinary public web address: never this computer or the home network.
const open = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !x.port && !x.username && /\.[a-z]{2,}$/i.test(x.hostname) && !/\.(local|lan|internal|home|corp|localhost)$/i.test(x.hostname); } catch { return false; } };
const item = (i, t) => strip(i.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1]);
async function bing(q, ms, f) { const x = await (await get('https://www.bing.com/search?' + new URLSearchParams({ q, format: 'rss', count: 12 }), ms, f)).text(); return [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, i]) => ({ title: item(i, 'title'), url: item(i, 'link'), text: item(i, 'description') })); }
async function duck(q, ms, f) {
  const x = await (await get('https://html.duckduckgo.com/html/?' + new URLSearchParams({ q }), ms, f)).text();
  return x.split(/class="[^"]*result__body/).slice(1).map(r => { const m = r.match(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/); if (!m) return null; const h = strip(m[1]); let u = h; try { const x = new URL(h, 'https://duckduckgo.com'); u = x.searchParams.get('uddg') || x.href; } catch {} return { title: strip(m[2]), url: u, text: strip(r.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/)?.[1]) }; }).filter(Boolean);
}
// Articles from across the web, one per site so the answer isn't leaning on a single voice.
async function web(q, n, ms, f) {
  const tidy = l => { const seen = new Set(); return l.filter(x => x.title && open(x.url) && !SKIP.test(new URL(x.url).hostname) && !/(^|\.)(bing|duckduckgo)\.com$/.test(new URL(x.url).hostname) && !seen.has(host(x.url)) && seen.add(host(x.url))).map(x => ({ ...x, site: host(x.url) })); };
  let err; for (const engine of [bing, duck]) try { const r = tidy(await engine(q, ms, f)); if (related(r, q).length) return related(r, q).slice(0, n); } catch (e) { err = e; } if (err) throw err; return [];
}
// The readable part of an article: the paragraphs that talk about the question.
function article(html, q) {
  const h = html.replace(/<(script|style|nav|header|footer|aside|form|svg|noscript|figure)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' '), body = h.match(/<article\b[\s\S]*?<\/article>/i)?.[0] || h.match(/<main\b[\s\S]*?<\/main>/i)?.[0] || h;
  const p = [...body.matchAll(/<(p|li|h2)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => strip(m[2])).filter(t => t.length > 60 && !/cookie|subscribe|newsletter|sign up|all rights reserved/i.test(t)), w = keys(q), score = t => w.filter(k => t.toLowerCase().includes(k)).length;
  const best = p.map((t, i) => ({ t: t.slice(0, 700), i, s: score(t) + (i < 3 ? 1 : 0) })).sort((a, b) => b.s - a.s || a.i - b.i); const out = []; let n = 0; for (const x of best) { if (n + x.t.length > 1500) break; out.push(x); n += x.t.length; } return out.sort((a, b) => a.i - b.i).map(x => x.t).join(' ');
}
async function readUp(s, q, ms, f) {
  try { const r = await f(s.url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) JarvisDesktop/1.0', Accept: 'text/html' } }); if (!r.ok || (r.url && !open(r.url)) || !/html/.test(r.headers.get('content-type') || '')) return s;
    let t = '', n = 0; const d = new TextDecoder(); for await (const c of r.body) { t += d.decode(c, { stream: true }); if ((n += c.length) > 1.5e6) break; } const a = article(t, q); return a.length > s.text.length ? { ...s, text: a, read: true } : s; } catch { return s; }
}
async function papers(q, n, ms, f) {
  const j = await (await get('https://api.crossref.org/works?' + new URLSearchParams({ query: q, rows: n, filter: 'type:journal-article,has-abstract:true', select: 'title,URL,issued,container-title,abstract,author' }), ms, f)).json();
  return (j.message?.items || []).map(p => ({ title: strip(p.title?.[0]), site: [strip(p['container-title']?.[0]) || 'Research paper', p.issued?.['date-parts']?.[0]?.[0]].filter(Boolean).join(', '), url: p.URL, text: strip(p.abstract).slice(0, 700) })).filter(x => x.title);
}
async function news(q, n, ms, f) {
  const x = await (await get('https://news.google.com/rss/search?' + new URLSearchParams({ q, hl: 'en-US', gl: 'US', ceid: 'US:en' }), ms, f)).text(), tag = (i, t) => strip(i.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1]);
  return [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, n).map(([, i]) => { const s = tag(i, 'source'), d = new Date(tag(i, 'pubDate')); return { title: tag(i, 'title').replace(new RegExp(` - ${s.replace(/[^\w ]/g, '.')}$`), ''), site: [s, isNaN(d) ? '' : d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })].filter(Boolean).join(', '), url: tag(i, 'link'), text: '' }; });
}
async function find(query, { kind = '', ms = 5000, get: f = fetch, tell = () => {} } = {}) {
  const q = query.slice(0, 160), bare = q.replace(NEWS, '').trim() || q; tell(kind === 'papers' ? 'Searching published research' : 'Searching the web');
  const jobs = kind === 'papers' ? [papers(q, 5, ms, f), web(q + ' research', 2, ms, f)] : kind === 'news' || (kind !== 'all' && NEWS.test(q)) ? [web(q, 4, ms, f), news(bare, 3, ms, f)] : kind === 'all' ? [web(q, 5, ms, f), papers(q, 1, ms, f)] : [web(q, 5, ms, f)];
  const all = await Promise.allSettled(jobs); if (all.every(r => r.status === 'rejected')) throw new Error("I couldn't reach the web. Check your internet");
  const seen = new Set(), list = all.flatMap(r => r.value || []).map(s => ({ ...s, url: safe(s.url) })).filter(s => s.url && !seen.has(s.url) && seen.add(s.url)), top = list.filter(s => s.site === host(s.url)).slice(0, 4);
  if (top.length) tell(`Reading ${top.slice(0, 3).map(s => s.site).join(', ')}`); return Promise.all(list.map(s => top.includes(s) ? readUp(s, q, ms, f) : s));
}
// Is this a question worth looking up? Returns what to search for, or null for small talk, personal things and sums.
function topic(text) {
  const t = text.replace(/[.?!]+$/, '').replace(/^(?:(?:hey|so|okay|ok|well|jarvis|please|can you|could you|do you know|i was wondering)[, ]+)+/i, '').trim(); let m;
  if (t.split(' ').length > 24) return null; const own = /\b(?:you|your|yourself|my|me|mine|i|i'm|we|us|our|he|she|it|they|this|that|these|those|here|homework|discord|calendar)\b/i;
  if ((m = t.match(/^(?:i (?:need|want|would like|wanna) to (?:know|learn|hear)|tell me|teach me|fill me in|give me (?:some |the )?(?:info|information|facts|details|a rundown|a summary|an overview))(?: (?:more|everything|something|all|a (?:bit|little)|some stuff))? (?:about|on|of) (.+)$/i)) || (m = t.match(/^(?:explain|describe|define)(?: to me)? (.+)$/i)) || (m = t.match(/^(?:what do you know|what can you tell me) about (.+)$/i))) return own.test(m[1]) ? null : m[1];
  if ((m = t.match(/^(?:search(?: the web| online)?(?: for)?|look up|google) (.+)$/i)) && !own.test(m[1])) return m[1];
  if ((m = t.match(/^how (?:do|can|should|would) (?:i|you|we) (.+)$/i)) && !own.test(m[1]) && !/^(?:open|close|play|turn|work|feel|do)\b/i.test(m[1])) return 'how to ' + m[1];
  if ((m = t.match(/^(?:who|what|where)(?:'s| is| are| was| were) (.+)$/i)) || /^(?:who|when|where|why|how) (?:did|do|does|was|were|is|are|invented|discovered|wrote|won|made|created|started|many|long|old|big|far|tall)\b/i.test(t) || /^what (?:happened|caused|causes|does|did)\b/i.test(t)) return own.test(t) || /\d\s*[-+*x×/÷%]\s*\d|\b(?:percent|times|plus|minus|divided)\b/i.test(t) || t.split(' ').length < 3 ? null : m ? m[1] : t;
  if (NEWS.test(t) && /^(?:what|any|give|show|latest|news)/i.test(t) && !own.test(t)) return t; return null;
}
// Keep only results that share a real word with the question.
const keys = q => (q.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !/^(the|and|for|what|who|why|how|when|where|did|does|was|were|are|best|about|with|from|that|this|can|you|not|its|has|have)$/.test(w)).map(w => w.length > 4 ? w.replace(/s$/, '') : w);
const related = (list, q) => { const w = keys(q); return w.length ? list.filter(s => w.some(k => (s.title + ' ' + s.text).toLowerCase().includes(k))) : list; };
const brief = list => list.map((s, i) => `${i + 1}. ${s.title} (${s.site})${s.text ? `: ${s.text}` : ''}`).join('\n');
module.exports = { find, article, topic, related, brief, NEWS };
