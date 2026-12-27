// Optional ElevenLabs voices, using the person's own account and key.
const API = 'https://api.elevenlabs.io/';
async function check(r) { if (r.ok) return r; let m = ''; try { const d = (await r.json()).detail; m = typeof d === 'string' ? d : d?.message || ''; } catch {} throw new Error(r.status === 401 && !m ? 'ElevenLabs did not accept that key' : 'ElevenLabs: ' + (m || 'error ' + r.status)); }
const reach = p => p.catch(e => { throw e instanceof TypeError || /abort|timeout/i.test(e.name) ? new Error("I can't reach ElevenLabs. Check the internet connection") : e; });
async function voices(key, get = fetch) { const r = await check(await reach(get(API + 'v1/voices', { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(15000) }))); return (await r.json()).voices.sort((a, b) => (a.category === 'premade') - (b.category === 'premade')).map(v => ({ id: v.voice_id, name: v.name, mine: v.category !== 'premade' })); }
async function speak(key, id, text, speed = 1, get = fetch) {
  const r = await check(await reach(get(`${API}v1/text-to-speech/${encodeURIComponent(id)}?output_format=pcm_22050`, { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', ...(speed !== 1 && { voice_settings: { speed: Math.max(.7, Math.min(1.2, speed)) } }) }), signal: AbortSignal.timeout(20000) })));
  const b = Buffer.from(await r.arrayBuffer()), s = new Float32Array(b.length >> 1); for (let i = 0; i < s.length; i++) s[i] = b.readInt16LE(i * 2) / 32768; return { samples: s, rate: 22050 };
}
module.exports = { voices, speak };
