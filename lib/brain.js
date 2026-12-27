// Talks to OpenJarvis, Ollama, or any OpenAI-compatible API, and lets the model use Jarvis's tools.
const T = (name, description, props = {}, required = Object.keys(props)) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties: Object.fromEntries(Object.entries(props).map(([k, d]) => [k, { type: 'string', description: d }])), required } } });
const TOOLS = [
  T('open_app', 'Open an installed desktop app', { name: 'App name' }), T('open_website', 'Open a website in Opera', { url: 'Address' }),
  T('web_search', 'Search the web or YouTube in Opera', { query: 'Search words', site: 'google or youtube' }, ['query']),
  T('read_page', 'Read the text of the page open in Opera'), T('click', 'Click something in Opera or in another open app', { label: 'Visible text of the button or link', app: 'App name; leave out for Opera' }, ['label']),
  T('type_in_page', 'Type into a box on the page open in Opera', { text: 'What to type', field: 'Name of the box' }),
  T('window', 'Move or size an open app window', { app: 'App name', position: 'left, right, top, bottom, center, max, min or other (other screen)' }), T('browser_tab', 'Control Opera tabs', { action: 'new, next, previous, refresh, back or forward' }), T('scroll', 'Scroll the page in Opera', { direction: 'up or down' }),
  T('play_song', 'Play music', { query: 'Song and artist', app: 'spotify or ytmusic; leave out for their usual one' }, ['query']), T('music_control', 'Control music', { action: 'play, pause, next or previous' }),
  T('get_calendar', "List the user's events", { day: 'Such as today or friday' }), T('add_event', 'Add a calendar event', { text: 'Title with date and time' }),
  T('add_homework', 'Save a homework assignment', { text: 'What it is and when it is due' }), T('list_homework', 'List saved homework'), T('finish_homework', 'Mark homework finished', { title: 'Which one' }), T('remember', 'Permanently remember a fact about the user, or a way they want you to behave', { text: 'The fact or rule' }), T('computer_stats', 'Live figures for this computer: processor, memory, graphics, disk'),
  T('discord', 'Work Discord', { action: 'look (see where they are, servers, channels, unread and recent messages), read, search, open, scan (show a picture from the chat large), learn (map the server), type (draft a message, not sent), mute, deafen, leave or join_voice', name: 'Channel or person', category: 'Channel category', server: 'Server', text: 'What to search for, which scan, or what to type' }, ['action']),
  T('look_up', 'Search the web and read articles, research papers and current news, with links. Use it for facts you are not sure of, anything recent, or when they want sources', { query: 'Topic, as search words', kind: 'papers, news or all' }, ['query']),
  T('scan_view', 'Control the scan that is open on screen', { action: 'find (zoom to a word), zoom_in, zoom_out, whole, left, right, up, down, next, read or close', word: 'The word to zoom to' }, ['action']),
  T('change_yourself', 'Change your own voice speed, volume, colour, bubble size, talkativeness, voice or city', { request: 'One short command, such as: talk slower, talk louder, make your globe red, ask me fewer questions, change my city to Austin, Texas' }), T('add_rule', 'Permanently change how you behave', { rule: 'What to do differently from now on' }), T('request_upgrade', 'Put a feature you do not have on the upgrade list', { feature: 'What is missing' }),
  T('get_weather', 'Get the weather', { place: 'City; leave out for here' }, []), T('draft_discord', 'Type a Discord message without sending it', { to: 'Person or channel', text: 'Message' })
];
const toIntent = (n, a) => ({
  open_app: () => ({ type: 'app.open', name: a.name }), open_website: () => ({ type: 'web.open', url: a.url }), web_search: () => ({ type: 'web.search', site: a.site === 'youtube' ? 'youtube' : 'google', query: a.query }),
  read_page: () => ({ type: 'web.read', raw: true }), click: () => ({ type: 'web.click', label: a.label, app: (a.app || 'opera').toLowerCase() }), type_in_page: () => ({ type: 'web.type', text: a.text, field: a.field, app: 'opera' }),
  window: () => ({ type: 'win', app: a.app, op: ['left', 'right', 'top', 'bottom', 'center', 'max', 'min', 'other'].includes(a.position) ? a.position : 'max' }), browser_tab: () => ({ type: 'web.tab', action: ['new', 'next', 'previous', 'refresh', 'back', 'forward'].includes(a.action) ? a.action : 'refresh' }), add_homework: () => ({ type: 'work.add', text: a.text }), list_homework: () => ({ type: 'work.list' }), finish_homework: () => ({ type: 'work.done', query: a.title }), remember: () => ({ type: 'learn.fact', text: a.text }), computer_stats: () => ({ type: 'stats' }), scroll: () => ({ type: 'web.scroll', app: 'opera', dir: a.direction === 'up' ? 'up' : 'down' }),
  play_song: () => ({ type: 'music.play', query: a.query, app: ['spotify', 'ytmusic'].includes(a.app) ? a.app : undefined }), look_up: () => ({ type: 'sources', query: String(a.query || ''), kind: ['papers', 'news'].includes(a.kind) ? a.kind : 'all' }), scan_view: () => a.action === 'find' ? { type: 'scan.find', word: String(a.word || '') } : ['next', 'read', 'close'].includes(a.action) ? { type: 'scan.' + a.action } : { type: 'scan.do', op: { zoom_in: 'in', zoom_out: 'out' }[a.action] || (['whole', 'left', 'right', 'up', 'down'].includes(a.action) ? a.action : 'whole'), by: 1 },
  discord: () => a.action === 'learn' ? { type: 'discord.learn' } : a.action === 'scan' ? { type: 'discord.scan', query: a.text || undefined, name: a.name || undefined, cat: a.category || undefined, server: a.server || undefined } : a.action === 'open' && (a.server || a.category) ? { type: 'discord.go', kind: a.name ? 'channel' : a.category ? 'category' : 'server', name: a.name || undefined, cat: a.category || undefined, server: a.server || undefined } : a.action === 'read' || a.action === 'look' ? { type: 'discord.read', raw: true, name: a.name || undefined } : a.action === 'search' ? { type: 'discord.search', query: String(a.text || a.name || '') } : a.action === 'type' ? { type: 'discord.write', text: String(a.text || ''), name: a.name || undefined } : ['mute', 'deafen', 'leave'].includes(a.action) ? { type: 'discord.act', action: a.action } : { type: 'discord.go', name: String(a.name || ''), kind: a.action === 'join_voice' ? 'voice' : '' }, music_control: () => ({ type: 'music', action: ['play', 'pause', 'next', 'previous'].includes(a.action) ? a.action : 'pause' }),
  get_calendar: () => ({ type: 'cal.list', text: a.day || 'today' }), add_event: () => ({ type: 'cal.add', text: a.text }), change_yourself: () => ({ type: 'change', text: String(a.request || '') }), add_rule: () => ({ type: 'learn.rule', text: String(a.rule || '') }), request_upgrade: () => ({ type: 'wish', text: String(a.feature || '') }), get_weather: () => ({ type: 'weather', place: a.place }), draft_discord: () => ({ type: 'discord.draft', to: a.to, text: a.text })
}[n]?.());

// Quick answers skip the model's thinking step; sums and puzzles need it.
const needsThought = q => (q.match(/\d+(?:[.:]\d+)?|\b(?:two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety|hundred|thousand|half|percent)\b/gi) || []).length >= 2 && /\b(how|what|when|which|if|calculate|work out|solve)\b/i.test(q) || /\b(calculate|solve|work out|step by step|think (?:hard|carefully)|puzzle|riddle|prove|pros and cons)\b/i.test(q);
async function endpoint(s) {
  if (s.provider === 'cloud') return { url: s.url.replace(/\/+$/, ''), model: s.model, key: s.key };
  const alive = async u => { try { return (await fetch(u, { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; } };
  if (s.provider !== 'ollama' && await alive('http://127.0.0.1:8000/health')) return { url: 'http://127.0.0.1:8000/v1', model: s.model };
  if (await alive('http://127.0.0.1:11434/api/tags')) return { url: 'http://127.0.0.1:11434/v1', model: s.model, extra: { reasoning_effort: 'none' } };
  throw new Error("My AI model isn't running. Start OpenJarvis or Ollama, or add a cloud key in Settings");
}
async function chat({ tools = true, only, settings, messages, onText, exec, signal }) {
  const ep = await endpoint(settings), msgs = [...messages]; let full = '', pushed = false; const q = messages.at(-1)?.content || ''; if (ep.extra && q.length < 1500 && needsThought(q)) ep.extra = { reasoning_effort: 'medium' };
  for (let round = 0; round < 6; round++) {
    const r = await fetch(ep.url + '/chat/completions', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...(ep.key && { Authorization: 'Bearer ' + ep.key }) }, body: JSON.stringify({ model: ep.model, messages: msgs, ...(tools && { tools: only ? TOOLS.filter(t => only.includes(t.function.name)) : TOOLS }), stream: true, ...ep.extra }) });
    if (!r.ok) throw new Error(`The AI model returned an error (${r.status}): ${(await r.text()).slice(0, 200)}`);
    let buf = '', text = ''; const calls = [], dec = new TextDecoder();
    const line = l => { if (!l.startsWith('data:')) return; const d = l.slice(5).trim(); if (!d || d === '[DONE]') return;
      const j = JSON.parse(d); if (j.error) throw new Error(j.error.message || String(j.error)); const x = j.choices?.[0]?.delta; if (!x) return;
      if (x.content) { if (signal) signal.task = false; text += x.content; onText(x.content); }
      for (const c of x.tool_calls || []) { const k = calls[c.index ?? calls.length] ??= { id: '', type: 'function', function: { name: '', arguments: '' } }; if (c.id) k.id = c.id; if (c.function?.name) k.function.name = c.function.name; if (c.function?.arguments) k.function.arguments += c.function.arguments; } };
    for await (const chunk of r.body) { buf += dec.decode(chunk, { stream: true }); const ls = buf.split('\n'); buf = ls.pop(); ls.forEach(line); }
    if (buf) line(buf);
    full += text; const list = calls.filter(Boolean); if (!list.length) {
      // Promising to do something isn't doing it: hold him to it, once.
      if (tools && only && !pushed && /\b(?:let me|i'll|i will|i'm going to|one moment)\b(?! know)[^.!?]*[.!]?\s*$/i.test(text)) { pushed = true; msgs.push({ role: 'assistant', content: text }, { role: 'user', content: 'Yes, do it now with your tool, then tell me what you found.' }); full += ' '; onText(' '); continue; }
      return full; }
    list.forEach((c, i) => c.id ||= `call_${round}_${i}`);
    msgs.push({ role: 'assistant', content: text || null, tool_calls: list });
    for (const c of list) {
      let out; try { const it = toIntent(c.function.name, JSON.parse(c.function.arguments || '{}')); if (!it) throw new Error('Unknown tool'); if (signal) signal.task = true; const res = await exec(it);
        if (res.confirm) { onText((full ? ' ' : '') + res.say); return full + ' ' + res.say; } out = res.data || res.say; } catch (e) { out = 'Failed: ' + e.message; }
      msgs.push({ role: 'tool', tool_call_id: c.id, content: String(out) });
    }
    if (text) { full += ' '; onText(' '); }
  }
  return full || 'I got stuck on that one.';
}
module.exports = { needsThought, chat, TOOLS, toIntent };
