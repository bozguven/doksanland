#!/usr/bin/env node
// Artworks we may use: pictures that museums give away themselves (CC0) of works whose rights have run out. The Met, the Art Institute of Chicago, the Cleveland Museum of Art.
//   node tools/art.mjs [out folder]      reads clients/doksanland/art-requests.txt, one English search a line ("woman yawning")
// Runs on GitHub (art-search.yml), no AI, no key. Result on the branch "art-look": <search>.jpg (contact sheet, numbered) and art.json (artist, year, museum, page, picture).
// Rules: brief.md, "Art". Only artists who died before `DEAD`: 70 years after the death, the rule in Türkiye (FSEK 27).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { slug } from './slug.mjs';
const OUT = process.argv[2] || 'art', N = 12, DEAD = new Date().getFullYear() - 70, UA = { 'User-Agent': 'doksanland-photo-desk/1.0' };
const get = async (u) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`${r.status} ${new URL(u).host}`); return r.json(); };
const q = encodeURIComponent, died = (s) => { const y = String(s || '').match(/\d{4}/g); return y ? +y.at(-1) : null; };
const met = async (s) => { const ids = ((await get(`https://collectionapi.metmuseum.org/public/collection/v1.1/search?hasImages=true&medium=Paintings&limit=14&q=${q(s)}`)).objectIDs || []).slice(0, 14);
  return (await Promise.all(ids.map((i) => get(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${i}`).catch(() => null)))).filter((o) => o?.isPublicDomain && o.primaryImage)
    .map((o) => ({ museum: 'The Met', id: o.objectID, title: o.title, by: o.artistDisplayName, died: died(o.artistEndDate), year: o.objectDate, kind: o.medium, page: o.objectURL, url: o.primaryImage, thumb: o.primaryImageSmall })); };
const aic = async (s) => (await get(`https://api.artic.edu/api/v1/artworks/search?q=${q(s)}&limit=40&fields=id,title,artist_title,artist_display,date_display,image_id,is_public_domain,medium_display`)).data.filter((o) => o.is_public_domain && o.image_id)
    .map((o) => ({ museum: 'Art Institute of Chicago', id: o.id, title: o.title, by: o.artist_title, died: died(o.artist_display), year: o.date_display, kind: o.medium_display, page: `https://www.artic.edu/artworks/${o.id}`, url: `https://www.artic.edu/iiif/2/${o.image_id}/full/1686,/0/default.jpg`, thumb: `https://www.artic.edu/iiif/2/${o.image_id}/full/400,/0/default.jpg` }));
const cma = async (s) => (await get(`https://openaccess-api.clevelandart.org/api/artworks/?q=${q(s)}&cc0=1&has_image=1&type=Painting&limit=14`)).data.filter((o) => o.share_license_status === 'CC0' && o.images?.print)
    .map((o) => ({ museum: 'The Cleveland Museum of Art', id: o.id, title: o.title, by: (o.creators?.[0]?.description || '').split(' (')[0], died: +o.creators?.[0]?.death_year || null, year: o.creation_date, kind: o.technique, page: o.url, url: o.images.print.url, thumb: o.images.web.url }));
fs.mkdirSync(OUT, { recursive: true }); const all = {};
for (const s of fs.readFileSync('clients/doksanland/art-requests.txt', 'utf8').split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#'))) {
  const key = slug(s), T = await Promise.all([met, aic, cma].map((f) => f(s).catch((e) => (console.log(`${s}: ${e.message}`), []))));
  // one from each museum in turn, so no museum fills the sheet; an unknown artist or a late death is left out
  const L = []; for (let k = 0; k < 10; k++) for (const t of T) if (t[k] && t[k].by && t[k].died && t[k].died < DEAD && L.length < N) L.push(t[k]);
  const img = await Promise.all(L.map(async (p) => { try { const r = await fetch(p.thumb, { headers: UA, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return Buffer.from(await r.arrayBuffer()); } catch (e) { console.log(`${s}: no picture from ${p.museum}, ${String(e.message).slice(0, 60)}`); return null; } }));
  let n = 0; for (const [k, p] of L.entries()) { p.n = null; delete p.thumb; if (!img[k]) continue; fs.writeFileSync(`${OUT}/t.img`, img[k]);
    try { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${OUT}/t.img`, '-frames:v', '1', '-vf', `scale=400:500:force_original_aspect_ratio=decrease,pad=400:500:(ow-iw)/2:(oh-ih)/2,drawtext=text='${n + 1}':x=8:y=8:fontsize=44:fontcolor=yellow:box=1:boxcolor=black`, `${OUT}/s${n}.jpg`]); p.n = ++n; } catch { console.log(`${s}: ${p.title} could not be read`); } }
  if (n) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${OUT}/s%d.jpg`, '-vf', `tile=4x${Math.ceil(n / 4)}`, '-frames:v', '1', '-q:v', '3', `${OUT}/${key}.jpg`]);
  for (let i = 0; i < n; i++) fs.unlinkSync(`${OUT}/s${i}.jpg`); fs.rmSync(`${OUT}/t.img`, { force: true });
  all[key] = { search: s, works: L.filter((p) => p.n) }; console.log(`${s}: ${n} to look at (found ${T.map((t) => t.length).join(' + ')})`);
}
fs.writeFileSync(`${OUT}/art.json`, JSON.stringify(all, null, 1));
