// Reads author and licence of every Wikimedia photo in photos.json at the source and compares them with what we wrote. Runs on GitHub (photo-search.yml).
import fs from 'node:fs';
const P = JSON.parse(fs.readFileSync('clients/doksanland/photos.json', 'utf8')).photos, strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); let bad = 0;
for (const [k, p] of Object.entries(P).filter(([, p]) => /commons\.wikimedia\.org\/wiki\/File:/.test(p.page || ''))) {
  const title = decodeURIComponent(p.page.split('/wiki/')[1]).replace(/_/g, ' ');
  const j = await (await fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'extmetadata|user', titles: title }), { headers: { 'User-Agent': 'doksanland-licence-check (github.com/bozguven/doksanland)' } })).json();
  const i = Object.values(j.query.pages)[0].imageinfo?.[0], m = i?.extmetadata || {}, by = strip(m.Artist?.value), lic = strip(m.LicenseShortName?.value);
  const ok = lic.toLowerCase() === p.license.toLowerCase() && by.toLowerCase().includes(p.by.toLowerCase()); if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'DIFF'} ${k} | page: ${title} | author: ${by || '?'} | licence: ${lic || '?'} ${m.LicenseUrl?.value || ''} | asked credit: ${strip(m.Attribution?.value) || 'none'} | ours: ${p.by}, ${p.license}`);
}
if (bad) process.exitCode = 1;
