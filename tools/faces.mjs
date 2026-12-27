#!/usr/bin/env node
// Real photos of famous people that we may use: Wikimedia Commons only, because volunteers check the licences there. CC0, public domain and CC BY; never SA, NC or ND.
//   node tools/faces.mjs [out folder]      reads clients/doksanland/face-requests.txt, one name a line, "Name | extra words" narrows it
// Runs on GitHub (face-search.yml), no AI, no key. Result on the branch "face-look": <name>.jpg (contact sheet, numbered) and faces.json (author, licence, page, date).
// A free licence settles the photographer's right. The rules for the person's right: brief.md, "Famous people".
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const OUT = process.argv[2] || 'faces', N = 8, UA = { 'User-Agent': 'doksanland-photo-desk/1.0' };
const strip = (h = '') => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), wait = (ms) => new Promise((f) => setTimeout(f, ms));
export const slug = (s) => s.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Wikimedia asks fast readers to slow down (429): wait as long as it says, then go on
const ask = async (u) => { for (let t = 0; ; t++) { const r = await fetch(u, { headers: UA }); if (r.status !== 429 || t > 3) return r; await wait(Math.min(60, +r.headers.get('retry-after') || 15 * (t + 1)) * 1000); } };
const api = async (search) => {
  const r = await ask('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrnamespace: 6, gsrlimit: 50, gsrsearch: search, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 500 }));
  if (!r.ok) throw new Error(`commons ${r.status}`);
  return Object.values((await r.json()).query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => { const f = p.imageinfo[0], m = f.extmetadata;
    return { id: p.pageid, title: p.title.slice(5), by: strip(m.Artist?.value), license: strip(m.LicenseShortName?.value), asked_credit: strip(m.Attribution?.value) || null, taken: strip(m.DateTimeOriginal?.value).slice(0, 40), limits: strip(m.Restrictions?.value) || null, about: strip(m.ImageDescription?.value).slice(0, 160), page: f.descriptionurl, url: f.url, thumb: f.thumburl, w: f.width, h: f.height }; });
};
const free = (p) => /^(CC0|Public domain|PDM|CC BY \d)/i.test(p.license) && Math.min(p.w, p.h) >= 900;
fs.mkdirSync(OUT, { recursive: true });
const all = {};
for (const row of fs.readFileSync('clients/doksanland/face-requests.txt', 'utf8').split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#'))) {
  const [name, extra = ''] = row.split('|').map((x) => x.trim()), key = slug(name), seen = new Map(); let shared = 0;
  try {
    for (const lic of ['haslicense:attribution', 'haslicense:unrestricted', '']) { for (const p of await api(`"${name}" ${extra} filetype:bitmap ${lic}`.replace(/\s+/g, ' '))) { if (/^CC BY-SA/i.test(p.license)) shared++; if (free(p)) seen.set(p.id, p); } await wait(1200); }
  } catch (e) { console.log(`FAILED ${name}: ${e.message}`); continue; }
  const L = [...seen.values()].sort((a, b) => (b.taken.match(/\d{4}/)?.[0] || 0) - (a.taken.match(/\d{4}/)?.[0] || 0)).slice(0, N); all[key] = { name, photos: L };
  console.log(`${name}: ${L.length} to look at (${shared} more only under CC BY-SA)`);
  const files = [];
  for (const [i, p] of L.entries()) { const r = await ask(p.thumb); await wait(700); if (!r.ok) { p.n = i + 1; p.thumb_failed = r.status; continue; } const f = `${OUT}/t${i}.img`; fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); p.n = i + 1;
    try { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', f, '-frames:v', '1', '-vf', `scale=360:450:force_original_aspect_ratio=decrease,pad=360:450:(ow-iw)/2:(oh-ih)/2,drawtext=text='${i + 1}':x=8:y=8:fontsize=44:fontcolor=yellow:box=1:boxcolor=black`, `${OUT}/s${files.length}.jpg`]); files.push(1); } catch (e) { p.thumb_failed = 'ffmpeg'; } fs.unlinkSync(f); }
  if (files.length) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${OUT}/s%d.jpg`, '-vf', `tile=4x${Math.ceil(files.length / 4)}`, '-frames:v', '1', '-q:v', '3', `${OUT}/${key}.jpg`]);
  files.forEach((_, i) => fs.unlinkSync(`${OUT}/s${i}.jpg`)); L.forEach((p) => delete p.thumb);
}
fs.writeFileSync(`${OUT}/faces.json`, JSON.stringify(all, null, 1));
