// Works the person's own Discord through its real window: Discord's own shortcuts, and Windows' accessibility tree to see what is on screen. Never their login.
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const { focus, open, key, keys, type, ps } = require('./apps'); const { InApp, UIA } = require('./opera'); const { label, channels } = require('./server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCAN = UIA + `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $T = [System.Windows.Automation.ControlType]
$cr = New-Object System.Windows.Automation.CacheRequest; $cr.Add($A::NameProperty); $cr.Add($A::ControlTypeProperty); $act = $cr.Activate()
function Kind($root, $t) { @($root.FindAll($S::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $t)))) }
function Rows($l, $n) { $k = @($l.FindAll($S::Children, $C::TrueCondition)); if ($k.Count -gt $n) { $k = $k[($k.Count - $n)..($k.Count - 1)] }; foreach ($i in $k) { $t = (@(Kind $i $T::Text | ForEach-Object { $_.Cached.Name }) -join ' ').Trim(); if (-not $t) { $t = $i.Cached.Name }; if ($t) { $t } } }
$lists = @(Kind $w $T::List); $m = $lists | Where-Object { $_.Cached.Name -match '^Messages in' } | Select-Object -First 1; $r = $lists | Where-Object { $_.Cached.Name -match 'search result' } | Select-Object -First 1
$names = @(foreach ($t in $T::TreeItem, $T::ListItem, $T::Hyperlink, $T::Button) { Kind $w $t | ForEach-Object { $_.Cached.Name } }) | Where-Object { $_ } | Select-Object -Unique
$or = New-Object System.Windows.Automation.OrCondition(@($T::TreeItem, $T::ListItem, $T::Hyperlink, $T::Button, $T::Group, $T::Text) | ForEach-Object { New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $_) })
$tree = @($w.FindAll($S::Descendants, $or) | ForEach-Object { $_.Cached.Name } | Where-Object { $_ -match '\\((category|(text|voice|announcement|forum|stage|limited|private|active)[^)]*)\\)' } | Select-Object -Unique)
$o = @{ tree = $tree; title = $w.GetCurrentPropertyValue($A::NameProperty); room = $(if ($m) { $m.Cached.Name } else { '' }); messages = @(if ($m) { Rows $m 25 }); results = @(if ($r) { Rows $r 8 }); servers = @(Kind $w $T::TreeItem | ForEach-Object { $_.Cached.Name } | Where-Object { $_ } | Select-Object -Unique); channels = @($names | Where-Object { $_ -match '\\((text|voice|announcement|forum|stage|limited)[^)]*\\)' }); unread = @($names | Where-Object { $_ -match 'unread|mention' }) }
$act.Dispose(); $o | ConvertTo-Json -Compress -Depth 3`;
const tidy = s => String(s).replace(/\s+/g, ' ').trim(), list = v => (Array.isArray(v) ? v : v ? [v] : []).map(tidy).filter(Boolean);
function shape(json) { const o = JSON.parse(json); return { title: tidy(o.title || '').replace(/^\(\d+\)\s*/, '').replace(/^Discord \| | - Discord$/g, ''), room: tidy(o.room || '').replace(/^Messages in /, ''), messages: list(o.messages), results: list(o.results), tree: list(o.tree), servers: [...new Set(list(o.servers).filter(s => !/\(/.test(s)).map(label))].filter(s => s && !/^(direct messages|add a server|discover|download apps)/i.test(s)), channels: list(o.channels), unread: list(o.unread) }; }
// Presses one thing in Discord by its exact name, bringing it into view first. A category is only ever opened, never folded shut.
const PRESS = UIA + `$hit = @($w.FindAll($S::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::NameProperty, $env:J_EXACT)))) | Where-Object { $_.Current.ControlType.ProgrammaticName -match 'TreeItem|ListItem|Hyperlink|Button|TabItem|MenuItem' }
$e = $hit | Where-Object { $_.Current.ControlType.ProgrammaticName -match 'Hyperlink|Button|TreeItem' } | Select-Object -First 1; if (-not $e) { $e = $hit | Select-Object -First 1 }; if (-not $e) { throw 'I lost sight of that in Discord' }
$q = $null; if ($e.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern, [ref]$q)) { $q.ScrollIntoView(); Start-Sleep -Milliseconds 250 }
if ($env:J_ONLY -eq 'view') { 'ok' } elseif ($e.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern, [ref]$q) -and $env:J_ONLY -eq 'expand') { if ($q.Current.ExpandCollapseState -eq 'Collapsed') { $q.Expand() }; 'ok' } elseif ($env:J_ONLY -eq 'expand') { 'ok' }
elseif ($e.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$q)) { $q.Invoke() } elseif ($e.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$q)) { $q.Select() } else { $e.SetFocus(); Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}') }`;
// Right-clicks a picture in the messages (or search results) and picks Discord's own Copy Image, which gives the full-size original.
const COPY = `Add-Type -Name M -Namespace J -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, System.UIntPtr e);'; [void][J.M]::SetProcessDPIAware(); ` + UIA + `$T = [System.Windows.Automation.ControlType]
$pat = if ($env:J_FROM -eq 'results') { 'search result' } else { '^Messages in' }; $l = @($w.FindAll($S::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $T::List)))) | Where-Object { $_.Current.Name -match $pat } | Select-Object -First 1; if (-not $l) { throw 'I see no pictures here' }
$p = @($l.FindAll($S::Descendants, $C::TrueCondition) | Where-Object { $c = $_.Current; $r = $c.BoundingRectangle; $c.ControlType.ProgrammaticName -match 'Image|Button|Hyperlink' -and $r.Width -ge 90 -and $r.Height -ge 70 -and $c.Name -notmatch 'avatar|emoji|sticker|reaction' -and ($c.ControlType.ProgrammaticName -match 'Image' -or $c.Name -match 'image|\\.(png|jpe?g|gif|webp|bmp)') })
$seen = @{}; $p = @($p | Where-Object { $k = "$([int]($_.Current.BoundingRectangle.X / 20)),$([int]($_.Current.BoundingRectangle.Y / 20))"; if ($seen[$k]) { $false } else { $seen[$k] = 1; $true } }); if (-not $p.Count) { throw 'I see no pictures here' }
$i = [int]$env:J_BACK; if ($i -ge $p.Count) { throw 'There are no more pictures loaded here' }; $e = if ($env:J_FROM -eq 'results') { $p[$i] } else { $p[$p.Count - 1 - $i] }
$q = $null; if ($e.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern, [ref]$q)) { $q.ScrollIntoView(); Start-Sleep -Milliseconds 400 }; $r = $e.Current.BoundingRectangle; [void][J.M]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); Start-Sleep -Milliseconds 120
[J.M]::mouse_event(8,0,0,0,[UIntPtr]::Zero); [J.M]::mouse_event(16,0,0,0,[UIntPtr]::Zero)
for ($n = 0; $n -lt 8; $n++) { Start-Sleep -Milliseconds 250; $m = @($w.FindAll($S::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $T::MenuItem)))) | Where-Object { $_.Current.Name -match '^Copy Image$' } | Select-Object -First 1; if ($m) { break } }
Add-Type -AssemblyName System.Windows.Forms; if (-not $m) { [System.Windows.Forms.SendKeys]::SendWait('{ESC}'); throw "Discord didn't offer to copy that picture" }; if ($m.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$q)) { $q.Invoke() } else { $m.SetFocus(); [System.Windows.Forms.SendKeys]::SendWait('{ENTER}') }; "$($e.Current.Name)"`;
const env = o => ({ J_PROC: 'discord', J_NAME: '', ...o });
class Discord {
  constructor(app = new InApp('discord'), clip) { this.app = app; this.clip = clip; }
  press(raw, only = '') { return ps(PRESS, env({ J_EXACT: raw, J_ONLY: only }), 25000); }
  async front() { try { await focus('discord'); } catch { await open('Discord'); await sleep(6000); await focus('discord'); } }
  // Everything visible in the window right now. Blind means Discord isn't showing its contents to accessibility tools.
  async look() { await this.front(); let o = shape(await ps(SCAN, { J_PROC: 'discord', J_NAME: '' }, 30000)); if (!o.messages.length && !o.servers.length) { await sleep(1500); o = shape(await ps(SCAN, { J_PROC: 'discord', J_NAME: '' }, 30000)); } // the first question wakes Discord's accessibility tree
    o.blind = !o.messages.length && !o.servers.length && !o.channels.length; return o; }
  // Discord's quick switcher: # channel, ! voice channel, * server, @ person
  async go(name, kind) { await this.front(); await key('quickswitch'); await sleep(500); await type(({ voice: '!', server: '*', channel: '#', person: '@' }[kind] || '') + name); await sleep(1100); await key('enter'); await sleep(900); }
  // Scrolls the whole channel list once, so even channels off the screen are known.
  async walk(known, tell) {
    let o = await this.look(), all = known, last = ''; if (o.blind || !o.tree.length) return { ...o, all: channels(o.tree, known) }; const top = o.tree[0]; await this.press(top, 'view').catch(() => {}); const { merge } = require('./server');
    for (let i = 0; i < 25; i++) { all = merge(all, channels(o.tree, all)); const end = o.tree.at(-1); if (end === last) break; last = end; await this.press(end, 'view').catch(() => {}); await sleep(300); o = shape(await ps(SCAN, env(), 30000)); if (!o.tree.length) break; }
    await this.press(top, 'view').catch(() => {}); return { ...o, all };
  }
  // Puts a picture from the chat in our hands at full size. The person's own clipboard is put back afterwards.
  async picture({ from = 'messages', back = 0 } = {}) {
    await this.front(); const put = this.clip.save(); try { const name = await ps(COPY, env({ J_FROM: from, J_BACK: String(back) }), 30000); for (let i = 0; i < 24; i++) { await sleep(250); const img = this.clip.image(); if (img) return { img, name: tidy(name) }; } throw new Error('the picture did not come through'); } finally { put(); }
  }
  async search(text) { await this.front(); await keys('^f'); await sleep(400); await type(text); await sleep(300); await key('enter'); await sleep(2500); return this.look(); }
  async write(text) { await this.front(); try { await this.app.fill(text, 'message'); } catch (e) { if (/password/.test(e.message)) throw e; await focus('discord'); await type(text); } }
  async act(a) {
    await this.front(); const k = { mute: '^+m', deafen: '^+d', next: '%{DOWN}', previous: '%{UP}', inbox: '^i', zoomin: '^{ADD}', zoomout: '^{SUBTRACT}', whole: '^0' }[a]; if (k) return keys(k);
    const c = await this.app.clickInfo({ leave: 'disconnect', camera: 'camera', share: 'share your screen' }[a]); return c.click();
  }
  async call(name) { await this.go(name, 'person'); await keys("^'"); }
  // Reopens Discord with its accessibility view switched on, so its contents can be read.
  async openUp() {
    const up = path.join(process.env.LOCALAPPDATA || '', 'Discord', 'Update.exe'); if (!fs.existsSync(up)) throw new Error("I can't find where Discord is installed");
    await ps("Get-Process -Name Discord -ErrorAction SilentlyContinue | Stop-Process -Force", {}); await sleep(1500);
    spawn(up, ['--processStart', 'Discord.exe', '--process-start-args', '--force-renderer-accessibility'], { detached: true, stdio: 'ignore' }).unref();
    for (let i = 0; ; i++) { await sleep(1500); try { return await focus('discord'); } catch (e) { if (i > 20) throw e; } }
  }
}
module.exports = { Discord, shape };
