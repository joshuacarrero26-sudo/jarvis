// The right time even if the PC's own clock is off: compares it with an internet server and corrects any real drift.
let offset = 0;
const now = () => Date.now() + offset;
async function sync(get = fetch) {
  for (const u of ['https://www.google.com/generate_204', 'https://api.github.com/zen']) try {
    const a = Date.now(), r = await get(u, { signal: AbortSignal.timeout(6000), cache: 'no-store' }), b = Date.now(), t = Date.parse(r.headers.get('date'));
    if (t) { const d = t + 500 - (a + b) / 2; offset = Math.abs(d) > 60000 ? Math.round(d) : 0; return offset; }
  } catch {}
  return offset;
}
// The clock follows the person's own city, whatever time zone the PC is set to.
let zone; const valid = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return !!z; } catch { return false; } };
function setZone(z) { if (!z) { zone = undefined; delete process.env.TZ; return true; } if (!valid(z) || z === zone) return false; zone = process.env.TZ = z; return true; }
module.exports = { setZone, zone: () => zone, now, sync, offset: () => offset };
