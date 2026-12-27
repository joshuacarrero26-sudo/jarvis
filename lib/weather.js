const CODES = { 0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'foggy', 48: 'foggy', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow', 80: 'showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'snow showers', 95: 'thunderstorms', 96: 'thunderstorms with hail', 99: 'thunderstorms with hail' };
const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
let here = null, cache = new Map();
async function locate(city) {
  if (city) {
    const [name, region] = city.split(',').map(s => s.trim());
    const list = (await get('https://geocoding-api.open-meteo.com/v1/search?count=100&name=' + encodeURIComponent(name))).results || [];
    const g = region ? list.find(x => [x.admin1, x.country, x.country_code].some(v => v && v.toLowerCase().startsWith(region.toLowerCase()))) : list[0];
    if (!g) throw new Error('I could not find ' + city);
    return { city: g.name, region: g.admin1, lat: g.latitude, lon: g.longitude, us: g.country_code === 'US' };
  }
  if (here) return here;
  const g = await get('https://ipwho.is/');
  if (!g.success) throw new Error('Location lookup failed. Set your city in Settings.');
  return (here = { city: g.city, region: g.region, lat: g.latitude, lon: g.longitude, us: g.country_code === 'US' });
}
async function weather(city) {
  const p = await locate(city), k = p.lat + ',' + p.lon, c = cache.get(k);
  if (c && Date.now() - c.at < 6e5) return c;
  const d = await get(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=2&timezone=auto&temperature_unit=${p.us ? 'fahrenheit' : 'celsius'}`);
  const day = i => ({ sky: CODES[d.daily.weather_code[i]] || 'mixed', hi: Math.round(d.daily.temperature_2m_max[i]), lo: Math.round(d.daily.temperature_2m_min[i]), rain: d.daily.precipitation_probability_max[i] ?? 0 });
  const w = { zone: d.timezone, at: Date.now(), place: p.city, unit: p.us ? 'F' : 'C', temp: Math.round(d.current.temperature_2m), sky: CODES[d.current.weather_code] || 'mixed', today: day(0), tomorrow: day(1) };
  cache.set(k, w); return w;
}
module.exports = { weather, locate };
