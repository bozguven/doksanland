#!/usr/bin/env node
// Finds real photos we are allowed to use. Prints candidates; you still open the page and check before adding one to photos.json.
//   node tools/photos.mjs "old television carpet" [--n 12] [--json]
// With PEXELS_API_KEY in the environment: Pexels (free licence). Without it: Openverse, only CC0, public domain and CC BY.
const args = process.argv.slice(2);
const nAt = args.indexOf('--n'), n = nAt > -1 ? +args[nAt + 1] : 12;
const q = args.filter((a, i) => !a.startsWith('--') && i !== nAt + 1 || (nAt < 0 && !a.startsWith('--'))).join(' ');
if (!q) { console.error('usage: node tools/photos.mjs "<words>" [--n 12] [--json]'); process.exit(1); }
const get = async (u, headers = {}) => { const r = await fetch(u, { headers: { 'User-Agent': 'doksanland-photo-desk/1.0', ...headers } }); if (!r.ok) throw new Error(`${r.status} ${u.split('?')[0]}`); return r.json(); };
let out;
if (process.env.PEXELS_API_KEY) {
  const j = await get(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=portrait&size=medium&per_page=${n}`, { Authorization: process.env.PEXELS_API_KEY });
  out = j.photos.map((p) => ({ source: 'pexels', id: p.id, by: p.photographer, license: 'Pexels License', page: p.url, url: `${p.src.original}?auto=compress&cs=tinysrgb&w=1600`, shows: p.alt, size: `${p.width}x${p.height}` }));
} else {
  const j = await get(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license=cc0,pdm,by&category=photograph&page_size=${Math.min(n * 2, 20)}`);
  out = j.results.filter((p) => Math.min(p.width || 0, p.height || 0) >= 1000).slice(0, n).map((p) => ({ source: p.source, id: p.id, by: p.creator, license: p.license === 'by' ? `CC BY ${p.license_version}` : p.license === 'cc0' ? 'CC0' : 'Public domain', page: p.foreign_landing_url, url: p.url, shows: p.title, size: `${p.width}x${p.height}` }));
}
if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
else for (const p of out) console.log(`${p.id} · ${p.license} · ${p.by} · ${p.size} · ${p.shows}\n   ${p.page}`);
if (!out.length) console.log('nothing found');
