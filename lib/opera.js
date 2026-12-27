// Works the person's own everyday Opera on Windows, the way a hand would: real windows, real keys, and Windows' accessibility tree to find buttons.
// Everything the user says is passed as data (environment variables), never as script.
const { spawn } = require('child_process'); const { ps, focus, type, keys } = require('./apps'); const { RISKY, MONEY, operaPath } = require('./browser');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UIA = `Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes; $A=[System.Windows.Automation.AutomationElement]; $S=[System.Windows.Automation.TreeScope]; $C=[System.Windows.Automation.Condition];
$n = if ($env:J_PROC) { $env:J_PROC.ToLower() } else { 'opera' }; $ids = @{}; Get-Process | ForEach-Object { $ids[$_.Id] = $_.ProcessName.ToLower() }
$tops = @($A::RootElement.FindAll($S::Children, $C::TrueCondition) | Where-Object { $ids[$_.Current.ProcessId] -ne 'jarvis' }); $w = $tops | Where-Object { $ids[$_.Current.ProcessId] -eq $n -and $_.Current.Name } | Select-Object -First 1
if (-not $w -and $n -ne 'opera') { $w = $tops | Where-Object { $_.Current.Name.ToLower().Contains($n) -or $ids[$_.Current.ProcessId].Contains($n) } | Select-Object -First 1 }; if (-not $w) { throw "$n is not open" }
function Find($types) { $want = $env:J_NAME.ToLower(); $ord = @{first=0;second=1;third=2;fourth=3;fifth=4}; $first = $want.Split(' ')[0]
  for ($try = 0; $try -lt 4; $try++) { $all = @($w.FindAll($S::Descendants, $C::TrueCondition) | Where-Object { $t = $_.Current; ($types -contains $t.ControlType.ProgrammaticName.Replace('ControlType.','')) -and $t.IsEnabled -and -not $t.IsOffscreen })
    if ($all.Count -gt 0 -and $types -contains 'Hyperlink' -and $ord.ContainsKey($first)) { $doc = $w.FindFirst($S::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, [System.Windows.Automation.ControlType]::Document))); if ($doc) { $links = @($all | Where-Object { $_.Current.ControlType.ProgrammaticName -eq 'ControlType.Hyperlink' -and $_.Current.Name.Length -gt 20 -and $_.Current.BoundingRectangle.Top -ge $doc.Current.BoundingRectangle.Top }); if ($links.Count -gt $ord[$first]) { return $links[$ord[$first]] } } }
    $m = $all | Where-Object { $_.Current.Name.ToLower() -eq $want } | Select-Object -First 1; if (-not $m) { $m = $all | Where-Object { $_.Current.Name.ToLower().Contains($want) } | Sort-Object { $_.Current.Name.Length } | Select-Object -First 1 }
    if ($m) { return $m }; Start-Sleep -Milliseconds 500 } }
`;
const CLICKABLE = "@('Button','Hyperlink','TabItem','TreeItem','DataItem','CheckBox','RadioButton','MenuItem','ListItem','SplitButton','ComboBox')";
const KEYS = { new: '^t', close: '^w', next: '^{TAB}', previous: '^+{TAB}', reopen: '^+t', refresh: '{F5}', back: '%{LEFT}', forward: '%{RIGHT}', zoomin: '^{ADD}', zoomout: '^{SUBTRACT}', fullscreen: '{F11}', top: '^{HOME}', bottom: '^{END}' };
class Opera {
  constructor(getPath) { this.getPath = getPath; this.proc = 'opera'; }
  exe() { const e = operaPath(this.getPath()); if (!e) throw new Error("I can't find Opera. Set its location in Settings"); return e; }
  launch(...args) { return new Promise((ok, no) => { const c = spawn(this.exe(), ['--force-renderer-accessibility', ...args], { detached: true, stdio: 'ignore' }); c.on('error', no); c.on('spawn', () => { c.unref(); ok(); }); }); }
  async front() { try { await focus('opera'); } catch { await this.launch(); for (let i = 0; ; i++) { await sleep(700); try { return await focus('opera'); } catch (e) { if (i > 14) throw e; } } } }
  async page() { return { bringToFront: () => this.front() }; }
  async open(url) { const u = new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url); await this.launch(u.href); await sleep(900); await this.front(); return u.hostname.replace(/^www\./, ''); }
  search(site, q) { return this.open(site === 'ytmusic' ? 'https://music.youtube.com/search?q=' + encodeURIComponent(q) : site === 'youtube' ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) : 'https://www.google.com/search?q=' + encodeURIComponent(q)); }
  async clickInfo(label) {
    await this.front(); const [name, page = ''] = (await ps(UIA + `$e = Find ${CLICKABLE}; if (-not $e) { throw "I don't see that on this page" }; ($e.Current.Name -replace '\\s+',' '); $w.Current.Name`, { J_NAME: label, J_PROC: this.proc }, 25000)).split(/\r?\n/);
    return { name, risky: RISKY.test(name + ' ' + label) || MONEY.test(page), click: async () => { await this.front(); await ps(UIA + `$e = Find ${CLICKABLE}; if (-not $e) { throw 'That button is gone' }; if (($e.Current.Name -replace '\\s+',' ').Trim() -ne $env:J_EXACT) { throw 'The page changed, so I stopped' }
      $q = $null; if ($e.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$q)) { $q.Invoke() } elseif ($e.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$q)) { $q.Select() } elseif ($e.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$q)) { $q.Toggle() } else { $e.SetFocus(); Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}') }`, { J_NAME: label, J_EXACT: name.trim(), J_PROC: this.proc }, 25000); } };
  }
  async fill(text, field) {
    await this.front(); const secret = 'if ($e.Current.IsPassword) { throw "I don\'t type passwords. Please enter that yourself" }';
    if (field) await ps(UIA + `$e = Find @('Edit','ComboBox','Document'); if (-not $e) { throw "I don't see that box" }; ${secret}; $e.SetFocus()`, { J_NAME: field, J_PROC: this.proc }, 25000);
    else await ps(UIA + `$e = $A::FocusedElement; ${secret}`, { J_NAME: '', J_PROC: this.proc });
    await type(text);
  }
  async enterInfo() { await this.front(); const n = await ps(UIA + '$A::FocusedElement.Current.Name', { J_NAME: '', J_PROC: this.proc }); return { risky: !/search|address|buscar/i.test(n), press: async () => { await this.front(); await keys('{ENTER}'); } }; }
  async scroll(dir) { await this.front(); await keys(dir === 'up' ? '{PGUP}' : '{PGDN}'); }
  async back() { return this.tab('back'); }
  async tab(a) { await this.front(); await keys(KEYS[a]); }
  async read() { await this.front(); const t = await ps(UIA + `$d = $w.FindFirst($S::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, [System.Windows.Automation.ControlType]::Document))); if (-not $d) { throw "I can't read this page" }; $q = $null; $d.Current.Name; if ($d.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$q)) { $q.DocumentRange.GetText(6000) } else { throw "I can't read this page" }`, { J_NAME: '', J_PROC: this.proc }, 25000); const [title, ...rest] = t.split(/\r?\n/); return { title, url: 'Opera', text: rest.join('\n') }; }
}
// The same hands inside any other program: Discord, Spotify, Settings, Notepad and so on.
class InApp extends Opera {
  constructor(name) { super(() => ''); this.proc = /^(file )?explorer$/.test(name) ? 'explorer' : name.toLowerCase(); }
  async front() { await ps(UIA + '$w.SetFocus()', { J_PROC: this.proc }, 20000); await sleep(250); }
}
module.exports = { UIA, Opera, InApp, KEYS };
