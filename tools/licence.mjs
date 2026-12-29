// Reads author and licence of every Wikimedia photo in photos.json at the source and compares them with what we wrote. Runs on GitHub (photo-search.yml).
// 50 titles in one request: one by one Commons answered "too many requests" and the photos after that went unchecked (29 Dec 2026).
import fs from 'node:fs';
const P = JSON.parse(fs.readFileSync('clients/doksanland/photos.json', 'utf8')).photos, strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); let bad = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(titles) {
  const body = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'extmetadata|user', titles: titles.join('|') });
  for (let n = 0; n < 5; n++) {
    const r = await fetch('https://commons.wikimedia.org/w/api.php', { method: 'POST', body, headers: { 'User-Agent': 'doksanland-licence-check (github.com/bozguven/doksanland)' } }), t = await r.text();
    try { const j = JSON.parse(t); if (j.query) return j.query; } catch {}
    console.log(`Commons did not answer properly (${r.status}), try ${n + 1} of 5`); await wait(15000 * (n + 1));
  }
  throw new Error('Commons gave no answer: the licences were NOT checked');
}
const L = Object.entries(P).filter(([, p]) => /commons\.wikimedia\.org\/wiki\/File:/.test(p.page || '')).map(([k, p]) => ({ k, p, title: decodeURIComponent(p.page.split('/wiki/')[1]).replace(/_/g, ' ') }));
for (let a = 0; a < L.length; a += 50) {
  const part = L.slice(a, a + 50), q = await ask(part.map((x) => x.title)), as = Object.fromEntries((q.normalized || []).map((x) => [x.from, x.to])), pages = Object.values(q.pages);
  for (const { k, p, title } of part) {
    const i = pages.find((x) => x.title === (as[title] || title))?.imageinfo?.[0], m = i?.extmetadata || {}, by = strip(m.Artist?.value), lic = strip(m.LicenseShortName?.value);
    const ok = lic.toLowerCase() === p.license.toLowerCase() && by.toLowerCase().includes(p.by.toLowerCase()); if (!ok) bad++;
    console.log(`${ok ? 'OK  ' : 'DIFF'} ${k} | page: ${title} | author: ${by || '?'} | licence: ${lic || '?'} ${m.LicenseUrl?.value || ''} | asked credit: ${strip(m.Attribution?.value) || 'none'} | ours: ${p.by}, ${p.license}`);
  }
}
console.log(`${L.length} photos checked, ${bad} differ`);
if (bad) process.exitCode = 1;
