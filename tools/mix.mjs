// The desk shares follow what people really like. No AI. stats.yml runs it after every count; it changes something at most once a week, on Mondays.
//   node tools/mix.mjs            what the numbers would change now (writes only the note)
//   node tools/mix.mjs --weekly   on a Monday, once: writes the new shares into room.json
// Liking = sends (60%), likes (25%) and saves (15%) per person reached, each compared with our own average. A desk with little reach is pulled
// towards the average and its luckiest post does not count, so one hit changes nothing. A step is at most 5 points a week; every desk keeps a small place, or we would never learn.
import { readFileSync, writeFileSync } from 'node:fs';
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
if (process.argv[1]?.endsWith('mix.mjs')) {
  const s = J('stats.json'), room = J('room.json'), by = Object.fromEntries(J('campaign.json').items.map((i) => [i.id, i])), now = Date.parse(s.at), day = new Date(now + 3 * 36e5), today = day.toISOString().slice(0, 10);
  const posts = s.posts.filter((p) => by[p.item] && !['oneri', 'konuk'].includes(by[p.item].desk) &&   // the choosers' picks do not move the shares
     p.reach > 0 && now - Date.parse(p.at) >= 864e5 && now - Date.parse(p.at) < 60 * 864e5).map((p) => ({ ...p, desk: by[p.item].desk }));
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
  if (JSON.stringify(room) !== old) writeFileSync(D + 'room.json', JSON.stringify(room, null, 1) + '\n');
}
