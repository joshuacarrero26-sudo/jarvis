// "Jarvis, fix yourself": checks every part, repairs what it can, and says plainly what it couldn't.
async function repair(parts) { // parts: [{ name, test() -> true or a reason string, fix()? }]
  const good = [], fixed = [], bad = [];
  await Promise.all(parts.map(async p => {
    const t = async () => { try { const r = await p.test(); return r === true ? '' : String(r || 'not working'); } catch (e) { return e.message; } };
    let why = await t(); if (!why) return good.push(p.name); if (p.fix) { try { await p.fix(); why = await t(); } catch (e) { why = e.message; } if (!why) return fixed.push(p.name); }
    bad.push({ name: p.name, why });
  }));
  return { good, fixed, bad };
}
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
function words({ good, fixed, bad }) {
  if (!fixed.length && !bad.length) return `I've checked myself over: ${list(good)}. Everything is working.`;
  return [fixed.length && `I fixed my ${list(fixed)}.`, bad.length && `I couldn't fix ${list(bad.map(b => `my ${b.name}, because ${b.why.replace(/[.\s]+$/, '')}`))}. I've copied a report, so you can paste it to Claude.`, good.length && `My ${list(good)} ${good.length === 1 ? 'is' : 'are'} fine.`].filter(Boolean).join(' ');
}
module.exports = { repair, words };
