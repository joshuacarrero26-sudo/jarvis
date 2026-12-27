// Finds Opera, Discord and Spotify on this PC by itself, so nothing has to be typed into Settings.
const fs = require('fs'), { ps } = require('./apps');
async function find() {
  const out = { opera: '', discord: false, spotify: false }; if (process.platform !== 'win32') return out;
  try {
    const r = await ps(`$ErrorActionPreference='SilentlyContinue'; $c = @(); $c += (Get-Process -Name opera | Select-Object -First 1).Path
      foreach ($h in 'HKCU:','HKLM:') { $c += (Get-ItemProperty "$h\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\opera.exe").'(default)'
        Get-ChildItem "$h\\Software\\Clients\\StartMenuInternet" | Where-Object { $_.PSChildName -like 'Opera*' } | ForEach-Object { $c += (Get-ItemProperty "$($_.PSPath)\\shell\\open\\command").'(default)' } }
      $sh = New-Object -ComObject WScript.Shell; foreach ($d in "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs", "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs", [Environment]::GetFolderPath('Desktop')) { Get-ChildItem $d -Filter '*Opera*.lnk' -Recurse | ForEach-Object { $c += $sh.CreateShortcut($_.FullName).TargetPath } }
      $c | Where-Object { $_ } | ForEach-Object { 'P ' + $_ }; Get-StartApps | Where-Object { $_.Name -match '^(Discord|Spotify)' } | ForEach-Object { 'A ' + $_.Name }`, {}, 25000);
    for (const l of r.split(/\r?\n/)) { const v = l.slice(2).trim(); if (l[0] === 'A') out[/^discord/i.test(v) ? 'discord' : 'spotify'] = true;
      else if (!out.opera) { const p = (v.match(/^"([^"]+)"/)?.[1] || v.replace(/(\.exe)\b.*$/i, '$1')).replace(/launcher\.exe$/i, 'opera.exe'); if (/opera\.exe$/i.test(p) && fs.existsSync(p)) out.opera = p; } }
  } catch {}
  return out;
}
module.exports = { find };
