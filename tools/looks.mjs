// Variety: which look a post has, who plays in it, and no repeats. Data: clients/doksanland/styles.json. No AI.
//   node tools/looks.mjs            the last and next 7 days, what is too much, which look is due
//   node tools/looks.mjs <id ...>   may this post stand on its day? (campaign.mjs autopilot asks the same)
import fs from 'node:fs';
const D = 'clients/doksanland/', J = (f) => JSON.parse(fs.readFileSync(D + f, 'utf8')), OUT = ['approved', 'publishing', 'published'], PICK = ['oneri', 'konuk'];
export const S = J('styles.json'), V = Object.fromEntries(J('visuals.json').map((v) => [v.id, v]));
export const lookOf = (i) => { if (i.format === 'reel') return i.look || 'klip'; const v = V[(i.visuals || [])[0]]; return !v ? null : v.look || (v.chat ? 'sohbet' : v.photo ? 'foto' : v.kind === 'chart' ? 'grafik' : 'yazi'); };
// the lettering of a photo post or a clip (styles.json "letterings"); a clip's line is the visual <reel>-1-text
export const typeOf = (i) => { const l = lookOf(i); if (l === 'foto') return V[i.visuals[0]].type || 'duz'; const r = l === 'klip' && /^video:reel-(.+)$/.exec((i.visuals || [])[0] || ''); return r ? V[`${r[1]}-1-text`]?.type || 'duz' : null; };
const at = (i) => Date.parse(`${i.date}T${i.time}:00+03:00`), days = (a, b) => Math.abs(at(a) - at(b)) / 864e5;
export const line = (items, me) => items.filter((x) => (x === me || OUT.includes(x.status)) && x.format !== 'story' && /^\d{4}-/.test(x.date)).sort((a, b) => at(a) - at(b));
export function check(items, i) {
  if (i.format === 'story') { const T = (x) => (V[(x.visuals || [])[0]] || {}).type || 'duz', L = items.filter((x) => (x === i || OUT.includes(x.status)) && x.format === 'story' && x.desk === i.desk).sort((a, b) => at(a) - at(b)), k = L.indexOf(i), n = [L[k - 1], L[k + 1]].find((x) => x && T(x) === T(i));
    return n && V[(i.visuals || [])[0]] ? [`same lettering "${T(i)}" as the story ${n.id} beside it`] : []; }
  const no = [], L = line(items, i), k = L.indexOf(i), look = lookOf(i), near = [L[k - 1], L[k + 1]].filter(Boolean);
  if (!S.stars[i.star]) no.push(`"star" is missing: who plays in it? ${Object.keys(S.stars).join(', ')}`);
  if (!S.looks[look]) no.push(`unknown look "${look}"`);
  const type = typeOf(i); if (type && !S.letterings[type]) no.push(`unknown lettering "${type}"`);
  if (PICK.includes(i.desk)) return no;   // the choosers' ideas are taken as they are, the posts around them give way
  // the designer's choice: at least three ways tried, one of them taken, and why (tasarim.md, "Three ways, one winner")
  if (i.status === 'ready') { const d = i.design || {}, t = new Set(d.tried || []), known = (x) => S.looks[x] || S.letterings[x]; if (t.size < 3 || ![...t].every(known) || !(t.has(look) || t.has(type)) || (d.why || '').length < 20) no.push('"design" is missing: { tried: [three looks or letterings, the winner among them], why: "one sentence" }'); }
  if (type) { const P = L.filter(typeOf), p = P.indexOf(i), n = [P[p - 1], P[p + 1]].filter(Boolean).find((x) => typeOf(x) === type); if (n) no.push(`same lettering "${type}" as ${n.id}, the photo post beside it`); }
  if (i.star === 'hayvan') { const n = near.find((x) => x.star === 'hayvan' && days(x, i) < 2); if (n) no.push(`animal right beside ${n.id}, also an animal`);
    const w = L.slice(Math.max(0, k - 4), k + 5); if (w.length > 5 && w.filter((x) => x.star === 'hayvan').length > Math.ceil(w.length / 3)) no.push(`too many animals around it (${w.filter((x) => x.star === 'hayvan').length} of ${w.length})`); }
  if (['foto', 'klip'].includes(look)) { for (let a = Math.max(0, k - 2); a <= k; a++) { const w = L.slice(a, a + 3); if (w.length === 3 && w.every((x) => lookOf(x) === look)) { no.push(`three times "${look}" in a row`); break; } } }
  else { const n = L.find((x) => x !== i && lookOf(x) === look && days(x, i) < (S.looks[look]?.rest || 5)); if (n) no.push(`the look "${look}" was used by ${n.id} less than ${S.looks[look]?.rest || 5} days away`); }
  return no;
}
export function report(items, now = Date.now()) {
  const W = line(items).filter((i) => Math.abs(at(i) - now) < 7 * 864e5), next = W.filter((i) => at(i) > now), N = (a, f) => a.reduce((o, i) => (o[f(i) || '?'] = (o[f(i) || '?'] || 0) + 1, o), {}), last = {};
  for (const i of line(items)) last[lookOf(i)] = i; const due = Object.keys(S.looks).filter((l) => !next.some((i) => lookOf(i) === l)).sort((a, b) => (last[a] ? at(last[a]) : 0) - (last[b] ? at(last[b]) : 0));
  return { posts: W.length, stars: N(W, (i) => i.star), looks: N(W, lookOf), types: N(W.filter(typeOf), typeOf), next: next.length, next_stars: N(next, (i) => i.star), next_looks: N(next, lookOf), next_types: N(next.filter(typeOf), typeOf), due, bad: [...next, ...items.filter((i) => i.format === 'story' && OUT.includes(i.status) && at(i) > now)].map((i) => ({ id: i.id, why: check(items, i) })).filter((x) => x.why.length) };
}
if (process.argv[1]?.endsWith('looks.mjs')) {
  const items = J('campaign.json').items, ids = process.argv.slice(2);
  if (ids.length) for (const id of ids) { const i = items.find((x) => x.id === id.toUpperCase()), no = i ? check(items, i) : ['unknown id']; console.log(`${id}: ${no.length ? no.join(' · ') : `ok (${lookOf(i)}, ${i.star})`}`); if (no.length) process.exitCode = 1; }
  else { const r = report(items), p = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
    console.log(`Last and next 7 days, ${r.posts} posts. Who plays: ${p(r.stars)}. Looks: ${p(r.looks)}\nStill to come, ${r.next} posts. Who plays: ${p(r.next_stars)} (animals at most 1 in 3). Looks: ${p(r.next_looks)} (at least 5 different)\nLetterings on photos and clips, still to come: ${p(r.next_types)}. Never used there: ${Object.keys(S.letterings).filter((t) => !r.next_types[t]).join(', ')}`);
    console.log(`Not used in the next 7 days, longest away first: ${r.due.join(', ')}`); for (const b of r.bad) console.log(`TOO MUCH ${b.id}: ${b.why.join(' · ')}`); }
}
