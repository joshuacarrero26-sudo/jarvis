// Turns what was said or typed into a command. Pure functions, no side effects.
const NAME = '(?:jarvis|jervis|jarvis\'s|travis|buddy)';
const GREET = "(?:hey|hello|hi|yo|okay|ok|what'?s up|what is up|sup)";
const OPENERS = '(?:open(?: up)?|wake up|come in|come on in|welcome(?: back)?|good (?:morning|afternoon|evening))';
const WAKE = new RegExp(`^(?:(?:${GREET}[\\s,]+)*${OPENERS}[\\s,]+${NAME}|(?:${GREET}[\\s,]+)+${NAME}|jarvis|jervis)\\b[\\s,.!?]*`, 'i');
const TAIL = `(?:\\s+(?:${NAME}|man|sir))?`;
const SLEEP = new RegExp(`^(?:(?:ok(?:ay)?|alright|all right|well|right|thanks|thank you)\\s+)*(?:${NAME}\\s+)?(?:(?:good\\s?)?bye(?:[\\s-]+bye)?|i'?m shutting off|shut off|shut down|let'?s go|(?:i'?ll )?(?:see|talk to|catch) (?:you|ya)(?: later| soon| tomorrow)?|(?:i|we)(?:'ve)? (?:gotta|got to|have to) go|i'?m (?:leaving|heading out|out|done)(?: now)?|(?:we'?re|we are|i'?m|i am) (?:all )?(?:done|finished)(?: here| for (?:now|today|tonight))?|(?:we|you) can (?:leave|go)(?: now)?|that'?(?:s| will be| ll be) all(?: for (?:now|today))?|go to sleep|go away|leave|dismissed|good ?night|later|peace(?: out)?)${TAIL}(?:\\s+(?:bye|see you later|i gotta go|let'?s go|(?:we|you) can (?:leave|go)|we'?re done(?: here)?))*$`, 'i');

const clean = s => s.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const bare = s => clean(s).replace(/[.!?,]+(?=\s|$)/g, '').trim();

function wake(text) {
  const t = clean(text), m = t.match(WAKE);
  return m ? { woke: true, rest: t.slice(m[0].length).trim() } : { woke: false, rest: t };
}

const APPS = /^(.+?) (?:in|on) (discord|spotify|opera|notepad|settings|steam|word|excel|powerpoint|file explorer)$/i;
const PANES = { display: 'display', screen: 'display', sound: 'sound', audio: 'sound', volume: 'sound', bluetooth: 'bluetooth', wifi: 'network-wifi', 'wi-fi': 'network-wifi', network: 'network-status', internet: 'network-status', notification: 'notifications', notifications: 'notifications', update: 'windowsupdate', updates: 'windowsupdate', app: 'appsfeatures', apps: 'appsfeatures', battery: 'batterysaver', power: 'powersleep', wallpaper: 'personalization-background', background: 'personalization-background', theme: 'themes', color: 'colors', microphone: 'privacy-microphone', camera: 'privacy-webcam', privacy: 'privacy', storage: 'storagesense', mouse: 'mousetouchpad', keyboard: 'typing', time: 'dateandtime', date: 'dateandtime', language: 'regionlanguage', startup: 'startupapps', gaming: 'gaming-gamebar' };
const VERBS = '(?:open|close|move|put|play|pause|search|find|go|click|type|scroll|minimi[sz]e|maximi[sz]e|show|message|refresh|turn|switch|tell|give|read|remind|start|launch|look|shut|say|ask|help|run|quiz|set)';
const DAYS = { sunday: [0], monday: [1], tuesday: [2], wednesday: [3], thursday: [4], friday: [5], saturday: [6], weekday: [1, 2, 3, 4, 5], 'school day': [1, 2, 3, 4, 5], weekend: [0, 6] };
// "Update yourself: when I say game time, open Discord and close Opera." Teaching him, in plain words.
const { places } = require('./server'); const { change } = require('./tweak'), PROBE = { speed: 1, volume: 1, size: 1, idleMinutes: 3, elevenVoices: [] };
function learn(t, l) {
  let m = t.match(/^(?:i (?:need|want) you to |you (?:need|have) to )?(?:update|upgrade|teach|improve) yourself\b[,:]?\s*(.*)$/i) || t.match(/^(?:add (?:this |that |it )?to yourself|learn (?:this|that|to)|from now on|new rule)\b[,:]?\s*(.*)$/i); let b = m ? m[1].replace(/^(?:so that|so|on this|on|with|that|and|to)\b\s*/i, '').trim() : null;
  if (m && !b) return { type: 'learn.ask' };
  if (change(b || t, PROBE)) return { type: 'change', text: b || t };
  if (!b && t.split(' ').length > 2 && /^(?:please )?(?:stop|quit|don't|never) (?:say|ask|call|tell|talk|us|be|do|repeat|mention|interrupt|start|end|giv|act|sound)\w* /i.test(t) && !/^don't (?:you|do that)\b/i.test(t)) return { type: 'learn.rule', text: t };
  const s = b || t; let c = s.match(new RegExp(`^(?:when(?:ever)?|every time|if) i (?:say|tell you) (.+?)(?:\\s*(?:,|\\bthen\\b|\\bi (?:want|need) you to\\b|\\byou (?:should|need to|have to)?\\b)\\s*|\\s+(?=${VERBS}\\b))(.+)$`, 'i'));
  if (c) { const steps = c[2].replace(/^(?:then|you should|you|i want you to|i need you to)\s+/i, ''); if (c[1].split(' ').length < 8) return { type: 'learn.command', phrase: c[1], steps }; }
  c = s.match(/^(?:every|each) (day|morning|afternoon|evening|night|weekday|school day|weekend|sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?: (?:morning|afternoon|evening|night))? at (.+?(?:a\.? ?m|p\.? ?m|o'?clock|noon|midnight|\d:\d\d|\bin the (?:morning|evening|afternoon)))\b[,.]? (?:i want you to |you should |please )?(.+)$/i);
  if (c) return { type: 'learn.routine', part: c[1].toLowerCase(), days: DAYS[c[1].toLowerCase()] || [0, 1, 2, 3, 4, 5, 6], at: c[2], steps: c[3] };
  if ((c = s.match(/^(?:always )?call me (.{2,30})$/i))) return { type: 'learn.name', name: c[1] };
  if (/^(?:start|open|turn on|launch)(?: up)? (?:with|when) (?:my|the|i) (?:computer|pc|turn on|start)\b/i.test(s)) return { type: 'startup' };
  if (b) return homework(b, b.toLowerCase()) || { type: 'learn.rule', text: b };
  if ((c = t.match(/^(?:remember|keep in mind|don't forget|note)(?: that)? (?!to\b|when\b|how\b|the time\b|me\b)(.{4,})$/i)) && !/\b(?:homework|assignment|due)\b/i.test(t)) return { type: 'learn.fact', text: c[1] };
  if (/^(?:what (?:have you learned|did you learn|do you (?:know|remember) about me|have i taught you|can you remember)|show me what you(?:'ve| have) learned|what do you know about me)/.test(l)) return { type: 'learn.list' };
  if ((c = t.match(/^(?:forget|unlearn)(?: about| that| how to| the rule| the command)? (?!it$|that$|about it$)(.+)$/i))) return { type: 'learn.forget', query: c[1] };
  return null;
}
// Things mentioned in passing during a chat that a good assistant would quietly note down.
function noticed(t) {
  const w = t.match(/\b(?:i|we)(?:'ve| have| just)? (?:got|have|gotta do|have to do|need to do) ((?:an?|some|my|this|the) [^.?!,]{3,60}?\bdue\b[^.?!,]{2,30})/i), f = t.match(/\b(?:i(?:'m| am) (?:on the [\w ]{2,25}? team|in (?:the )?\w+ grade)|i play [\w ]{3,30}|my (?:favou?rite [\w ]{3,25}|birthday|school|teacher|coach) is [\w ]{2,40})\b/i);
  return { work: w && !/\b(?:rent|bill|payment)\b/i.test(w[1]) ? w[1] : null, fact: f ? f[0].replace(/ (?:and|but|so|because) .*$/i, '') : null };
}
function homework(t, l) {
  let m; const about = /\b(?:homework|assignments?|due|worksheet|essay|project|quiz|test|exam)\b/;
  if (/\b(?:homework|assignments?|due)\b/.test(l) && /^(?:what|what's|do i|did i|any|show|list|is there|tell me|read|when is|when's|give me|how much)\b/.test(l) && !/\b(?:help|explain|answer|mean|sign|calendar)\b/.test(l) && l.split(' ').length < 14) return { type: 'work.list', today: /\btoday\b/.test(l), tomorrow: /\btomorrow\b/.test(l) };
  if ((m = t.match(/^(?:i(?:'m| am|'ve| have)? ?(?:just |already )?(?:finished|done with|completed|turned in|submitted|did)|mark|check off) (?:my |the |all my )?(.+?)(?: as)?(?: (?:done|finished|complete))?$/i)) && (about.test(l) || /^(?:mark|check off)/.test(l))) return { type: 'work.done', query: m[1], text: t };
  if ((m = t.match(/^(?:add|put|i have|i've got|i got|remember|note|there's|remind me (?:that )?(?:i have|about)|my|new homework)(?: that)?(?: i have)? (.+)$/i)) && (/\b(?:homework|assignment)\b/.test(l) || (/\bdue\b/.test(l) && !/\b(?:rent|bill|payment)\b/.test(l))) && !/\?$/.test(t) && !/\b(?:question|help|don't understand|hard|calendar|to do my)\b/.test(l)) return { type: 'work.add', text: m[1] };
  return null;
}
function parse(raw) {
  const text = wake(raw).rest.replace(/^(?:please|can you|could you|would you|i want you to|go ahead and)\s+/i, '');
  const t = bare(text), l = t.toLowerCase();
  let m;
  if (!t) return { type: 'greet', open: /^\W*(?:\w+\W+)*?(?:open|come|welcome|wake)\b/i.test(raw) };
  if (/^(?:undo|undo (?:that|it|the change)|(?:change|put|turn|switch) (?:it|that) back|go back to how you were)$/.test(l)) return { type: 'undo' };
  if (/^(?:what(?:'s| is) on|read|show me) your (?:upgrade|wish|fix|to ?do) ?list$/.test(l)) return { type: 'wishes' };
  if (/^(?:clean|clear|tidy)(?: up)? (?:yourself|your (?:self|cache|memory cache|junk|files))(?: up| out)?$/.test(l)) return { type: 'clean' };
  if (/^(?:restart|reboot|reload|refresh) (?:yourself|jarvis|your ?self)$/.test(l)) return { type: 'restart' };
  if (/^(?:(?:run (?:a )?)?self (?:check|test|repair)|(?:fix|repair|heal|check|debug|diagnose|troubleshoot|test) (?:yourself|your ?self|jarvis|your (?:voice|hearing|mic|microphone|ears|brain|connection|apps|problems?|bugs?|errors?|system))(?: up| out)?(?: (?:please|now))?|what(?:'s| is) wrong with you|you(?:'re| are) (?:broken|not working|glitching|bugging))$/.test(l)) return { type: 'repair' };
  if (/^(?:check for|look for|get|install|download|do)(?: an?| any| the| your)? (?:new )?(?:updates?|version)(?: (?:on|for|to) (?:yourself|jarvis))?$|^(?:update|upgrade)(?: yourself| jarvis)? (?:to the )?(?:new|latest|newest) version$|^(?:install|get) (?:your|the) update$|^(?:(?:can|could) you )?(?:update|upgrade)(?: yourself)?(?: to)?(?: a| the)? (?:new|newer|newest|latest) version$/.test(l)) return { type: 'version' };
  if (/^what version are you(?: on)?$/.test(l)) return { type: 'version', only: true };
  if (/^(?:make|copy|give me|create)(?: me)? (?:a |the |your )?(?:problem|error|bug) report$/.test(l)) return { type: 'report' };
  if (/^(?:(?:go )?(?:learn|study|memori[sz]e|explore|map|get to know|look around|look through|scan)(?: about| all about)?|(?:make yourself|be|get) (?:more )?(?:aware of|familiar with)) (?:my |the |this |our |all my |all of my |all the )*(?:discord|(?:discord )?servers?|(?:discord )?channels)(?: (?:server|servers|channels|chats?))?$/.test(l)) return { type: 'discord.learn', all: /servers|discord$|discord chats?$/.test(l) };
  if (/^what do you know about (?:my|the|this) (?:discord|(?:discord )?servers?|channels)(?: server)?$/.test(l)) return { type: 'discord.know' };
  if (/^forget (?:about )?(?:my |everything about my )(?:discord|servers?)(?: servers?)?$/.test(l)) return { type: 'discord.forget' };
  const learned = learn(t, l); if (learned) return learned;
  const work = homework(t, l); if (work) return work;
  if (/^(?:run (?:a )?)?(?:(?:system|pc|computer) )?(?:diagnostics?|status(?: report)?|statistics|stats)$|^(?:how(?:'s| is)|what(?:'s| is)) (?:my|the) (?:pc|computer|system)(?: status| doing| running| looking)?$|\b(?:cpu|processor|memory|ram|gpu) usage\b/.test(l)) return { type: 'stats' };
  if (/^(?:open|show)(?: me)?(?: up)? (?:your|jarvis|jarvis's) settings$/.test(l)) return { type: 'settings' };
  if ((m = l.match(/^(?:open|show|go to|pull up)(?: me)?(?: up)?(?: the| my)?(?: (windows|computer|pc|system))? ?(.*?) ?settings$/)) && (!m[2] || PANES[m[2]] !== undefined)) return { type: 'pane', pane: m[2] || '' };
  if ((m = l.match(/^(?:open|show|go to|pull up)(?: me)?(?: up)?(?: the| my)? (downloads|documents|pictures|desktop|music folder|videos)(?: folder)?$/))) return { type: 'folder', name: m[1].replace(' folder', '') };
  if (/^(?:turn|power|switch) (?:yourself |it |jarvis )?(?:off|down)(?: completely| yourself| now)?$|^(?:quit|exit|shut yourself (?:off|down)|shut down completely|close completely|quit completely)(?: jarvis)?$/.test(l)) return { type: 'quit' };
  if (SLEEP.test(bare(raw)) || SLEEP.test(l)) return { type: 'sleep' };
  if (/^(yes|yeah|yep|sure|do it|confirm|go ahead|send it|send|yes send it|approve)$/.test(l)) return { type: 'yes', send: /send/.test(l), sure: l === 'confirm' };
  if (/^(no|nope|no thanks|no thank you|nah|not now|not right now|nothing|cancel|never ?mind|don't|stop|don't send it)$/.test(l)) return { type: 'no' };

  if (/^(?:show|open)(?: me)? (?:the |your )?(?:globe|sphere|circle|face)$/.test(l)) return { type: 'expand' };
  if (/^(?:open|show|show me|open up|come (?:up|out|here)|appear|(?:open|show)(?: me)? (?:yourself|your ?self)(?: up)?(?: (?:to|for) me)?|(?:open|show me|open up) (?:the |your )?(?:app|application|window))$/.test(l)) return { type: 'expand' };
  if (/^(open|show) (yourself|your ?self)( up)?$|^(open up|show me your app|open your app|open the app|full ?screen|go big|expand)$|^open show yourself$/.test(l)) return { type: 'expand' };
  if (/^(minimi[sz]e|shrink|go small|get small|(go )?back to (the )?(bubble|corner)|bubble mode|hide the app|close the app)( yourself)?$/.test(l)) return { type: 'shrink' };
  if ((m = l.match(/^(?:(?:switch|change|go|swap|turn) (?:back )?(?:to )?|use )(?:the |your )?(smart|smarter|bigger|big|strong|stronger|light|lighter|smaller|small|fast|faster|quick|quicker|gaming)(?: (?:model|brain|mode|one|version))?$/)) || (m = l.match(/^(gaming) mode(?: on)?$/)) || (m = l.match(/^be (smarter|faster|quicker)$/)))
    return { type: 'model', smart: /smart|big|strong/.test(m[1]) };
  // other programs' windows: "move Opera to the left", "maximize Discord", "close Spotify"
  if ((m = l.match(/^(?:move|put|drag|snap|slide|bring|send) (?:the |my )?(.+?)(?: window)? (?:over )?(?:to|on|onto|in|into)(?: the| my)? (?:(top|bottom|upper|lower) ?)?(left|right|top|bottom|middle|center|centre|other|second)(?: (?:side|corner|half|screen|monitor))*(?: of (?:the|my) screen)?$/)) && !/^(yourself|jarvis|it|him|this|that)$/.test(m[1]))
    return { type: 'win', app: m[1], op: /other|second/.test(m[3]) ? 'other' : /mid|cent/.test(m[3]) ? 'center' : ((m[2] || '').replace('upper', 'top').replace('lower', 'bottom') + ' ' + m[3]).trim() };
  if ((m = l.match(/^(maximi[sz]e|minimi[sz]e|restore|close|quit|exit|shrink|enlarge|make) (?:the |my )?(.+?)(?: window| app)?( full ?screen| bigger| big| smaller)?$/)) && !/\b(?:scan|image|picture|pic|photo)$/.test(m[2]) && !/^(yourself|jarvis|it|the app|app|tab|this tab|that tab|the tab|bubble)$/.test(m[2]) && (m[1] !== 'make' || m[3]) && m[2].split(' ').length < 4 && !/\b(tab|page|calendar|chat)\b/.test(m[2]))
    return { type: 'win', app: m[2], op: /^max|enlarge/.test(m[1]) || /full|big/.test(m[3] || '') ? 'max' : /^min/.test(m[1]) ? 'min' : /close|quit|exit/.test(m[1]) ? 'close' : 'restore' };
  if ((m = l.match(/^(?:open |make )?(?:a )?(new|close|next|previous|last|reopen)(?: the| this| that| a| my)?(?: last| closed)? tab(?: in opera)?$/)) || (m = l.match(/^(?:go to |switch to )(?:the )?(next|previous) tab$/))) return { type: 'web.tab', action: m[1] === 'last' ? 'previous' : m[1] };
  if (/^(refresh|reload)( (the|this))?( page| tab)?$/.test(l)) return { type: 'web.tab', action: 'refresh' };
  if (/^go forward$/.test(l)) return { type: 'web.tab', action: 'forward' };
  // Sources and links
  const ORD = { first: 1, one: 1, top: 1, second: 2, two: 2, third: 3, three: 3, fourth: 4, four: 4, fifth: 5, five: 5, last: -1 };
  if ((m = l.match(/^(?:open|show me|pull up|go to|click)(?: up)?(?: the)? (?:(first|second|third|fourth|fifth|top|last|\d) (?:source|link|article|paper)|(?:source|link|article)(?: number)? (one|two|three|four|five|\d)|(?:source|link|article))$/))) return { type: 'sources.open', n: ORD[m[1] || m[2]] || +(m[1] || m[2]) || 1 };
  if (/^(?:(?:show|give|read|send)(?: me)? (?:the |your |those |these |some )?(?:sources|links|references)|what(?:'s| is| are| were) your sources?|(?:where|how) (?:did|do) you (?:get|find|know)(?: all)? (?:that|this)(?: from)?|sources|(?:do you have|got) (?:any |a )?(?:sources?|links?)(?: for (?:that|this|it))?)$/.test(l)) return { type: 'sources.show' };
  if ((m = t.replace(/[.!?]+$/, '').match(/^(?:can you |could you |please |i need you to |i need |i want )*(?:find|get|give|show|pull up|look up|search for|bring)?(?: (?:me|up))*(?: (?:some|a few|a couple of|any|good|reliable|credible|real|more|\w+ good|the best|the))* ?(sources?|articles?|links?|references?|citations?|research|papers?|stud(?:y|ies)|news|websites?)(?: papers?| articles?)? (?:on|about|for|of|to|regarding) (.+)$/i)) && !/\b(?:discord|my calendar|my homework)\b/i.test(m[2]) && !/^(?:me|you|it|that|this|us)$/i.test(m[2])) return { type: 'sources', query: m[2].replace(/^(?:my|the|a|an) (?:(?:essay|paper|project|report|homework|assignment) (?:on|about) )?/i, ''), kind: /research|paper|stud|citation/i.test(m[1]) ? 'papers' : /news/i.test(m[1]) ? 'news' : 'all' };
  if ((m = t.replace(/[.!?]+$/, '').match(/^(?:please )?(?:research|do (?:some )?research (?:on|about)|look into) (.+)$/i))) return { type: 'sources', query: m[1], kind: 'all' };
  // A scan or picture from Discord
  const pic = '(?:scan|scans|scanned (?:image|picture|page)|image|picture|pic|photo|screenshot)';
  if ((m = l.match(/^(?:can you )?(?:zoom|move)(?: in)?(?: (?:on|to|into|onto))?(?: (?:the|a))?(?: specific)? words? (?:that says |called |saying )?(.+)$/)) || (m = l.match(/^(?:can you )?zoom(?: in)? (?:on|to|into|onto)(?: where it says| the part (?:about|that says|with))? (?:the )?(.+)$/)) || (m = l.match(/^(?:find|show me|where is|where's|highlight|point to|go to) (?:the word )?(.+?) (?:on|in) (?:the |this |that )?(?:scan|image|picture|page)$/))) return /^(?:it|that|this|there|that part|image|picture|scan)$/.test(m[1]) ? { type: 'scan.do', op: 'in', by: 1 } : { type: 'scan.find', word: m[1].replace(/^(?:the |that |this )?(?:quote|line|part|sentence|bit|words?)(?: (?:about|that says|saying|where it says|with))? /, '') };
  if ((m = l.match(/^(?:zoom|go) (in|out)( (?:more|again|further|closer))?(?: (?:a (?:bit|little|lot)|all the way|way|much|please))*$/))) return { type: 'scan.do', op: /out.*all the way/.test(l) ? 'whole' : m[1], by: /a lot|way|much/.test(l) ? 3 : /bit|little/.test(l) ? .5 : 1 };
  if (/^(?:closer|enhance|enlarge(?: (?:it|that))?|get closer)$/.test(l)) return { type: 'scan.do', op: 'in', by: 1 };
  if (new RegExp(`^(?:(?:show(?: me)?|see|back to) the (?:whole|full|entire) (?:thing|${pic})|(?:the )?(?:whole|full) ${pic}|reset (?:the )?zoom|zoom all the way out)$`).test(l)) return { type: 'scan.do', op: 'whole' };
  if ((m = l.match(new RegExp(`^(?:move|pan|slide|look|go) (?:the ${pic} )?(?:over )?(?:to the )?(left|right|up|down)(?: (?:on|in) the ${pic})?$`)))) return { type: 'scan.do', op: m[1], by: 1, soft: true };
  if (new RegExp(`^(?:close|hide|put away|get rid of|exit)(?: out)?(?: of)? (?:the |that |this )?${pic}(?: viewer)?$`).test(l)) return { type: 'scan.close' };
  if (new RegExp(`^(?:read(?: me)?|what does)(?: out)?(?: the| that| this)? ${pic}(?: (?:to me|say|says))?$`).test(l)) return { type: 'scan.read' };
  if (/^(?:the )?next (?:one|match|spot|place|word)$|^where else$/.test(l)) return { type: 'scan.next' };
  if (new RegExp(`^(?:show me |pull up |bring me |go to )?(?:the )?(next|previous|older|newer|one before that|(?:one )?before that)(?: (?:one|${pic}))?$`).test(l) && new RegExp(pic + '|before').test(l)) return { type: 'discord.scan', step: /next|newer/.test(l) ? -1 : 1 };
  if ((m = t.replace(/[.!?]+$/, '').match(new RegExp(`^(?:can you |please )*(?:bring|pull|show|get|open|find|give|grab|fetch)(?: (?:me|up|us))*(?: (?:the|a|that|this|my|our|your))?(?: (?:last|latest|newest|most recent))?(?: discord)? ${pic}(?:s)?(?: up)?(?: (?:of|about|with|for|from|that says|called|named|in|on|inside) (.+))?$`, 'i'))) && !/\b(?:google|youtube|opera|the web|the internet)\b/i.test(t)) { const p = m[1] && places(m[1]); return { type: 'discord.scan', ...(p || (m[1] && !/^(?:my |the )?discord$/i.test(m[1]) && { query: m[1].replace(/^(?:my|the|our|a) /i, '').replace(/ (?:in|on|from) (?:my )?discord$/i, '') })) }; }
  if ((m = t.replace(/[.!?]+$/, '').match(new RegExp(`^(?:can you |please )*(?:bring|pull|show|get|find|open)(?: (?:me|up))*(?: (?:the|a|that|my|our))? (.{2,40}?) (?:scan|scans|scanned page)(?: up)?(?: (?:in|on|from) (.+))?$`, 'i'))) && !/\b(?:virus|system|full|quick|malware|disk|qr)\b/i.test(m[1])) return { type: 'discord.scan', query: m[1], ...(m[2] && places(m[2])) };
  if (/^(?:read|tell|give|show)(?: me)? (?:out )?(?:the|that|this) (?:quote|message|post)(?: (?:to me|out loud|again|out))?$/.test(l) || /^(?:pull|bring|get)(?: me)?(?: up)? (?:the|that|this|a) quote(?: up)?$/.test(l)) return { type: 'discord.quote' };
  if (/^zoom (in|out)$/.test(l)) return { type: 'web.tab', action: l.replace(' ', '') };
  if ((m = l.match(/^(?:scroll|go) (?:all the way )?to the (top|bottom)(?: of the page)?$/))) return { type: 'web.tab', action: m[1] };
  if (/^(move|go|slide|jump|get|scoot)\b/.test(l) && (m = l.match(/\b(left|right)\b/)) && !/go (left|right) (on|in)/.test(l)) {
    const v = l.match(/\b(top|upper|up|bottom|lower|down)\b/);
    return { type: 'move', x: m[1], y: v ? (/top|up/.test(v[1]) ? 'top' : 'bottom') : null };
  }

  if (/^(?:fix|update|correct|sync|check|reset) (?:your|the|my) (?:time|date|clock|calendar|day|time ?zone)(?: and (?:time|date))?$|^(?:that's|your|the|you have|you've got)(?: the)? (?:time|date|day|clock|wrong)(?: is)?(?: the)? ?(?:wrong|off|(?:time|date|day))$/.test(l)) return { type: 'clock.fix' };
  if (/\b(what time is it|what('s| is) the time|tell me the time|the time right now)\b/.test(l)) return { type: 'time' };
  if (/\b(what('s| is) (the date|today's date)|what (day|date|month|year) (is it|is today|is this|are we in)|what('s| is) today|(tell|give) me (the|today's) date|today's date)\b/.test(l) && l.split(' ').length < 9) return { type: 'date' };
  if (/\bwhere am i\b|\bmy location\b/.test(l)) return { type: 'location' };
  if (/\b(overview|briefing|brief me|how's (my|today|the) ?(day|looking)?|how is (my day|today)|what's (my|today's) day)\b/.test(l)) return { type: 'overview' };
  if (/\b(weather|forecast|temperature outside|going to rain|gonna rain)\b/.test(l)) {
    m = t.match(/\b(?:in|for) (?!today|tomorrow|the)([A-Za-z .'-]+?)(?: today| tomorrow| right now)?$/i);
    return { type: 'weather', place: m ? m[1] : null, tomorrow: /tomorrow/.test(l) };
  }
  if (/^(?:(?:can|could|will) you |please |i (?:want|need) )*(?:(?:update|change|switch|refresh|swap|get|give|show|tell|read|find|pick)(?: (?:me|up))*(?: (?:to|with))? ?)?(?:(?:a|an|the|my|to|for|your|today's|daily|bible|new|another|different|next|fresh)\s+)*(?:verse|scripture)(?: (?:please|for me|for today|now|again))*$/.test(l) && /\b(?:update|change|switch|refresh|swap|new|another|different|next|fresh)\b/.test(l)) return { type: 'faith', next: true };
  if (/\b(verse|scripture|my faith|devotional)\b/.test(l) && l.split(' ').length < 9) return { type: 'faith' };

  if ((m = t.match(/^(?:delete|remove|cancel|clear) (.+?)(?: from (?:my |the )?(?:calendar|schedule))$/i))) return { type: 'cal.delete', query: m[1] };
  if ((m = t.match(/^(?:add|put|schedule|create|set up|book|make) (.+)$/i)) && (/\b(calendar|schedule|appointment|meeting|event)\b/i.test(t) || /^(schedule|book)/i.test(t)))
    return { type: 'cal.add', text: m[1].replace(/\s*\b(?:to|on|in) (?:my |the )?(?:calendar|schedule)\b/i, '') };
  if ((m = t.match(/^remind me (?:to |about )?(.+)$/i))) return { type: 'cal.add', text: m[1] };
  if (/\b(calendar|schedule|agenda|appointments?|events?)\b/.test(l) && /\b(what|what's|show|check|read|any|do i have|open|tell)\b/.test(l)) return { type: 'cal.list', text: t };

  // Discord
  const inD = / (?:on|in) discord$/.test(l), d = l.replace(/ (?:on|in) discord$/, '');
  if (/^(?:un)?mute(?: (?:me|myself|my mic|my microphone|discord))?$/.test(d) && (inD || d !== 'mute')) return { type: 'discord.act', action: 'mute' };
  if (/^(?:un)?deafen(?: (?:me|myself|discord))?$/.test(d)) return { type: 'discord.act', action: 'deafen' };
  if (/^(?:leave|hang up|disconnect(?: from)?|end)(?: (?:the|this|my))?(?: (?:call|voice|voice call|voice chat|voice channel))?$/.test(d) && (inD || /call|voice|hang up/.test(d))) return { type: 'discord.act', action: 'leave' };
  if ((m = d.match(/^(?:go to )?(?:the )?(next|previous) channel$/))) return { type: 'discord.act', action: m[1] };
  if (/^(?:share my screen|start screen ?share|stream my screen)$/.test(d)) return { type: 'discord.act', action: 'share' };
  if ((m = t.replace(/[.!?]+$/, '').match(/^(?:can you |could you |please )*(?:go(?: back)?(?: over)? (?:to|into)|open(?: up)?|switch to|take me to|bring me to|jump to|pull up|show me|get me to|head to|move to|navigate to|click(?: on)?|select)(?: up)? (.+)$/i)) && /\b(?:server|category|channel)\b/i.test(m[1]) && !/\b(?:quotes?|messages?|posts?) (?:about|that|from|with|in|by|saying)\b|\b(?:youtube|next channel|previous channel|voice channel|tv|on opera)\b/i.test(m[1])) { const p = places(m[1]); if (p) return { type: 'discord.go', kind: p.name ? 'channel' : p.cat ? 'category' : p.server || p.mine ? 'server' : p.which, ...p }; }
  if ((m = l.match(/^(?:read|what(?:'s| is| was)|show)(?: me)?(?: out)?(?: the| my)? (?:last|latest|newest|most recent) (?:(\d+|two|three|four|five) )?(?:discord )?messages?(?: (?:on|in|from) discord)?$/))) return { type: 'discord.read', last: { two: 2, three: 3, four: 4, five: 5 }[m[1]] || +m[1] || 1 };
  if ((m = d.match(/^(?:read|check|what(?:'s| is) (?:happening|going on|new|being said)|summari[sz]e|catch me up)(?: (?:me|on|in|the|my|messages|chat))* (?:in |on )?(?:the |my )?(.+?) (channel|server|dm|dms|chat)$/)) && (inD || /channel|server|dm/.test(m[2]))) return { type: 'discord.read', name: m[1].replace(/^(?:messages |in |from |the )+/, ''), kind: /channel|server/.test(m[2]) ? m[2] : 'person' };
  if ((m = t.match(/^(?:search|look in|look through|check) (?:my )?discord for (.+)$/i)) || (inD && (m = t.replace(/ (?:on|in) discord$/i, '').match(/^(?:search(?: for)?|find|look for|look up|pull up|bring up|get)(?: me)?(?: the| a| that)?(?: (?:quote|message|post)s?)?(?: (?:about|that says|saying|where .+? (?:said|says)|with|from))? (.+)$/i)) && !/ (?:channel|server|dm)$/i.test(m[1])) || (m = t.match(/^(?:pull up|find|bring up|search for|look for|get)(?: me)?(?: the| a| that)? (?:quote|message|post)s?(?: (?:about|that says|saying|with|from))? (.+?)(?: (?:in|inside|on|from)(?: my| the| our)? (?:discord|server|discord server|channel))?$/i))) return { type: 'discord.search', query: m[1].replace(/ (?:in|inside|on|from)(?: my| the| our)? (?:discord|server|discord server|channel)$/i, '') };
  if (/^(?:what|which) (?:discord )?(servers|channels|categories)(?: (?:am i in|do i have|are there|are in (?:here|this server)|can you see))?$/.test(d)) return { type: 'discord.look', what: /servers/.test(d) ? 'servers' : /categ/.test(d) ? 'categories' : 'channels' };
  if (/^(?:do i have |are there |is there |any |got )+(?:any )?(?:new |unread )?(?:messages|dms|pings|mentions|notifications)$/.test(d) || /^who (?:messaged|pinged|texted|dm'?d) me$/.test(d)) return { type: 'discord.look', what: 'unread' };
  if (/^(?:where am i|what channel (?:am i in|is this)|what(?:'s| is) (?:open|on screen|happening|going on))$/.test(d) && inD) return { type: 'discord.look', what: 'here' };
  if ((m = t.match(/^(?:type|write|say|put|post|send|reply(?: with| saying)?|answer(?: with| saying)?) (.+?) (?:in|to|into|on) (?:the |my )?(.+?) (channel|server|dm|chat)(?: (?:on|in) discord)?$/i))) return { type: 'discord.write', text: m[1], name: m[2], kind: /channel|server/i.test(m[3]) ? m[3].toLowerCase() : 'person' };
  if (inD && (m = t.replace(/ (?:on|in|into) discord$/i, '').match(/^(?:type|write|say|put|post|reply(?: with| saying)?|answer(?: with| saying)?) (.+)$/i))) return { type: 'discord.write', text: m[1] };
  if (/^(?:read|check|show|what are|summari[sz]e) (?:me )?(?:my |the )?(?:new |latest |last )?(?:discord(?: messages| chat)?|messages in discord)$/.test(l) || (inD && /^(?:read|summari[sz]e)\b/.test(d))) return { type: 'discord.read' };
  if ((m = d.match(/^(?:join|connect to|hop in|get in)(?: the| my)? (.+?)(?: (?:voice(?: channel| chat)?|vc|call))?$/)) && (inD || /voice|vc|call/.test(d))) return { type: 'discord.go', name: m[1], kind: 'voice' };
  if ((m = t.replace(/ (?:on|in) discord$/i, '').match(/^(?:call|ring) (?!me\b)(.+)$/i)) && inD) return { type: 'discord.call', name: m[1] };
  if (inD && (m = t.replace(/ (?:on|in) discord$/i, '').match(/^(?:go to|open|switch to|show|pull up)(?: up)?(?: the| my)? (.+?)(?: (server|channel|chat|dm|messages))?$/i))) return { type: 'discord.go', name: m[1], kind: /server|channel/i.test(m[2] || '') ? m[2].toLowerCase() : m[2] ? 'person' : '' };
  if (/^(?:restart|reopen|open) discord (?:in|with) accessibility(?: mode)?(?: on)?$/.test(l)) return { type: 'discord.open' };
  // YouTube Music, in Opera
  if ((m = l.match(/^(?:use|switch to|make|set)(?: my music to)? (youtube music|spotify)(?: for (?:my )?music| my music(?: app)?| as my music(?: app)?)?$/))) return { type: 'music.app', app: m[1] === 'spotify' ? 'spotify' : 'ytmusic' };
  if ((m = t.match(/^(?:play|put on|search|search for|find) (.+?) (?:on|in|with) youtube music$/i))) return { type: 'music.play', query: m[1], app: 'ytmusic' };
  if (/^(?:go to|open|launch|start|pull up)(?: up)? youtube music(?: (?:in|on) opera)?$/.test(l)) return { type: 'web.open', url: 'music.youtube.com' };
  if (/^(?:go to|open|launch|start|pull up)(?: up)? youtube(?: (?:in|on) opera)?$/.test(l)) return { type: 'web.open', url: 'youtube.com' };
  if (/^(?:change|set up|setup|switch|pick|choose)(?: your| the| my| a)?(?: new)? (?:voice|eleven ?labs|11 ?labs)(?: voice)?$/.test(l)) return { type: 'voice.setup' };
  if (/^(?:what can you (?:control|do)|what are you connected to|what(?:'s| is) connected|show (?:me )?(?:your )?connections)$/.test(l)) return { type: 'connections' };
  if ((m = l.match(/^(?:press|hit) ((?:(?:control|ctrl|alt|shift)(?: \+)? )+)(?:\+ )?([a-z0-9]|tab|escape|up|down|left|right|f\d{1,2})$/)) || (m = l.match(/^(?:press|hit) ()(escape|tab|space|page up|page down|up|down|left|right|f\d{1,2})$/))) return { type: 'hotkey', mods: m[1], key: m[2] };
  if ((m = t.match(/^(?:message|text|dm|tell|write(?: to)?) (.+?) on discord (?:saying |that |and say |to say )?(.+)$/i))) return { type: 'discord.draft', to: m[1], text: m[2] };
  if ((m = t.match(/^(?:on discord )?(?:send a )?(?:discord )?(?:message|dm)(?: to)? (.+?) (?:saying|and say) (.+)$/i))) return { type: 'discord.draft', to: m[1], text: m[2] };

  if (/^(pause|pause (the )?(music|song|spotify)|stop (the )?(music|song))$/.test(l)) return { type: 'music', action: 'pause' };
  if (/^(resume|play|unpause|(resume|play|continue) (the |my |some )?(music|song|spotify))$/.test(l)) return { type: 'music', action: 'play' };
  if (/^(next|skip)( (this |the )?(song|track|one))?$|^next one$/.test(l)) return { type: 'music', action: 'next' };
  if (/^(previous|last|go back a)( (song|track))$/.test(l)) return { type: 'music', action: 'previous' };
  if ((m = t.match(/^(?:play|put on) (.+?)( on spotify)?$/i)) && !/youtube/i.test(t)) return { type: 'music.play', query: m[1], app: m[2] ? 'spotify' : undefined };
  if (/^(turn (it |the volume |the music )?up|volume up|louder)$/.test(l)) return { type: 'music', action: 'volup' };
  if (/^(turn (it |the volume |the music )?down|volume down|quieter)$/.test(l)) return { type: 'music', action: 'voldown' };

  if ((m = t.match(/^(?:search|look on|go on|play) (?:on )?youtube (?:for )?(.+)$/i)) || (m = t.match(/^(?:search|find|look up|play) (.+) on youtube$/i))) return { type: 'web.search', site: 'youtube', query: m[1] };
  if ((m = t.match(/^(?:search(?: (?:the web|google|online|opera))?(?: for)?|google|look up|find) (.+?)(?: on (?:google|opera|the web))?$/i))) return { type: 'web.search', site: 'google', query: m[1] };
  if ((m = t.match(/^(?:click|press|tap|select|hit)(?: on)? (?:the )?(.+?)(?: button| link| tab)?$/i))) {
    if (/^(enter|return)$/i.test(m[1])) return { type: 'enter' };
    const at = m[1].match(APPS); return at ? { type: 'web.click', label: at[1], app: at[2].toLowerCase() } : { type: 'web.click', label: m[1] };
  }
  if ((m = t.match(/^(?:type|write|enter) (.+?) (?:in|into) (?:the )?(.+?)(?: (?:box|field|bar))?$/i))) {
    const app = m[2].toLowerCase();
    if (/^(discord|spotify|opera|notepad|word|excel|steam|powerpoint)$/.test(app)) return { type: 'type', text: m[1], app };
    return { type: 'web.type', text: m[1], field: m[2] };
  }
  if ((m = t.match(/^(?:type|write) (?:out )?(.+)$/i)) && !/^write (me |a |an |some )/i.test(t)) return { type: 'type', text: m[1] };
  if ((m = l.match(/^scroll (down|up)(?: (?:in|on) (.+))?/))) return { type: 'web.scroll', dir: m[1], app: m[2] };
  if (/^(go back|back)$/.test(l)) return { type: 'web.back' };
  if (/^(read|summari[sz]e) (this|the|that) (page|article|site|website)/.test(l)) return { type: 'web.read' };
  if ((m = t.match(/^(?:go to|open|visit|pull up|launch|start) (?:up )?(?:the )?(.+?)(?: app| for me| website)?$/i))) {
    const w = m[1].trim(), site = w.replace(/ dot /gi, '.').replace(/\s+/g, '');
    if (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(site)) return { type: 'web.open', url: site };
    return { type: 'app.open', name: w };
  }
  return { type: 'chat', text: clean(text) };
}
// Speech is heard twice: once with an open vocabulary, once listening only for these set phrases (far more accurate for them).
const WAKES = ['hey', 'hello', "what's up"].flatMap(g => [`${g} jarvis`, `${g} buddy`]).concat('open up jarvis', 'open jarvis', 'come in jarvis', 'welcome buddy', 'welcome back jarvis', 'wake up jarvis', 'good morning jarvis', 'good evening jarvis', 'jarvis');
const CORNERS = ['', 'top ', 'bottom '].flatMap(v => ['left', 'right'].flatMap(h => [`move to the ${v}${h} corner`, `move to the ${v}${h}`]));
const SET = ['update the verse', 'give me a new verse', 'change the verse', 'another verse', 'check for updates', 'fix yourself', 'clean yourself', 'restart yourself', 'open', 'show me', 'open yourself up to me', "we're done here", 'you can go', "that's all", 'what homework do i have due today', "what's due today", "what's due tomorrow", 'open my settings', 'show me the globe', 'system status', 'run diagnostics', 'what have you learned', 'bye bye buddy', 'bye bye', 'bye', 'bye jarvis', 'bye buddy', "i'm shutting off", 'see you later', 'i gotta go', "let's go", 'open discord', 'open spotify', 'open opera', 'jarvis stop', 'turn off', 'turn yourself off', 'power off', 'shut yourself down', 'switch to the smarter model', 'switch to the lighter model', 'switch to smarter', 'switch to lighter', 'gaming mode', 'maximize opera', 'minimize opera', 'close opera', 'maximize discord', 'minimize discord', 'close discord', 'close spotify', 'move opera to the left', 'move opera to the right', 'move discord to the left', 'move discord to the right', 'new tab', 'close tab', 'next tab', 'previous tab', 'scroll down', 'scroll up', 'go back', 'show yourself', 'open yourself', 'open yourself up', 'open show yourself', 'go back to the bubble', 'read my messages', 'show me the sources', 'open the first source', 'open the second source', 'open the third source', 'zoom in', 'zoom out', 'zoom in more', 'zoom out all the way', 'bring me the scan', 'pull up the scan', 'read the scan', 'close the scan', 'show me the whole scan', 'next one', 'learn my server', 'go to my server', 'read me the quote', 'what channels are there', 'read the last message', 'hold on', 'wait', 'wait a second', 'never mind', 'fix your time', 'fix your date', 'no thanks', 'not now', 'send it', 'yes', 'no', 'confirm', 'mute me', 'unmute me', 'deafen me', 'leave the call', 'open youtube music', 'open youtube', 'set up your voice', 'change your voice', 'what can you control',  'cancel', 'stop', 'press enter', 'pause the music', 'play the music', 'next song', 'skip this song', "what's the weather", 'what time is it', "what's on my calendar today", ...CORNERS];
const PHRASES = [...WAKES, ...SET, '[unk]'];
function combine(free, ph) {
  const p = (ph?.text || '').replace(/^the (?=hey|hello|what's)/, ''), f = free?.text || '', n = x => x.split(' ').filter(Boolean).length;
  const w = WAKES.find(k => p === k || p.startsWith(k + ' ')), rest = w ? p.slice(w.length).trim() : p;
  if (p && (!rest || SET.includes(rest)) && Math.abs(n(p) - n(f)) <= 2) return p;
  if (w && /jarvis$/.test(w)) { // "hey jarvis" + something open-ended: keep the wake word, take the rest from the open listener
    const at = (ph.result || []).find(x => x.word === 'jarvis'); if (at && at.conf >= .85) return (w + ' ' + (free?.result || []).filter(x => x.start >= at.end - .08).map(x => x.word).join(' ')).trim();
  }
  return f;
}
// "open Discord and move Opera to the left" is two commands. Split only where every part is something Jarvis can do.
function split(text) {
  const parts = wake(text).rest.replace(/(\b(?:server|category|channel|scan|discord|opera)\b),?\s+(?:and |then )*(?=(?:go to|open|pull up|bring|read|zoom|show me|find|search)\b)/gi, '$1 and then ').split(/\s*,?\s+(?:and then|then|and)\s+(?=(?:open|close|move|put|play|pause|search|find|go|click|type|scroll|minimi[sz]e|maximi[sz]e|show|message|refresh|add|turn|tell|give|read|bring|pull|zoom)\b)/i).filter(Boolean);
  return parts.length > 1 && parts.length < 6 && !/^(?:i |my |when|every|if |update|upgrade|teach|from now|learn|remember)/i.test(parts[0]) && !/^(add|remind|schedule|message|type|write)/i.test(parts[0]) && parts.every(p => !['chat', 'yes', 'no', 'greet'].includes(parse(p).type)) ? parts : [text];
}
// Things people say to cut someone off, with nothing else to do yet.
const CUT = /^(?:jarvis |hey jarvis )?(?:stop(?: (?:it|that|talking))?|wait(?: (?:a (?:second|minute|sec)|wait))?|hold on(?: a (?:second|minute))?|hang on|go back|no no(?: no)?|pause|quiet|be quiet|shut up|listen(?: to me)?|excuse me|let me (?:talk|speak|finish)|enough|cancel(?: that)?|never ?mind|that(?:'s| is) not what i (?:asked|said|meant|wanted)(?: for)?|i didn't (?:ask|say)(?: for)? that)(?: jarvis)?$/;
module.exports = { CUT, noticed, PANES, split, combine, PHRASES, wake, parse, isSleep: s => SLEEP.test(bare(s)) };
