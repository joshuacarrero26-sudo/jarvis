// Opens and types into other programs. User text is always passed as data (env/argv), never spliced into a script.
const { execFile, spawn } = require('child_process');
const os = process.platform;
const run = (cmd, args, env = {}, timeout = 15000) => new Promise((ok, no) => execFile(cmd, args, { env: { ...process.env, ...env }, windowsHide: true, timeout }, (e, out, err) => e ? no(new Error((err || e.message).trim().split('\n')[0])) : ok(out.trim())));
const ps = (script, env, ms) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', "$ErrorActionPreference='Stop';" + script], env, ms);
const as = (script, ...args) => run('osascript', ['-e', script, ...args]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PROC = { discord: 'Discord', spotify: 'Spotify', opera: 'opera' };
const sendKeysEscape = s => s.replace(/[+^%~(){}[\]]/g, '{$&}').replace(/\r?\n/g, ' ');

async function open(name) {
  const n = name.toLowerCase();
  if (os === 'win32') return ps(`$a = Get-StartApps | Where-Object { $_.Name -eq $env:J_APP } | Select-Object -First 1
    if (-not $a) { $a = Get-StartApps | Where-Object { $_.Name.ToLower().Contains($env:J_APP.ToLower()) } | Sort-Object { $_.Name.Length } | Select-Object -First 1 }
    if (-not $a) { throw "No app called $env:J_APP is installed" }
    Start-Process ('shell:AppsFolder\\' + $a.AppID); $a.Name`, { J_APP: name });
  if (os === 'darwin') return run('open', ['-a', name]);
  await new Promise((ok, no) => { const c = spawn(n.replace(/\s+/g, '-'), [], { detached: true, stdio: 'ignore' }); c.on('error', () => no(new Error(`No app called ${name} is installed`))); c.on('spawn', () => { c.unref(); ok(); }); });
}
async function focus(app) {
  const p = PROC[app] || app;
  if (os === 'win32') await ps(`$p = Get-Process -Name $env:J_APP -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if (-not $p) { throw "$env:J_APP is not open" }
    if (-not (New-Object -ComObject WScript.Shell).AppActivate($p.Id)) { throw "Could not switch to $env:J_APP" }`, { J_APP: p });
  else if (os === 'darwin') await as('on run a\ntell application (item 1 of a) to activate\nend run', p);
  else await run('xdotool', ['search', '--onlyvisible', '--class', p, 'windowactivate', '--sync']);
  await sleep(350);
}
// Moves, sizes, or closes another program's window. Closing is polite: the program can still ask to save.
async function win(app, op) {
  if (os !== 'win32') throw new Error('Moving other windows works on Windows only');
  await ps(`Add-Type -AssemblyName System.Windows.Forms; Add-Type -Name W -Namespace J -MemberDefinition '[DllImport("user32.dll")] public static extern bool MoveWindow(System.IntPtr h, int x, int y, int w, int t, bool r); [DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int n); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr h); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();'
    [void][J.W]::SetProcessDPIAware(); $n = $env:J_APP.ToLower(); $all = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.ProcessName -ne 'Jarvis' }
    $p = $all | Where-Object { $_.ProcessName.ToLower() -eq $n } | Select-Object -First 1; if (-not $p) { $p = $all | Where-Object { $_.ProcessName.ToLower().Contains($n) -or $_.MainWindowTitle.ToLower().Contains($n) } | Select-Object -First 1 }
    if (-not $p) { throw "$env:J_APP is not open" }; $h = $p.MainWindowHandle; $screens = [System.Windows.Forms.Screen]::AllScreens; $cur = [System.Windows.Forms.Screen]::FromHandle($h)
    switch ($env:J_OP) { 'max' { [void][J.W]::ShowWindow($h, 3) } 'min' { [void][J.W]::ShowWindow($h, 6) } 'restore' { [void][J.W]::ShowWindow($h, 9) } 'close' { [void]$p.CloseMainWindow() }
      default { [void][J.W]::ShowWindow($h, 9); $a = $cur.WorkingArea
        if ($env:J_OP -eq 'other') { $o = $screens | Where-Object { $_.DeviceName -ne $cur.DeviceName } | Select-Object -First 1; if (-not $o) { throw 'You only have one screen' }; $a = $o.WorkingArea; [void][J.W]::MoveWindow($h, $a.X, $a.Y, $a.Width, $a.Height, $true) }
        else { $hw = [int]($a.Width / 2); $hh = [int]($a.Height / 2); $x = $a.X; $y = $a.Y; $w = $hw; $t = $a.Height
          if ($env:J_OP -match 'right') { $x += $hw }; if ($env:J_OP -match 'top|bottom') { $t = $hh; if ($env:J_OP -notmatch 'left|right') { $w = $a.Width } }; if ($env:J_OP -match 'bottom') { $y += $hh }; if ($env:J_OP -eq 'center') { $x += [int]($a.Width / 6); $w = [int]($a.Width * 2 / 3); $y += [int]($a.Height / 8); $t = [int]($a.Height * 3 / 4) }
          [void][J.W]::MoveWindow($h, $x, $y, $w, $t, $true) }; [void][J.W]::SetForegroundWindow($h) } }`, { J_APP: app, J_OP: op });
}
const keys = k => ps('Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait($env:J_KEYS)', { J_KEYS: k });
async function type(text) {
  if (os === 'win32') return ps('Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait($env:J_KEYS)', { J_KEYS: sendKeysEscape(text) });
  if (os === 'darwin') return as('on run a\ntell application "System Events" to keystroke (item 1 of a)\nend run', text);
  return run('xdotool', ['type', '--delay', '15', '--', text]);
}
async function key(k) { // 'enter' | 'quickswitch'
  if (os === 'win32') return ps('Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait($env:J_KEYS)', { J_KEYS: k === 'enter' ? '{ENTER}' : '^k' });
  if (os === 'darwin') return as(k === 'enter' ? 'tell application "System Events" to key code 36' : 'tell application "System Events" to keystroke "k" using command down');
  return run('xdotool', ['key', k === 'enter' ? 'Return' : 'ctrl+k']);
}
// Opens the chat and types the message but does NOT send it, so the user can see who it is going to.
async function discordDraft(to, text) {
  try { await focus('discord'); } catch { await open('Discord'); await sleep(6000); await focus('discord'); }
  await key('quickswitch'); await sleep(500); await type(to); await sleep(1100); await key('enter'); await sleep(900); await type(text);
}
const VK = { play: 0xB3, pause: 0xB3, next: 0xB0, previous: 0xB1, volup: 0xAF, voldown: 0xAE };
async function media(action) {
  if (os === 'win32') return ps(`Add-Type -Name K -Namespace J -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, System.UIntPtr e);'
    1..${/^vol/.test(action) ? 5 : 1} | ForEach-Object { [J.K]::keybd_event(${VK[action]},0,0,[UIntPtr]::Zero); [J.K]::keybd_event(${VK[action]},0,2,[UIntPtr]::Zero) }`);
  if (os === 'darwin') return /^vol/.test(action) ? as(`set volume output volume ((output volume of (get volume settings)) ${action === 'volup' ? '+' : '-'} 10)`) : as(`tell application "Spotify" to ${{ play: 'play', pause: 'pause', next: 'next track', previous: 'previous track' }[action]}`);
  return /^vol/.test(action) ? run('playerctl', ['-p', 'spotify', 'volume', action === 'volup' ? '0.1+' : '0.1-']) : run('playerctl', ['-p', 'spotify', action]);
}
module.exports = { ps, win, keys, open, focus, type, key, media, discordDraft, sendKeysEscape };
