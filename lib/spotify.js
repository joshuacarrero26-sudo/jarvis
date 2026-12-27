// Optional Spotify account link (PKCE, no secret). Needed only for "play <specific song>"; Spotify requires Premium for it.
const http = require('http'), crypto = require('crypto');
const PORT = 43821, REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const b64 = b => b.toString('base64url');
class Spotify {
  constructor(store) { this.store = store; } // store.get()/set(token)
  async token(params) {
    const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams(params) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error_description || 'Spotify login failed');
    const old = this.store.get() || {};
    this.store.set({ access: j.access_token, refresh: j.refresh_token || old.refresh, exp: Date.now() + j.expires_in * 1000 - 60000, id: params.client_id });
  }
  link(clientId, openUrl) {
    const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(16));
    return new Promise((ok, no) => {
      const srv = http.createServer(async (q, res) => {
        const u = new URL(q.url, REDIRECT); if (u.pathname !== '/callback') return res.writeHead(404).end();
        if (u.searchParams.get('state') !== state) return res.writeHead(400).end('Bad state');
        try { if (!u.searchParams.get('code')) throw new Error('Spotify access was declined');
          await this.token({ grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier });
          res.end('Spotify is linked. You can close this tab.'); ok();
        } catch (e) { res.end('Could not link Spotify.'); no(e); } finally { srv.close(); clearTimeout(tm); }
      });
      const tm = setTimeout(() => { srv.close(); no(new Error('Spotify login timed out')); }, 180000);
      srv.on('error', no);
      srv.listen(PORT, '127.0.0.1', () => openUrl('https://accounts.spotify.com/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: REDIRECT, state, scope: 'user-modify-playback-state user-read-playback-state', code_challenge_method: 'S256', code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()) })));
    });
  }
  async api(method, path, body) {
    let t = this.store.get(); if (!t) return null;
    if (Date.now() > t.exp) { await this.token({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: t.id }); t = this.store.get(); }
    const r = await fetch('https://api.spotify.com/v1' + path, { method, headers: { Authorization: 'Bearer ' + t.access, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    const text = await r.text(); let j = {}; try { j = JSON.parse(text); } catch {}
    if (!r.ok) throw new Error(j.error?.message || 'Spotify error ' + r.status); return j;
  }
  async play(query) {
    const s = await this.api('GET', '/search?type=track&limit=1&q=' + encodeURIComponent(query.replace(/ by /i, ' '))); if (!s) return null;
    const tr = s.tracks?.items?.[0]; if (!tr) throw new Error('No song found for ' + query);
    const { devices } = await this.api('GET', '/me/player/devices'), d = devices.find(x => x.is_active) || devices.find(x => x.type === 'Computer') || devices[0];
    if (!d) throw new Error('Open Spotify first so I have something to play on');
    await this.api('PUT', '/me/player/play?device_id=' + d.id, { uris: [tr.uri] });
    return `${tr.name} by ${tr.artists.map(a => a.name).join(', ')}`;
  }
}
module.exports = { Spotify, REDIRECT };
