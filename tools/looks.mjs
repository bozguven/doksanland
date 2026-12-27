// Variety: which look a post has, who plays in it, and no repeats. Data: clients/doksanland/styles.json. No AI.
//   node tools/looks.mjs            the last and next 7 days, what is too much, which look is due
//   node tools/looks.mjs <id ...>   may this post stand on its day? (campaign.mjs autopilot asks the same)
import fs from 'node:fs';
const D = 'clients/doksanland/', J = (f) => JSON.parse(fs.readFileSync(D + f, 'utf8')), OUT = ['approved', 'publishing', 'published'], PICK = ['oneri', 'konuk'];
export const S = J('styles.json'), V = Object.fromEntries(J('visuals.json').map((v) => [v.id, v]));
export const lookOf = (i) => { if (i.format === 'reel') return i.look || 'klip'; const v = V[(i.visuals || [])[0]]; return !v ? null : v.look || (v.chat ? 'sohbet' : v.photo ? 'foto' : v.kind === 'chart' ? 'grafik' : 'yazi'); };
const at = (i) => Date.parse(`${i.date}T${i.time}:00+03:00`), days = (a, b) => Math.abs(at(a) - at(b)) / 864e5;
export const line = (items, me) => items.filter((x) => (x === me || OUT.includes(x.status)) && x.format !== 'story' && /^\d{4}-/.test(x.date)).sort((a, b) => at(a) - at(b));
export function check(items, i) {
  if (i.format === 'story') return []; const no = [], L = line(items, i), k = L.indexOf(i), look = lookOf(i), near = [L[k - 1], L[k + 1]].filter(Boolean);
  if (!S.stars[i.star]) no.push(`"star" is missing: who plays in it? ${Object.keys(S.stars).join(', ')}`);
  if (!S.looks[look]) no.push(`unknown look "${look}"`);
  if (PICK.includes(i.desk)) return no;   // the choosers' ideas are taken as they are, the posts around them give way
  if (i.star === 'hayvan') { const n = near.find((x) => x.star === 'hayvan' && days(x, i) < 2); if (n) no.push(`animal right beside ${n.id}, also an animal`);
    const w = L.slice(Math.max(0, k - 4), k + 5); if (w.length > 5 && w.filter((x) => x.star === 'hayvan').length > Math.ceil(w.length / 3)) no.push(`too many animals around it (${w.filter((x) => x.star === 'hayvan').length} of ${w.length})`); }
  if (['foto', 'klip'].includes(look)) { for (let a = Math.max(0, k - 2); a <= k; a++) { const w = L.slice(a, a + 3); if (w.length === 3 && w.every((x) => lookOf(x) === look)) { no.push(`three times "${look}" in a row`); break; } } }
  else { const n = L.find((x) => x !== i && lookOf(x) === look && days(x, i) < 5); if (n) no.push(`the look "${look}" was used by ${n.id} less than 5 days away`); }
  return no;
}
export function report(items, now = Date.now()) {
  const W = line(items).filter((i) => Math.abs(at(i) - now) < 7 * 864e5), next = W.filter((i) => at(i) > now), N = (a, f) => a.reduce((o, i) => (o[f(i) || '?'] = (o[f(i) || '?'] || 0) + 1, o), {}), last = {};
  for (const i of line(items)) last[lookOf(i)] = i; const due = Object.keys(S.looks).filter((l) => !next.some((i) => lookOf(i) === l)).sort((a, b) => (last[a] ? at(last[a]) : 0) - (last[b] ? at(last[b]) : 0));
  return { posts: W.length, stars: N(W, (i) => i.star), looks: N(W, lookOf), next: next.length, next_stars: N(next, (i) => i.star), next_looks: N(next, lookOf), due, bad: next.map((i) => ({ id: i.id, why: check(items, i) })).filter((x) => x.why.length) };
}
if (process.argv[1]?.endsWith('looks.mjs')) {
  const items = J('campaign.json').items, ids = process.argv.slice(2);
  if (ids.length) for (const id of ids) { const i = items.find((x) => x.id === id.toUpperCase()), no = i ? check(items, i) : ['unknown id']; console.log(`${id}: ${no.length ? no.join(' · ') : `ok (${lookOf(i)}, ${i.star})`}`); if (no.length) process.exitCode = 1; }
  else { const r = report(items), p = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
    console.log(`Last and next 7 days, ${r.posts} posts. Who plays: ${p(r.stars)}. Looks: ${p(r.looks)}\nStill to come, ${r.next} posts. Who plays: ${p(r.next_stars)} (animals at most 1 in 3). Looks: ${p(r.next_looks)} (at least 5 different)`);
    console.log(`Not used in the next 7 days, longest away first: ${r.due.join(', ')}`); for (const b of r.bad) console.log(`TOO MUCH ${b.id}: ${b.why.join(' · ')}`); }
}
