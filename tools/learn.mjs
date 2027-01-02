// Turns stats.json into clients/doksanland/learned.md: what gets sent to friends, by desk, format, music and hour. No AI, runs after every count (stats.yml).
// A post counts from 24 hours after it went out. Under 5 posts a group is only a hint; the file says so. analitik and every shift read it.
import { readFileSync, writeFileSync } from 'node:fs'; import { lookOf, typeOf } from './looks.mjs'; import { originOf } from './viral.mjs';
const D = 'clients/doksanland', J = (f) => JSON.parse(readFileSync(`${D}/${f}`, 'utf8'));
const s = J('stats.json'), items = Object.fromEntries(J('campaign.json').items.map((i) => [i.id, i])), now = Date.parse(s.at);
const W = { V: Object.fromEntries(J('visuals.json').map((v) => [v.id, v])), C: J('clips.json').clips, P: J('photos.json').photos };
const P = s.posts.filter((p) => items[p.item] && now - Date.parse(p.at) >= 864e5 && p.reach > 0).map((p) => {
  const i = items[p.item], h = (new Date(p.at).getUTCHours() + 3) % 24;
  return { ...p, i, send: 1000 * (p.shares || 0) / p.reach, save: 1000 * (p.saves || 0) / p.reach, like: 1000 * (p.likes || 0) / p.reach,
    desk: i.desk, format: i.format, look: lookOf(i), type: typeOf(i), star: i.star, trendy: { alone: 'works without the trend', test: 'only for who knows the trend' }[i.trend], work: { ours: 'ours', photo: 'shared photo', video: 'shared video', screen: 'TV, series, film, match' }[originOf(i, W)], music: i.format === 'reel' ? i.audio?.title || 'own sound' : null, hour: h < 11 ? '07-11' : h < 17 ? '11-17' : h < 21 ? '17-21' : '21-24' };
});
const med = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : 0; }, r = (v) => v.toFixed(1);
const L = ['# What we learned from our own numbers', '', `Written by tools/learn.mjs after every count, last ${s.at}. Do not edit by hand: judgement goes into lessons.md.`,
  '', `Posts old enough to count: ${P.length}. Followers: ${s.followers}. "Sends" = shares per 1,000 people reached, the number that decides.`, ''];
if (!P.length) L.push('Nothing to learn yet: no post is 24 hours old with a reach. Follow the brief.');
else {
  L.push(`Middle post: ${r(med(P.map((p) => p.send)))} sends, ${r(med(P.map((p) => p.save)))} saves, ${r(med(P.map((p) => p.like)))} likes per 1,000 reached.`, '');
  for (const [k, name] of [['desk', 'Desk'], ['format', 'Format'], ['look', 'Look'], ['type', 'Lettering'], ['star', 'Who plays in it'], ['trendy', 'Trend'], ['work', 'Whose work'], ['music', 'Music'], ['hour', 'Hour in Istanbul']]) {
    const g = {}; for (const p of P) if (p[k]) (g[p[k]] ||= []).push(p); if (!Object.keys(g).length) continue;
    L.push(`## ${name}`, '', `| ${name} | Posts | Sends | Saves | Reach | Trust |`, '| --- | --- | --- | --- | --- | --- |');
    for (const [n, a] of Object.entries(g).sort((x, y) => med(y[1].map((p) => p.send)) - med(x[1].map((p) => p.send)))) L.push(`| ${n} | ${a.length} | ${r(med(a.map((p) => p.send)))} | ${r(med(a.map((p) => p.save)))} | ${Math.round(med(a.map((p) => p.reach)))} | ${a.length < 5 ? 'hint only' : a.length < 12 ? 'fair' : 'good'} |`);
    L.push('');
  }
  const W3 = P.filter((p) => p.format === 'reel' && p.watch != null).sort((a, b) => b.watch - a.watch);
  if (W3.length) L.push('## Reels: how long people stay', '', 'Watched = average seconds, replays count. Gone = share who swiped away in the first 3 seconds.', '', '| Reel | Reach | Watched | Gone |', '| --- | --- | --- | --- |',
    ...W3.map((p) => `| ${p.item} ${p.i.title} | ${p.reach} | ${p.watch} s | ${p.skip == null ? '?' : p.skip + '%'} |`), '');
  const o = [...P].sort((a, b) => b.send - a.send), row = (p) => `- ${p.item} "${p.i.title}" (${p.desk}, ${p.format}${p.music ? `, ${p.music}` : ''}): ${r(p.send)} sends, reach ${p.reach}`;
  L.push('## Best', '', ...o.slice(0, 5).map(row), ''); if (o.length > 5) L.push('## Weakest', '', ...o.slice(-Math.min(5, o.length - 5)).map(row), '');
}
writeFileSync(`${D}/learned.md`, L.join('\n') + '\n'); console.log(`learned.md: ${P.length} posts`);
