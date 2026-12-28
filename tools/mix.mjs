// The desk shares follow what people really like. No AI. stats.yml runs it after every count; it changes something at most once a week, on Mondays.
//   node tools/mix.mjs            what the numbers would change now (writes only the note)
//   node tools/mix.mjs --weekly   on a Monday, once: writes the new shares into room.json
// Liking = sends (60%), likes (25%) and saves (15%) per person reached, each compared with our own average. A desk with little reach is pulled
// towards the average and its luckiest post does not count, so one hit changes nothing. A step is at most 5 points a week; every desk keeps a small place, or we would never learn.
import { readFileSync, writeFileSync } from 'node:fs'; import { originOf } from './viral.mjs';
const D = 'clients/doksanland/', J = (f) => JSON.parse(readFileSync(D + f, 'utf8'));
const MIN_POSTS = 20, MIN_REACH = 3000, MIN_DESK = 4, STEP = 5, PULL = 400, FLOOR = { gundem: 20, trend: 10, mizah: 10, yasam: 5, magazin: 5, sanat: 5, nostalji: 5, yapay: 5, repost: 0 }, CEIL = 40, TOP = { yapay: 15 }; // a page of real photos
export function next(mix, posts) {
  const tot = posts.reduce((a, p) => ({ r: a.r + p.reach, s: a.s + (p.shares || 0), l: a.l + (p.likes || 0), v: a.v + (p.saves || 0) }), { r: 0, s: 0, l: 0, v: 0 }), score = {};
  for (const d of Object.keys(mix)) {
    const all4 = posts.filter((p) => p.desk === d).sort((a, b) => (b.shares || 0) / b.reach - (a.shares || 0) / a.reach), P = all4.slice(1); if (all4.length < MIN_DESK) { score[d] = null; continue; }
    const r = P.reduce((a, p) => a + p.reach, 0), rel = (k, all) => all ? (P.reduce((a, p) => a + (p[k] || 0), 0) + PULL * all / tot.r) / (r + PULL) / (all / tot.r) : 1;
    score[d] = 0.6 * rel('shares', tot.s) + 0.25 * rel('likes', tot.l) + 0.15 * rel('saves', tot.v);
  }
  // Points that leave the weaker desks go to the stronger ones, so the sum stays 100. A desk with too few posts keeps its share.
  const want = {}; for (const [d, m] of Object.entries(mix)) want[d] = score[d] == null ? 0 : Math.max(Math.min(m * (score[d] - 1), STEP, (TOP[d] ?? CEIL) - m), -STEP, FLOOR[d] - m);
  const up = Object.values(want).reduce((a, v) => a + Math.max(0, v), 0), down = -Object.values(want).reduce((a, v) => a + Math.min(0, v), 0), n = Math.min(up, down), out = {};
  for (const [d, m] of Object.entries(mix)) out[d] = Math.round(m + (want[d] > 0 ? want[d] * n / up : want[d] < 0 ? want[d] * n / down : 0));
  const top = Object.keys(out).sort((a, b) => out[b] - out[a])[0]; out[top] += Object.values(mix).reduce((a, v) => a + v, 0) - Object.values(out).reduce((a, v) => a + v, 0);
  return { mix: out, score };
}
// How much of the page is other people's work (Bertuğ, 28 Dec 2026: follow it and play with the share). `shared` in room.json is the aim in percent.
// Shared posts against our own: liking as above, and how many people the middle post reached, because Instagram may show shared work to fewer strangers.
// Needs 5 counted posts of each kind; the best one of each does not count; at most 10 points a week, between 15 and 65 (tools/viral.mjs stops at two in three).
export function sharedAim(aim, posts) {
  const G = [posts.filter((p) => p.shared), posts.filter((p) => !p.shared)]; if (G.some((g) => g.length < 5)) return { aim, score: null };
  const med = (a) => { const b = a.map((p) => p.reach).sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const sum = (a, k) => a.reduce((n, p) => n + (p[k] || 0), 0), all = (k) => sum(posts, k) / sum(posts, 'reach');
  const like = (g) => { const a = [...g].sort((x, y) => (y.shares || 0) / y.reach - (x.shares || 0) / x.reach).slice(1), r = sum(a, 'reach'), rel = (k) => all(k) ? (sum(a, k) + PULL * all(k)) / (r + PULL) / all(k) : 1; return 0.6 * rel('shares') + 0.25 * rel('likes') + 0.15 * rel('saves'); };
  const score = Math.sqrt(like(G[0]) / Math.max(like(G[1]), 0.1) * Math.min(2, Math.max(0.5, med(G[0]) / med(G[1]))));
  return { aim: Math.min(65, Math.max(15, Math.round(aim + Math.min(10, Math.max(-10, aim * (score - 1)))))), score };
}
if (process.argv[1]?.endsWith('mix.mjs')) {
  const s = J('stats.json'), room = J('room.json'), by = Object.fromEntries(J('campaign.json').items.map((i) => [i.id, i])), now = Date.parse(s.at), day = new Date(now + 3 * 36e5), today = day.toISOString().slice(0, 10);
  const posts = s.posts.filter((p) => by[p.item] && !['oneri', 'konuk'].includes(by[p.item].desk) &&   // the choosers' picks do not move the shares
     p.reach > 0 && now - Date.parse(p.at) >= 864e5 && now - Date.parse(p.at) < 60 * 864e5).map((p) => ({ ...p, desk: by[p.item].desk }));
  const W = { V: Object.fromEntries(J('visuals.json').map((v) => [v.id, v])), C: J('clips.json').clips, P: J('photos.json').photos };
  const every = s.posts.filter((p) => by[p.item] && p.reach > 0 && now - Date.parse(p.at) >= 864e5 && now - Date.parse(p.at) < 60 * 864e5).map((p) => ({ ...p, shared: originOf(by[p.item], W) !== 'ours' }));   // here the choosers' picks count too
  const old = JSON.stringify(room), reach = posts.reduce((a, p) => a + p.reach, 0), enough = posts.length >= MIN_POSTS && reach >= MIN_REACH;
  room.learn = { posts: posts.length, needed: MIN_POSTS, reach, reach_needed: MIN_REACH };
  if (enough) {
    const n = next(room.mix, posts); room.learn.score = Object.fromEntries(Object.entries(n.score).filter(([, v]) => v != null).map(([d, v]) => [d, +v.toFixed(2)]));
    const last = room.mix_history?.at(-1)?.day;
    if (process.argv.includes('--weekly') && day.getUTCDay() === 1 && last !== today) {
      const moved = Object.keys(room.mix).filter((d) => n.mix[d] !== room.mix[d]).map((d) => [d, room.mix[d], n.mix[d]]);
      room.mix_history = [...(room.mix_history || []), { day: today, posts: posts.length, moved }].slice(-26); room.mix = n.mix;
    }
    console.log(JSON.stringify(n));
  } else console.log(`${posts.length} of ${MIN_POSTS} posts, ${reach} of ${MIN_REACH} people: too early to change the shares`);
  const sh = sharedAim(room.shared ?? 40, every); room.learn.shared = { posts: every.filter((p) => p.shared).length, needed: 5, ...(sh.score && { score: +sh.score.toFixed(2) }) };
  if (sh.score && process.argv.includes('--weekly') && day.getUTCDay() === 1 && room.shared_history?.at(-1)?.day !== today) { room.shared_history = [...(room.shared_history || []), { day: today, from: room.shared ?? 40, to: sh.aim }].slice(-26); room.shared = sh.aim; }
  console.log(sh.score ? `other people's work: score ${sh.score.toFixed(2)} against ours, aim ${sh.aim}%` : `other people's work: ${room.learn.shared.posts} of 5 counted posts, the aim stays ${room.shared ?? 40}%`);
  if (JSON.stringify(room) !== old) writeFileSync(D + 'room.json', JSON.stringify(room, null, 1) + '\n');
}
