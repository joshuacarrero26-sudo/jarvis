// Drives a Jarvis-owned Opera profile. Opera (like all Chromium browsers) refuses automation on the everyday profile,
// so this one is separate: sign in to your sites once and it remembers.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { chromium } = require('playwright-core');
const RISKY = /\b(buy|pay|purchase|order|checkout|subscribe|send|post|publish|tweet|reply|delete|remove|submit|transfer|confirm|accept|authori[sz]e|unsubscribe|sign out|log ?out|donate|bid|place (?:your |my )?order|continue to payment|proceed|uninstall|erase|format|reset|block|leave server|deactivate)\b/i, MONEY = /\b(checkout|check out|payment|billing|your cart|shopping (?:cart|basket)|place your order)\b/i;
function operaPath(custom) {
  const L = process.env.LOCALAPPDATA || '', P = process.env.PROGRAMFILES || '';
  const c = [custom, ...['Opera GX', 'Opera'].flatMap(n => [L && path.join(L, 'Programs', n, 'opera.exe'), P && path.join(P, n, 'opera.exe'), `/Applications/${n}.app/Contents/MacOS/${n === 'Opera' ? 'Opera' : 'Opera GX'}`]), '/usr/bin/opera', '/snap/bin/opera'];
  return c.find(x => x && fs.existsSync(x));
}
class Browser {
  constructor(dir, getPath, extraArgs = []) { this.profile = path.join(dir, 'opera-profile'); this.getPath = getPath; this.extra = extraArgs; }
  async page() {
    if (!this.b?.isConnected()) {
      const portFile = path.join(this.profile, 'DevToolsActivePort');
      const attach = async () => { const port = fs.readFileSync(portFile, 'utf8').split('\n')[0]; this.b = await chromium.connectOverCDP('http://127.0.0.1:' + port, { timeout: 5000 }); };
      try { await attach(); } catch {
        const exe = operaPath(this.getPath()); if (!exe) throw new Error("I can't find Opera. Set its location in Settings");
        fs.mkdirSync(this.profile, { recursive: true }); fs.rmSync(portFile, { force: true });
        const c = spawn(exe, ['--remote-debugging-port=0', '--user-data-dir=' + this.profile, '--no-first-run', '--no-default-browser-check', ...this.extra], { detached: true, stdio: 'ignore' }); c.on('error', () => {}); c.unref();
        for (let i = 0; ; i++) { await new Promise(r => setTimeout(r, 400)); try { await attach(); break; } catch (e) { if (i > 40) throw new Error('Opera did not start'); } }
      }
      this.cur = null;
      this.b.contexts()[0].on('page', p => { this.cur = p; });
    }
    const pages = this.b.contexts()[0].pages();
    if (!this.cur || this.cur.isClosed()) this.cur = pages.at(-1) || await this.b.contexts()[0].newPage();
    this.cur.setDefaultTimeout(6000); return this.cur;
  }
  async open(url) {
    const u = new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url);
    const p = await this.page(); await p.goto(u.href, { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.bringToFront(); return u.hostname.replace(/^www\./, '');
  }
  search(site, q) { return this.open(site === 'ytmusic' ? 'https://music.youtube.com/search?q=' + encodeURIComponent(q) : site === 'youtube' ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) : 'https://www.google.com/search?q=' + encodeURIComponent(q)); }
  async target(label) {
    const p = await this.page(), ord = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4 };
    const m = label.toLowerCase().match(/^(first|second|third|fourth|fifth)\b/);
    if (m) { const l = p.locator('a:visible:has(h3), a#video-title:visible, main a:visible'); if (await l.count() > ord[m[1]]) return l.nth(ord[m[1]]); }
    const rx = new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'i');
    for (const l of [p.getByRole('button', { name: rx }), p.getByRole('link', { name: rx }), p.getByRole('tab', { name: rx }), p.getByRole('checkbox', { name: rx }), p.getByRole('menuitem', { name: rx }), p.getByText(rx)]) {
      const v = l.filter({ visible: true }); if (await v.count()) return v.first();
    }
    throw new Error(`I don't see "${label}" on this page`);
  }
  async clickInfo(label) { // risk is judged on what the element really says, not on what we were asked for
    const el = await this.target(label);
    const name = (await el.evaluate(e => (e.getAttribute('aria-label') || e.innerText || e.value || e.title || '') + (e.type === 'submit' && e.form ? ' submit' : ''))).trim().slice(0, 120);
    return { name: name || label, risky: RISKY.test(name + ' ' + label) || MONEY.test(await p.title().catch(() => '')), click: () => el.click() };
  }
  async fill(text, field) {
    const p = await this.page(); let el;
    if (field) {
      const rx = new RegExp(field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      for (const l of [p.getByRole('searchbox', { name: rx }), p.getByRole('combobox', { name: rx }), p.getByRole('textbox', { name: rx }), p.getByPlaceholder(rx), p.getByLabel(rx)]) { const v = l.filter({ visible: true }); if (await v.count()) { el = v.first(); break; } }
      if (!el && /search/i.test(field)) el = p.locator('input[type=search]:visible, input[name=q]:visible, textarea[name=q]:visible').first();
      if (!el) throw new Error(`I don't see a "${field}" box`);
    } else { el = p.locator('input:focus, textarea:focus, [contenteditable]:focus').first(); if (!await el.count()) el = p.locator('input[type=search]:visible, textarea:visible, input[type=text]:visible, [contenteditable=true]:visible').first(); }
    if (await el.evaluate(e => e.type === 'password')) throw new Error("I don't type passwords. Please enter that yourself");
    await el.fill(text);
  }
  async enterInfo() {
    const p = await this.page();
    const search = await p.evaluate(() => { const e = document.activeElement; return !!e && (e.type === 'search' || /^(q|query|search|search_query)$/i.test(e.name || '') || e.getAttribute('role') === 'searchbox' || /search/i.test(e.getAttribute('aria-label') || e.placeholder || '')); });
    return { risky: !search, press: () => p.keyboard.press('Enter') };
  }
  async scroll(dir) { const p = await this.page(); await p.evaluate(d => window.scrollBy({ top: d * innerHeight * .8, behavior: 'smooth' }), dir === 'up' ? -1 : 1); }
  async tab(a) {
    const p = await this.page(), all = this.b.contexts()[0].pages(), i = all.indexOf(p), go = async q => { this.cur = q; await q.bringToFront(); };
    if (a === 'new') return go(await this.b.contexts()[0].newPage()); if (a === 'close') { await p.close(); return; } if (a === 'next') return go(all[(i + 1) % all.length]); if (a === 'previous') return go(all[(i - 1 + all.length) % all.length]);
    if (a === 'refresh') return void await p.reload(); if (a === 'back') return void await p.goBack(); if (a === 'forward') return void await p.goForward(); if (a === 'top') return p.evaluate(() => scrollTo(0, 0)); if (a === 'bottom') return p.evaluate(() => scrollTo(0, document.body.scrollHeight));
    if (/zoom/.test(a)) return p.evaluate(d => { document.body.style.zoom = (+document.body.style.zoom || 1) + d; }, a === 'zoomin' ? .15 : -.15); throw new Error("I can't do that in this Opera");
  }
  async back() { await (await this.page()).goBack(); }
  async read() { const p = await this.page(); return { title: await p.title(), url: p.url(), text: (await p.evaluate(() => (document.querySelector('article,main') || document.body).innerText)).slice(0, 6000) }; }
}
module.exports = { Browser, RISKY, MONEY, operaPath };
