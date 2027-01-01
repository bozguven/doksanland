// When we post. The plan (`hours` in room.json: percent of posts in each part of the day, Istanbul time) started from six Turkish pages we watch and follows our own numbers. No AI. stats.yml runs it after every count.
//   node tools/hours.mjs            plan, last and next 7 days beside it, and what our numbers say so far
//   node tools/hours.mjs --weekly   on a Monday, once: moves the plan by at most 5 points
//   node tools/hours.mjs pages <peers.json>   the start plan from the big pages (workflow peers, monthly job big-pages): prints it, changes nothing
// A post is compared with posts of its own kind (Reels reach ten times more than photos, so a raw table of hours mostly shows where the Reels were). Half reach, half sends. Bertuğ, 2 Jan 2027: the hours were set on 24 Dec 2026 and nobody had looked again.
import { readFileSync, writeFileSync } from 'node:fs';
const D = 'clients/doksanland/', J = (f) => JSON.parse(readFileSync(f, 'utf8')), MIN = { posts: 30, reach: 3000, each: 5 }, STEP = 5, FLOOR = 5, PULL = 400;
export const BLOCKS = ['07-11', '11-17', '17-21', '21-24'];
export const part = (h) => h < 7 ? null : h < 11 ? '07-11' : h < 17 ? '11-17' : h < 21 ? '17-21' : '21-24';
const med = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return !b.length ? 0 : b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }, ist = (t) => (new Date(t).getUTCHours() + 3) % 24;
const whole = (o) => { const t = Object.values(o).reduce((a, v) => a + v, 0) || 1, r = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(100 * v / t)])), top = Object.keys(r).sort((a, b) => r[b] - r[a])[0]; r[top] += 100 - Object.values(r).reduce((a, v) => a + v, 0); return r; };
export function next(plan, posts) {
  const kind = (p) => p.format === 'reel' ? 'reel' : 'still', usual = {}, tot = posts.reduce((a, p) => ({ r: a.r + p.reach, s: a.s + (p.shares || 0) }), { r: 0, s: 0 }), score = {}, count = {};
  for (const k of ['reel', 'still']) usual[k] = med(posts.filter((p) => kind(p) === k).map((p) => p.reach)) || 1;
  for (const b of BLOCKS) {
    const all = posts.filter((p) => p.part === b).sort((x, y) => (y.shares || 0) / y.reach - (x.shares || 0) / x.reach); count[b] = all.length; if (all.length < MIN.each) { score[b] = null; continue; }
    const P = all.slice(1), r = P.reduce((a, p) => a + p.reach, 0), s = P.reduce((a, p) => a + (p.shares || 0), 0), rate = tot.s / tot.r;   // the luckiest post does not count
    score[b] = 0.5 * med(all.map((p) => p.reach / usual[kind(p)])) + 0.5 * (rate ? (s + PULL * rate) / (r + PULL) / rate : 1);
  }
  const want = {}; for (const b of BLOCKS) want[b] = score[b] == null ? 0 : Math.max(-STEP, FLOOR - plan[b], Math.min(STEP, plan[b] * (score[b] - 1)));
  const up = BLOCKS.reduce((a, b) => a + Math.max(0, want[b]), 0), down = -BLOCKS.reduce((a, b) => a + Math.min(0, want[b]), 0), n = Math.min(up, down), out = {};
  for (const b of BLOCKS) out[b] = plan[b] + (want[b] > 0 ? want[b] * n / up : want[b] < 0 ? want[b] * n / down : 0);
  return { plan: whole(out), score, count };
}
if (process.argv[1]?.endsWith('hours.mjs')) {
  if (process.argv[2] === 'pages') {
    const S = {}; for (const [h, a] of Object.entries(J(process.argv[3]))) { const M = (a.media || []).map((m) => part(ist(m.timestamp))).filter(Boolean); if (M.length < 50) continue; for (const b of BLOCKS) (S[b] ||= []).push(M.filter((x) => x === b).length / M.length); console.log(h.padEnd(20), BLOCKS.map((b) => `${b} ${Math.round(100 * S[b].at(-1))}%`).join('  ')); }
    console.log('plan', JSON.stringify(whole(Object.fromEntries(BLOCKS.map((b) => [b, med(S[b])]))))); process.exit(0);
  }
  const s = J(D + 'stats.json'), room = J(D + 'room.json'), items = J(D + 'campaign.json').items, by = Object.fromEntries(items.map((i) => [i.id, i])), now = Date.parse(s.at), day = new Date(now + 108e5), today = day.toISOString().slice(0, 10), old = JSON.stringify(room);
  const posts = s.posts.filter((p) => by[p.item] && p.reach > 0 && now - Date.parse(p.at) >= 864e5 && now - Date.parse(p.at) < 60 * 864e5).map((p) => ({ ...p, format: by[p.item].format, part: part(ist(p.at)) })).filter((p) => p.part);
  const reach = posts.reduce((a, p) => a + p.reach, 0), enough = posts.length >= MIN.posts && reach >= MIN.reach, n = next(room.hours, posts);
  room.hours_learn = { posts: posts.length, needed: MIN.posts, reach, reach_needed: MIN.reach, each: MIN.each, count: n.count };
  if (enough && process.argv.includes('--weekly') && day.getUTCDay() === 1 && room.hours_history?.at(-1)?.day !== today) {
    const moved = BLOCKS.filter((b) => n.plan[b] !== room.hours[b]).map((b) => [b, room.hours[b], n.plan[b]]); room.hours_history = [...(room.hours_history || []), { day: today, posts: posts.length, moved }].slice(-26); room.hours = n.plan;
  }
  const W = items.filter((i) => i.format !== 'story' && ['published', 'approved', 'ready', 'planned'].includes(i.status) && Math.abs(Date.parse(`${i.date}T${i.time}:00+03:00`) - now) < 7 * 864e5), N = W.length || 1;
  for (const b of BLOCKS) { const k = W.filter((i) => part(+i.time.slice(0, 2)) === b).length, is = Math.round(100 * k / N); console.log(`${b}  plan ${String(room.hours[b]).padStart(2)}%  now ${String(is).padStart(2)}% (${k})  ${is < room.hours[b] - 7 ? 'too few' : is > room.hours[b] + 7 ? 'too many' : 'ok'}  our score ${n.score[b] == null ? `waits (${n.count[b]} of ${MIN.each} posts)` : n.score[b].toFixed(2)}`); }
  console.log(enough ? 'The plan moves every Monday.' : `${posts.length} of ${MIN.posts} posts, ${reach} of ${MIN.reach} people reached: the plan does not move yet`);
  if (JSON.stringify(room) !== old) writeFileSync(D + 'room.json', JSON.stringify(room, null, 1) + '\n');
}
