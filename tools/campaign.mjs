#!/usr/bin/env node
// Doksanland calendar tool (adapted from ZinAI). campaign.json is the source of truth for everything scheduled.
//
//   node tools/campaign.mjs today [YYYY-MM-DD]        what happens that day, by mode
//   node tools/campaign.mjs list [from] [to]          one line per item
//   node tools/campaign.mjs mix                       share of every desk, plan and reality
//   node tools/campaign.mjs fill                      closes open places nobody filled, stock steps in (publish.yml)
//   node tools/campaign.mjs pending                   drafts waiting for approval
//   node tools/campaign.mjs approve <ids...>          ONLY after Bertuğ says yes in the conversation
//   node tools/campaign.mjs autopilot <ids...>        Bertuğ's standing approval (24 Dec 2026): only items that passed the rights gate
//   node tools/campaign.mjs stories                   makes the page's own story for every ready or approved post that has none; the rights gate checks it too
//   node tools/campaign.mjs move <id> <YYYY-MM-DD> <HH:MM> "<why>"   the editor in chief moves a post (Istanbul time), its own story comes along
//   node tools/campaign.mjs stop <ids...>             Bertuğ stopped it: out at once, and the next fitting finished post takes its place on that day (rule of 2 Jan 2027)
//   node tools/campaign.mjs open <YYYY-MM-DD> <HH:MM> <desk>   keeps a place for what people talk about on that day (evening, Istanbul time)
//   node tools/campaign.mjs status <status> <ids...>  scheduled | done | created-paused | retired ...
//   node tools/campaign.mjs board                     builds out/<client>/board/index.html (+ img/)
//   node tools/campaign.mjs pack <ids...>             upload packs for Meta Business Suite / Buffer / phone (approved items)
//
// Client: env ZINAI_CLIENT, default doksanland.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT = process.env.ZINAI_CLIENT || 'doksanland';
const FILE = path.join(ROOT, 'clients', CLIENT, 'campaign.json');
const OUT = path.join(ROOT, 'out', CLIENT);

const load = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const save = (c) => { c.updated = today(); fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n'); };
function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.LOCAL_TZ || 'Europe/Istanbul' }).format(new Date());
}

const MODE = {
  auto: 'Auto (published by the GitHub publisher through the Meta API)',
  manual: 'Manual (post from the phone: sticker, poll, link)',
  'meta-ads': 'Meta ads (created paused, a person launches)',
};
const byTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);

const [cmd = 'today', ...args] = process.argv.slice(2);
const c = load();

if (cmd === 'today') {
  const d = args[0] || today();
  const items = c.items.filter((i) => i.date === d).sort(byTime);
  console.log(`\n${d} · ${items.length} item(s)\n`);
  for (const m of Object.keys(MODE)) {
    const list = items.filter((i) => i.mode === m);
    if (!list.length) continue;
    console.log(`## ${MODE[m]}`);
    for (const i of list) {
      console.log(`- ${i.time} ${i.id} [${i.status}] ${i.title}`);
      if (i.sticker_spec) console.log(`    sticker: ${JSON.stringify(i.sticker_spec)}`);
      for (const step of i.checklist || []) console.log(`    [ ] ${step}`);
      for (const n of i.needs || []) console.log(`    needs: ${n}`);
      if (m === 'auto' && i.status !== 'scheduled') console.log(`    ! not scheduled yet (status ${i.status})`);
    }
    console.log('');
  }
  const trig = c.items.filter((i) => i.date === 'trigger' && i.status !== 'done');
  if (trig.length) console.log('On trigger: ' + trig.map((i) => `${i.id} (${i.trigger})`).join(', '));
} else if (cmd === 'fill') {
  // Free safety net, every 5 minutes (publish.yml). An open place that nobody filled 100 minutes before its time closes by itself.
  // Only a day with fewer than 2 posts gets the next post from the stock (approved, timeless, `stock: true`). Nothing good is better than something weak.
  const at = (i) => Date.parse(`${i.date}T${i.time}:00+03:00`); let changed = false;
  for (const s of c.items.filter((i) => i.status === 'planned' && /^\d{4}-/.test(i.date) && at(i) - Date.now() < 100 * 6e4)) {
    const n = c.items.filter((i) => i.date === s.date && i.format !== 'story' && ['published', 'publishing', 'approved'].includes(i.status)).length, wd = new Date(s.date + 'T12:00:00Z').getUTCDay();
    const x = n < 2 && at(s) > Date.now() + 10 * 6e4 ? c.items.filter((i) => i.stock && i.status === 'approved' && !(i.needs || []).length && i.date > s.date && !(i.id === 'N11' && [0, 6].includes(wd))).sort(byTime)[0] : null;
    if (x) { const d = at(s) - at(x), y = c.items.find((i) => i.after === x.id && i.status === 'approved');
      for (const i of [x, y].filter(Boolean)) { const t = new Date(at(i) + d + 3 * 36e5); i.date = t.toISOString().slice(0, 10); i.time = t.toISOString().slice(11, 16); }
      delete x.stock; }
    s.status = 'retired'; s.notes = x ? `nothing ready, ${x.id} from the stock went out instead` : 'nothing good enough, place closed'; changed = true; console.log(`${s.id}: ${s.notes}`);
  }
  if (changed) save(c);
} else if (cmd === 'move') {
  // "Today first": a post goes out on the day it belongs to. Only the editor in chief moves posts, always with a reason that Bertuğ can read.
  const [id, date, time, ...w] = args, why = w.join(' ').trim(), i = c.items.find((x) => x.id === String(id).toUpperCase()), no = [], at = (x) => Date.parse(`${x.date}T${x.time}:00+03:00`), to = { date, time }, t = at(to);
  const PICK = ['oneri', 'konuk'], day = c.items.filter((x) => x !== i && x.format !== 'story' && x.date === date && ['approved', 'publishing', 'published', 'ready'].includes(x.status));
  if (!i) no.push('unknown id'); else {
    if (!['approved', 'ready', 'draft'].includes(i.status)) no.push(`status is ${i.status}`);
    if (i.format === 'story') no.push('a story shows its own time on the picture: make a new one');
    if (i.fixed && i.date !== date) no.push(`it belongs to its day (${i.fixed})`);
    if (!/^\d{4}-\d\d-\d\d$/.test(date || '') || !/^\d\d:\d\d$/.test(time || '') || !t) no.push('date and time as 2026-12-27 14:36'); else {
      if (t - Date.now() < 20 * 6e4) no.push('at least 20 minutes from now, so Bertuğ can still stop it');
      if (+time.slice(3) % 15 === 0) no.push('no round minute');
      if (i.date !== date && day.length >= (PICK.includes(i.desk) ? 5 : 4)) no.push('the day is full: move one of them away first');   // posts of the two creators may be the fifth (Bertuğ, 29 Dec 2026)
      const near = day.find((x) => Math.abs(at(x) - t) < 60 * 6e4); if (near) no.push(`${near.id} goes out at ${near.time}, less than an hour away`);
      }
    if (why.length < 10) no.push('the reason is missing'); }
  if (no.length) { console.error(`${id} NOT moved: ${no.join(' · ')}`); process.exit(1); }
  const d = t - at(i); (i.moved ||= []).push({ from: `${i.date} ${i.time}`, to: `${date} ${time}`, on: new Date().toISOString().slice(0, 16), why });
  for (const s of c.items.filter((x) => x.after === i.id && ['approved', 'ready', 'draft'].includes(x.status))) { const n = new Date(at(s) + d + 3 * 36e5); s.date = n.toISOString().slice(0, 10); s.time = n.toISOString().slice(11, 16); }
  i.date = date; i.time = time; delete i.stock; save(c); console.log(`${i.id} -> ${date} ${time}. Read line and caption once more: still true on this day? Then node tools/publish/meta.mjs plan, commit, push.`);
} else if (cmd === 'stop') {
  // Bertuğ, 2 Jan 2027: a stopped post never leaves a hole. Its day gets the next finished post that fits: the stock first, then a timeless post of a later day.
  // The replacement keeps its own minute, because the minute comes from what it is about; only when that minute is taken or over, and the two are at most 3 hours apart, it takes the minute of the stopped one.
  const { check } = await import('./looks.mjs'), at = (x) => Date.parse(`${x.date}T${x.time}:00+03:00`), OUT = ['approved', 'publishing', 'published'], now = Date.now(), min = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  const subj = (x) => (x.subjects || []).map((q) => q.replace(/^=/, '').toLocaleLowerCase('tr'));
  const Q = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'clients', CLIENT, 'visuals.json'), 'utf8')).map((v) => [v.id, v])), pics = (x) => (x.visuals || []).flatMap((v) => [Q[v]?.photo, Q[v]?.photo2, Q[v]?.clip]).filter(Boolean);
  const stopped = args.map((a) => a.toUpperCase()), todo = [];
  for (const id of stopped) {
    const i = c.items.find((x) => x.id === id);
    if (!i || !['draft', 'ready', 'approved'].includes(i.status)) { console.error(`${id} NOT stopped: ${!i ? 'unknown id' : i.status === 'published' ? 'it is already out, ask Bertuğ before deleting' : `status is ${i.status}`}`); process.exitCode = 1; continue; }
    const was = i.status; i.status = 'retired'; i.approval = null; delete i.stock; i.stopped = { by: 'Bertuğ', at: new Date().toISOString().slice(0, 16) + 'Z', was };
    for (const s of c.items.filter((x) => x.after === id && ['draft', 'ready', 'approved'].includes(x.status))) { s.status = 'retired'; s.approval = null; }
    console.log(`${id}: stopped`); todo.push([i, was]);
  }
  for (const [i, was] of todo) {
    if (i.format === 'story' || !/^\d{4}-/.test(i.date)) continue;
    const day = c.items.filter((x) => x.date === i.date && x.format !== 'story' && OUT.includes(x.status));
    // A draft never had a sure place: it is replaced only when its day has fewer than 3 posts
    if (was === 'draft' && day.length >= 3) { console.log(`  it was only a draft and ${i.date} has ${day.length} other posts: nothing to replace`); continue; }
    if (Date.parse(`${i.date}T23:00:00+03:00`) < now + 36e5) { console.log('  its day is over: nothing to replace'); continue; }
    const reel = !day.some((x) => x.format === 'reel'), wd = new Date(i.date + 'T12:00:00Z').getUTCDay();
    const free = (t) => t >= '07:50' && t <= '23:20' && at({ date: i.date, time: t }) > now + 36e5 && !day.some((x) => Math.abs(at(x) - at({ date: i.date, time: t })) < 36e5);
    const fits = c.items.filter((x) => x.status === 'approved' && x.mode === 'auto' && x.format !== 'story' && x.date > i.date && !(x.needs || []).length && !x.fixed && !x.today && !['gundem', 'trend', 'oneri', 'konuk'].includes(x.desk) && !(x.id === 'N11' && [0, 6].includes(wd)))
      .map((x) => ({ x, time: free(x.time) ? x.time : free(i.time) && Math.abs(min(x.time) - min(i.time)) <= 180 ? i.time : null })).filter((o) => o.time)
      .filter(({ x, time }) => { const d = { ...x, date: i.date, time }, L = c.items.map((y) => (y === x ? d : y));
        return !check(L, d).length && !(x.star === 'hayvan' && day.some((y) => y.star === 'hayvan'))   // one animal a day
          && !c.items.some((y) => y !== x && y !== i && y.format !== 'story' && OUT.includes(y.status) && Math.abs(at(y) - at(d)) < 14 * 864e5 && (subj(y).some((q) => subj(x).includes(q)) || pics(y).some((q) => pics(x).includes(q)))); })   // no same subject or photo within 14 days
      .sort((a, b) => (reel && (b.x.format === 'reel') - (a.x.format === 'reel')) || !!b.x.stock - !!a.x.stock || Math.abs(min(a.time) - min(i.time)) - Math.abs(min(b.time) - min(i.time)));
    if (!fits.length) { console.log(`  NO finished post fits on ${i.date}. Make a new one for that day now (gunluk.md, step 4), or the next shift that makes posts does.`); continue; }
    const { x, time } = fits[0], d = at({ date: i.date, time }) - at(x);
    (x.moved ||= []).push({ from: `${x.date} ${x.time}`, to: `${i.date} ${time}`, on: new Date().toISOString().slice(0, 16), why: `takes the place of ${i.id}, which Bertuğ stopped` });
    for (const s of c.items.filter((y) => y.after === x.id && ['approved', 'ready', 'draft'].includes(y.status))) { const n = new Date(at(s) + d + 3 * 36e5); s.date = n.toISOString().slice(0, 10); s.time = n.toISOString().slice(11, 16); }
    x.date = i.date; x.time = time; delete x.stock; i.stopped.replaced_by = x.id;
    console.log(`  ${x.id} takes its place: ${x.date} ${x.time} "${x.title}"${fits.length > 1 ? `. Also possible: ${fits.slice(1, 4).map((o) => o.x.id).join(', ')}` : ''}\n  Read line and caption once more: true and kind on this day, no same joke beside it? The rights gate looks at the new day. Then meta.mjs plan, commit, push.`);
  }
  save(c);
} else if (cmd === 'open') {
  // One place a day for today's talk. In the evening: the afternoon shift starts at 16:37 in Istanbul and must still be able to fill it.
  const [date, time, desk] = args, { EVENING } = await import('./decide.mjs'), t = Date.parse(`${date}T${time}:00+03:00`), no = [];
  if (!t || !['gundem', 'trend', 'magazin'].includes(desk)) no.push('open 2026-12-29 19:12 gundem|trend|magazin'); else {
    if (time < EVENING || time > '23:00') no.push(`between ${EVENING} and 23:00`);
    if (+time.slice(3) % 15 === 0) no.push('no round minute');
    const day = c.items.filter((x) => x.format !== 'story' && x.date === date && !['retired', 'missed', 'failed'].includes(x.status) && x.status !== 'draft');
    if (day.some((x) => x.status === 'planned')) no.push('the day already has an open place'); if (day.length >= 4) no.push('the day already has four posts: move a timeless one first');
    const near = day.find((x) => Math.abs(Date.parse(`${x.date}T${x.time}:00+03:00`) - t) < 60 * 6e4); if (near) no.push(`${near.id} goes out at ${near.time}, less than an hour away`); }
  if (no.length) { console.error('NOT opened: ' + no.join(' · ')); process.exit(1); }
  const id = 'N' + (1 + Math.max(...c.items.map((x) => +(x.id.match(/^N(\d+)$/) || [0, 0])[1])));
  c.items.push({ id, date, time, desk, channel: 'instagram', format: 'open', mode: 'auto', title: desk === 'trend' ? 'Kept open for a trend' : "Kept open for today's talk", visuals: [], needs: [], status: 'planned', approval: null });
  save(c); console.log(`${id}: open for ${desk}, ${date} ${time}`);
} else if (cmd === 'mix') {
  const mix = JSON.parse(fs.readFileSync(path.join(ROOT, 'clients', CLIENT, 'room.json'), 'utf8')).mix, day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const Q = c.items.filter((i) => i.format !== 'story' && ['published', 'approved', 'ready', 'planned'].includes(i.status) && i.date >= day(-7) && i.date <= day(7)), P = Q.filter((i) => !['oneri', 'konuk'].includes(i.desk));   // the choosers' picks stay outside the shares
  if (Q.length > P.length) console.log(`Picks of our two choosers, not counted below: ${Q.length - P.length}`);
  console.log(`Posts of the last and next 7 days: ${P.length}, ${P.filter((i) => i.status === 'planned').length} of them still open places (stories not counted)`);
  for (const [d, want] of Object.entries(mix)) { const n = P.filter((i) => i.desk === d).length, is = Math.round(100 * n / (P.length || 1)); console.log(`${d.padEnd(10)} plan ${String(want).padStart(2)}%  now ${String(is).padStart(2)}% (${n})  ${is < want - 5 ? 'too few' : is > want + 5 ? 'too many' : 'ok'}`); }
  const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'clients', CLIENT, f), 'utf8')), V = Object.fromEntries(J('visuals.json').map((v) => [v.id, v])), H = J('photos.json').photos, ai = Q.filter((i) => (i.visuals || []).some((q) => H[V[q]?.photo]?.source === 'ai')).length;
  const { originOf } = await import('./viral.mjs'), W = { V, C: J('clips.json').clips, P: H }, sh = Q.filter((i) => i.status !== 'planned' && originOf(i, W) !== 'ours').length, made = Q.filter((i) => i.status !== 'planned').length, aim = JSON.parse(fs.readFileSync(path.join(ROOT, 'clients', CLIENT, 'room.json'), 'utf8')).shared ?? 40;
  console.log(`Other people's work, all desks together: ${sh} of ${made} (${Math.round(100 * sh / (made || 1))}%, aim ${aim}%, never above 66%)${100 * sh / (made || 1) < aim - 10 ? ': the next posts share something real' : ''}`);
  console.log(`AI pictures, all desks together: ${ai} of ${Q.length} (${Math.round(100 * ai / (Q.length || 1))}%, at most 25%)`);
  const lk = (await import('./looks.mjs')).report(c.items), p = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '); console.log(`Looks: ${p(lk.looks)} · who plays: ${p(lk.stars)} · due now: ${lk.due.slice(0, 4).join(', ')} (more: node tools/looks.mjs)`);
} else if (cmd === 'list') {
  const [from = '0000', to = '9999'] = args;
  for (const i of [...c.items].sort(byTime)) {
    if (i.date !== 'trigger' && (i.date < from || i.date > to)) continue;
    console.log([i.id.padEnd(5), i.date, i.time, i.mode.padEnd(8), i.status.padEnd(14), i.title].join('  '));
  }
} else if (cmd === 'pending') {
  for (const i of c.items.filter((i) => i.status === 'draft').sort(byTime)) {
    const blocked = /À CONFIRMER|DOĞRULANACAK/.test(JSON.stringify(i)) ? '  (has [DOĞRULANACAK])' : '';
    console.log(`${i.id.padEnd(5)} ${i.date} ${i.time}  ${i.title}${blocked}`);
  }
} else if (cmd === 'approve' || cmd === 'status') {
  const status = cmd === 'approve' ? 'approved' : args.shift();
  const ids = args.map((s) => s.toUpperCase());
  if (!status || !ids.length) { console.error('usage: approve <ids...> | status <status> <ids...>'); process.exit(1); }
  for (const id of ids) {
    const i = c.items.find((x) => x.id === id);
    if (!i) { console.error(`unknown id ${id}`); continue; }
    if (cmd === 'approve') i.approval = { bertug: today() };
    i.status = status;
    console.log(`${id} -> ${status}`);
  }
  save(c);
} else if (cmd === 'autopilot') {
  // Standing approval, see "Autopilot" in brief.md. The desk that made the item never fills in its own gate.
  // Which pictures came out stretched (render.mjs, brief "Picture quality"): the list of the last render on the branch previews
  let small = {}; try { execFileSync('git', ['fetch', '-q', 'origin', 'previews'], { cwd: ROOT, stdio: 'ignore' }); small = JSON.parse(execFileSync('git', ['show', 'FETCH_HEAD:quality.json'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })); } catch {}
  for (const id of args.map((s) => s.toUpperCase())) {
    const i = c.items.find((x) => x.id === id), no = [];
    if (!i) { console.error(`unknown id ${id}`); process.exitCode = 1; continue; }
    if (i.status !== 'ready') no.push(`status is ${i.status}, not ready`);
    if (i.gate?.pass !== true || !i.gate.by || !i.gate.at || i.gate.by === i.desk) no.push('no pass from the rights gate');
    if ((i.needs || []).length) no.push(`needs: ${i.needs.join('; ')}`);
    if (/DOĞRULANACAK/.test(JSON.stringify(i))) no.push('[DOĞRULANACAK]');
    if (i.desk === 'gundem' && (i.sources || []).length < 2) no.push('news needs two sources, the original one first');
    if (i.desk === 'magazin' && (i.sources || []).length < 2) no.push('a story about a famous person needs two sources');
    { const { clipsOf, sharedOf, viralProblems } = await import('./viral.mjs'), J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'clients', CLIENT, f), 'utf8')), V = Object.fromEntries(J('visuals.json').map((v) => [v.id, v])), K = J('clips.json'), P = J('photos.json').photos;
      for (const id of (i.visuals || []).filter((v) => small[v])) if (![V[id]?.photo, V[id]?.photo2, ...(V[id]?.cells || []).map((x) => x.photo)].some((k) => P[k]?.lowres)) no.push(`${id}: photo stretched ${small[id]} times: find a bigger file, or, if there is none, write "lowres": "<where you looked>" on the photo`);
      no.push(...viralProblems(i, { V, C: K.clips, P, blocked: J('do-not-repost.json').blocked, items: c.items, go: K.viral_go }));   // viral-video.md
      if (i.desk === 'repost' && !i.permission && !i.licensed && !clipsOf(i, V, K.clips).length && !sharedOf(i, V, P).length) no.push("someone else's work needs source shared or viral with its owner, a licence or a yes (viral-video.md)"); }
    // Picks of the two choosers: extra posts, so they never push out the plan
    const PICK = ['oneri', 'konuk'], week = (d) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); };
    if (PICK.includes(i.desk)) { const on = c.items.filter((x) => x !== i && x.format !== 'story' && ['approved', 'published', 'publishing'].includes(x.status));
      if (!/^haklar/.test(i.gate?.by || '')) no.push('a pick needs the pass of haklar-guvenlik itself');
      if (!i.pick) no.push('"pick" is missing: which pick is it?');
      if (on.filter((x) => x.date === i.date).length >= 5) no.push('the day already has five posts, move one of ours'); }
    if (i.format === 'reel' && !i.short_why) for (const v of (i.visuals || []).filter((v) => v.startsWith('video:reel-'))) {   // Bertuğ, 1 Jan 2027: 6 to 7 seconds are too quick (video.md, "Length")
      const f = path.join(ROOT, 'videos/recipes', v.slice(11) + '.json'); if (!fs.existsSync(f)) continue;
      const r = JSON.parse(fs.readFileSync(f, 'utf8')), s = +r.sec || (Array.isArray(r.shots) ? r.shots.reduce((a, x) => a + (+x.sec || 0), 0) : 0);
      if (s && s < 9.95) no.push(`the Reel runs only ${s.toFixed(1)} s, at least 10 (or "short_why": why it can't be longer)`); }
    if (i.mode !== 'auto') no.push(`mode ${i.mode}`);
    // A day has 3 made posts at most, the fourth place belongs to what people talk about on that day
    const same = c.items.filter((x) => x !== i && x.format !== 'story' && x.date === i.date && ['approved', 'published', 'publishing'].includes(x.status));
    if (i.format !== 'story' && !PICK.includes(i.desk) && !i.today && !i.fixed && i.desk !== 'gundem' && same.length >= 3) no.push('the day already has three posts, the fourth place is for news or a trend of that day (`today`)');
    if (i.format !== 'story' && !(await import('./decide.mjs')).decided(i)) console.log(`WARNING ${id}: no decision of the editor in chief for this version (node tools/decide.mjs)`);   // a warning, not a lock: Bertuğ, 26 Dec 2026
    no.push(...(await import('./looks.mjs')).check(c.items, i));   // variety: animals, looks (styles.json)
    const h = (new Date(`${i.date}T${i.time}:00+03:00`) - Date.now()) / 36e5, min = i.desk === 'gundem' ? 1 / 3 : i.today && (i.sources || []).length ? 1 : 6; // `today`: why it only works today. Türkiye is UTC+3 all year
    if (!i.after && h < min) no.push(`goes out in ${h.toFixed(1)} h, Bertuğ must be able to see it ${min < 1 ? '20 minutes' : min === 1 ? 'one hour' : '6 hours'} before`);
    if (no.length) { console.error(`${id} NOT approved: ${no.join(' · ')}`); process.exitCode = 1; continue; }
    i.status = 'approved'; i.approval = { standing: '2026-12-24', gate: i.gate.at }; console.log(`${id} -> approved (standing)`);
  }
  save(c);
} else if (cmd === 'stories') {
  // Off since 25 Dec 2026: no big page repeats a post as a story you cannot tap (brief, "Stories"). Only for a special case: stories --copies
  if (!process.argv.includes('--copies')) { console.log('Copies of posts as stories are off (brief, "Stories"). Our own stories: desk Hikaye.'); process.exit(0); }
  const vf = path.join(ROOT, 'clients', CLIENT, 'visuals.json'), vis = JSON.parse(fs.readFileSync(vf, 'utf8'));
  for (const i of [...c.items]) {
    if (!['ready', 'approved', 'published'].includes(i.status) || ['story', 'reel'].includes(i.format) || i.no_story || c.items.some((x) => x.id === i.id + 'S')) continue;
    const reel = (i.visuals || []).find((x) => x.startsWith('video:')); let visuals = [reel];
    if (!reel) {
      const base = vis.find((x) => x.id === i.visuals[0]); if (!base?.photo) continue;
      const { count, stamp, ...e } = base, p = JSON.parse(fs.readFileSync(path.join(ROOT, 'clients', CLIENT, 'photos.json'), 'utf8')).photos[e.photo]; visuals = [`${e.id}-s`];
      // The post's caption names the photographer. The story says it again only when the licence asks for it; news keeps "temsili".
      delete e.by; if (/^CC BY/.test(p.license)) e.by = `Foto: ${p.title ? `“${p.title}”, ` : ''}${p.by}, ${p.license}\nkırpıldı, yazı eklendi · creativecommons.org/licenses/by/${p.license.split(' ').pop()}`; else if (/temsili/i.test(i.caption_tr)) e.by = 'Fotoğraf temsili';
      if (i.format === 'carousel') e.sub = 'devamı profilde';
      if (!vis.some((x) => x.id === visuals[0])) vis.push({ ...e, ...(i.story || {}), id: visuals[0], format: 'story' });
    }
    const seed = [...i.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7), t = new Date(`${i.date}T${i.time}:00Z`); t.setUTCMinutes(t.getUTCMinutes() + 23 + (seed % 71)); if (t.getUTCMinutes() % 15 === 0) t.setUTCMinutes(t.getUTCMinutes() + 4);
    c.items.push({ id: i.id + 'S', date: t.toISOString().slice(0, 10), time: t.toISOString().slice(11, 16), desk: i.desk, channel: 'instagram', format: 'story', mode: 'auto',
      title: `Story: ${i.title}`, visuals, after: i.id, sources: i.sources, needs: [], status: 'ready', approval: null });
    console.log(`${i.id}S ${t.toISOString().slice(0, 16)}`);
  }
  fs.writeFileSync(vf, JSON.stringify(vis, null, 1)); save(c);
} else if (cmd === 'board') {
  buildBoard();
} else if (cmd === 'pack') {
  buildPacks(args.map((x) => x.toUpperCase()));
} else {
  console.error('commands: today | list | pending | approve | status | board');
  process.exit(1);
}

function buildBoard() {
  const dir = path.join(OUT, 'board');
  fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
  const esc = (s = '') => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const mark = (s) => esc(s).replace(/\[?(À CONFIRMER|DOĞRULANACAK)\]?/g, '<mark>DOĞRULANACAK</mark>').replace(/\n/g, '<br>');
  const fmtDay = (d) => d === 'trigger' ? 'Olay olunca' :
    new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
  const label = { auto: 'Otomatik', manual: 'Elle · telefon', 'meta-ads': 'Meta reklam' };

  const days = {};
  for (const i of [...c.items].filter((x) => x.status !== 'retired').sort(byTime)) (days[i.date] ||= []).push(i);
  const order = Object.keys(days).sort((a, b) => (a === 'trigger') - (b === 'trigger') || a.localeCompare(b));

  const card = (i) => {
    const imgs = (i.visuals || []).map((v) => {
      if (v.startsWith('video:')) {
        const id = v.slice(6), src = path.join(OUT, 'video', id + '.mp4');
        if (!fs.existsSync(src)) return `<div class="ph">🎬 video hazırlanıyor<br>(${esc(id)})</div>`;
        fs.mkdirSync(path.join(dir, 'video'), { recursive: true });
        const dst = path.join(dir, 'video', id + '.mp4');
        const stale = (f) => !fs.existsSync(f) || fs.statSync(f).mtimeMs < fs.statSync(src).mtimeMs;
        if (stale(dst)) {                               // board copy: 720p H.264, moov atom first (plays on phones)
          if (fs.statSync(src).size > 6e6)
            execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', 'scale=720:-2', '-c:v', 'libx264', '-preset', 'veryfast',
              '-crf', '27', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', dst]);
          else execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-c', 'copy', '-movflags', '+faststart', dst]);
        }
        const poster = path.join(dir, 'img', 'poster-' + id + '.jpg');   // still image for the grid
        if (stale(poster)) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1', '-i', src, '-frames:v', '1', '-vf', 'scale=360:-2', '-q:v', '4', poster]);
        return `<button class="media vid" data-src="video/${esc(id)}.mp4" data-kind="video" aria-label="Videoyu oynat ${esc(id)}"><img src="img/poster-${esc(id)}.jpg" alt="" loading="lazy"><span class="play" aria-hidden="true">▶</span></button>`;
      }
      const src = path.join(OUT, v + '.png');
      if (!fs.existsSync(src)) return `<div class="ph">${esc(v)}</div>`;
      fs.copyFileSync(src, path.join(dir, 'img', v + '.png'));
      return `<button class="media" data-src="img/${esc(v)}.png" data-kind="img" aria-label="Büyüt ${esc(v)}"><img src="img/${esc(v)}.png" alt="${esc(v)}" loading="lazy"></button>`;
    }).join('');
    const blocks = [];
    if (i.caption_tr) blocks.push(`<details open><summary>Açıklama</summary><p>${mark(i.caption_tr)}</p></details>`);
    if (i.credit) blocks.push(`<p class="tags">Kaynak: ${esc(i.credit)}</p>`);
    if (i.hashtags) blocks.push(`<p class="tags">${esc(i.hashtags)}</p>`);
    if (i.text_fr) blocks.push(`<details open><summary>Texte</summary><p>${mark(i.text_fr)}</p></details>`);
    if (i.subject_fr) blocks.push(`<details open><summary>Email</summary><p><b>${mark(i.subject_fr)}</b><br>${mark(i.body_fr || '')}</p></details>`);
    if (i.sticker_spec) {
      const s = i.sticker_spec;
      const rest = Object.entries(s).filter(([k]) => k !== 'type')
        .map(([k, v]) => esc(Array.isArray(v) ? v.join(' / ') : v)).join(' · ');
      blocks.push(`<p class="sticker">Sticker <b>${esc(s.type)}</b>${rest ? ' · ' + rest : ''}</p>`);
    }
    if (i.site?.banner) blocks.push(`<p class="sticker">Bandeau : ${esc(i.site.banner.fr)}</p>`);
    if (i.checklist) blocks.push(`<ul class="check">${i.checklist.map((x) => `<li>${mark(x)}</li>`).join('')}</ul>`);
    if (i.collaborators) blocks.push(`<p class="tags">Ortak: ${mark(i.collaborators.join(', '))}</p>`);
    if (i.needs?.length) blocks.push(`<ul class="needs">${i.needs.map((x) => `<li>${mark(x)}</li>`).join('')}</ul>`);
    if (i.preview_note) blocks.push(`<p class="tags">${mark(i.preview_note)}</p>`);
    if (i.shots) blocks.push(`<details><summary>Çekilecek planlar</summary><ul class="check">${i.shots.map((x) => `<li>${mark(x)}</li>`).join('')}</ul></details>`);
    if (i.trigger) blocks.push(`<p class="tags">Tetik: ${esc(i.trigger)}</p>`);
    const ap = i.approval || {};
    return `<article class="card m-${i.mode}" data-mode="${i.mode}" data-video="${i.format === 'reel' || (i.visuals || []).some((v) => v.startsWith('video:')) ? 1 : 0}" data-status="${i.status}">
  <header><span class="id">${esc(i.id)}</span><span class="time">${esc(i.time)}</span><span class="badge">${label[i.mode] || i.mode}</span></header>
  <p class="meta">${esc(i.channel)} · ${esc(i.format)}</p>
  <h3>${mark(i.title)}</h3>
  ${imgs ? `<div class="imgs">${imgs}</div>` : ''}
  ${blocks.join('\n  ')}
  <footer><span class="st st-${i.status}">${esc(i.status)}</span><span>Bertuğ ${ap.bertug ? '✓' : '·'}</span>${i.desk ? `<span>${esc(i.desk)}</span>` : ''}</footer>
</article>`;
  };

  const counts = Object.fromEntries(Object.keys(label).map((m) => [m, c.items.filter((i) => i.mode === m).length]));
  const html = `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Doksanland · Yayın akışı</title>
<style>
:root{--blue:#5B2A86;--ink:#2a2233;--yellow:#FFD23F;--grey:#8c8496;--bg:#fff;--soft:#f6f2fa}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 "Fira Sans Condensed","Arial Narrow",system-ui,sans-serif;color:var(--ink);background:var(--bg)}
.top{position:sticky;top:0;z-index:5;background:#fff;border-bottom:2px solid var(--blue);padding:14px 20px}
h1{margin:0;font:800 22px/1.1 Unbounded,system-ui,sans-serif;color:var(--blue);letter-spacing:-.01em}
.sub{margin:4px 0 10px;color:var(--grey)}
.filters{display:flex;flex-wrap:wrap;gap:6px}.filters button{font:inherit;border:1.5px solid var(--blue);background:#fff;color:var(--blue);border-radius:99px;padding:3px 12px;cursor:pointer}
.filters button[aria-pressed=true]{background:var(--blue);color:#fff}
main{padding:10px 20px 60px;max-width:1500px;margin:0 auto}
.day h2{font:700 17px Unbounded,system-ui,sans-serif;color:var(--blue);margin:26px 0 10px;text-transform:capitalize}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.card{overflow-wrap:anywhere;border:1px solid #dfe1ea;border-left:5px solid var(--grey);border-radius:10px;padding:12px 14px;background:#fff;display:flex;flex-direction:column;gap:6px}
.m-auto{border-left-color:var(--blue)}.m-manual{border-left-color:var(--yellow)}.m-shotgun{border-left-color:var(--ink)}.m-website{border-left-color:#7d8bc6}.m-meta-ads{border-left-color:#c2412d}
.card header{display:flex;gap:8px;align-items:center}.id{font-weight:700;color:var(--blue)}.time{color:var(--grey)}
.badge{margin-left:auto;font-size:12px;background:var(--soft);border-radius:99px;padding:1px 9px}
.m-manual .badge{background:#f6f0c4}.m-meta-ads .badge{background:#f8ddd8}
.meta{margin:0;font-size:13px;color:var(--grey)}h3{margin:0;font-size:16px;line-height:1.25}
.imgs{display:flex;gap:6px;overflow-x:auto}.media{all:unset;position:relative;cursor:zoom-in;flex:none;border-radius:6px;display:block}.media:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.media .play{position:absolute;inset:auto auto 8px 8px;width:34px;height:34px;border-radius:50%;background:rgba(79,98,174,.92);color:#fff;display:grid;place-items:center;font-size:14px;padding-left:2px;box-sizing:border-box}
.imgs video{height:190px;border-radius:6px;border:1px solid #e5e6ee;background:#fff;display:block}.imgs img{display:block;height:190px;border-radius:6px;border:1px solid #e5e6ee}
.ph{height:120px;min-width:90px;display:grid;place-items:center;font-size:12px;text-align:center;padding:6px;background:var(--soft);border-radius:6px;color:var(--grey)}
details{background:var(--soft);border-radius:6px;padding:4px 9px}summary{cursor:pointer;font-weight:700;font-size:12px;color:var(--blue)}details p{margin:4px 0}
.tags{margin:0;font-size:12.5px;color:var(--grey)}.sticker{margin:0;font-size:13.5px;background:#faf6d8;border-radius:6px;padding:4px 9px}
ul{margin:0;padding-left:18px;font-size:13.5px}.needs li{color:#a33a26}mark{background:var(--yellow);padding:0 3px;border-radius:3px}
.card footer{margin-top:auto;display:flex;gap:10px;font-size:13px;color:var(--grey);padding-top:4px}
.st{font-weight:700;color:var(--ink)}.st-approved,.st-scheduled,.st-done{color:#2f7d4a}
.legend{display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:var(--grey);margin-top:8px}
.hide{display:none!important}
.lb{position:fixed;inset:0;z-index:50;background:rgba(20,22,30,.97);display:none;align-items:center;justify-content:center;padding:56px 56px 20px}
.lb.open{display:flex}.vbox{position:relative;display:flex;align-items:center;justify-content:center;max-width:100%;max-height:100%}.vmsg{position:absolute;color:#fff;font-size:15px;text-shadow:0 1px 4px #000;pointer-events:none;margin:0}.imgs .vid img{height:190px}.lb img,.lb video{max-width:100%;max-height:100%;border-radius:8px;background:#000;box-shadow:0 10px 40px rgba(0,0,0,.4)}
.lb button{position:absolute;border:0;background:rgba(255,255,255,.14);color:#fff;font:600 22px system-ui;width:46px;height:46px;border-radius:50%;cursor:pointer}
.lb button:hover{background:rgba(255,255,255,.28)}.lb .x{top:10px;right:12px}.lb .prev{left:10px;top:50%;transform:translateY(-50%)}.lb .next{right:10px;top:50%;transform:translateY(-50%)}
.lb .cap{position:absolute;top:18px;left:18px;color:#fff;font:600 15px system-ui;opacity:.85}
@media (max-width:600px){.lb{padding:52px 6px 10px}.lb .prev,.lb .next{top:auto;bottom:14px;transform:none}}
.decide{margin:22px 0 6px;background:#faf6d8;border-radius:12px;padding:14px 18px}.decide h2{font:700 17px Unbounded,system-ui,sans-serif;color:var(--blue);margin:0 0 8px}.decide ol{margin:0;padding-left:22px;font-size:15px}.decide li{margin:3px 0}.decide ul.done{margin:0 0 14px;padding-left:22px;list-style:'✓  '}.decide h2+ul,.decide h2+ol{margin-top:0}
</style></head><body>
<div class="top"><h1>Doksanland · Yayın akışı</h1>
<p class="sub">Planlanan her paylaşım. Bertuğ onaylamadan hiçbir şey yayınlanmaz. Güncelleme: ${esc(c.updated)}.</p>
<div class="filters" role="group" aria-label="Filtre">
<button aria-pressed="true" data-f="all">Hepsi (${c.items.length})</button>
<button aria-pressed="false" data-f="video">Video (${c.items.filter((i) => i.format === 'reel' || (i.visuals || []).some((v) => v.startsWith('video:'))).length})</button>
${Object.entries(label).map(([m, l]) => `<button aria-pressed="false" data-f="${m}">${l} (${counts[m]})</button>`).join('\n')}
</div></div>
<main>
${c.decisions ? `<section class="decide">${c.decisions.done ? `<h2>${esc(c.decisions.title)}</h2><ul class="done">${c.decisions.done.map((x) => `<li>${mark(x)}</li>`).join('')}</ul><h2>${esc(c.decisions.title_open || 'Açık kalanlar')}</h2>` : `<h2>${esc(c.decisions.title)}</h2>`}<ol>${c.decisions.items.map((x) => `<li>${mark(x)}</li>`).join('')}</ol></section>` : ''}
${c.channel_plan_fr ? `<section class="decide" style="background:#eef0fa"><h2>Kanallar</h2><ul style="margin:0;padding-left:20px">${c.channel_plan_fr.map(([k, v]) => `<li><b>${esc(k)}</b> : ${mark(v)}</li>`).join('')}</ul></section>` : ''}
${order.map((d) => `<section class="day"><h2>${fmtDay(d)}</h2><div class="grid">${days[d].map(card).join('\n')}</div></section>`).join('\n')}
<div class="legend"><span><b>Otomatik</b>: onaydan sonra GitHub yayıncısı Instagram'a kendisi gönderir.</span><span><b>Elle</b>: çıkartmalı hikaye (anket, soru, link), telefondan paylaşılır.</span><span><b>Meta reklam</b>: duraklatılmış oluşturulur, bir kişi başlatır.</span></div>
</main>
<div class="lb" role="dialog" aria-modal="true" aria-label="Önizleme"><span class="cap"></span><button class="x" aria-label="Kapat">✕</button><button class="prev" aria-label="Önceki">‹</button><button class="next" aria-label="Sonraki">›</button><div class="stage" style="display:contents"></div></div>
<script>
const lb=document.querySelector('.lb'),stage=lb.querySelector('.stage'),cap=lb.querySelector('.cap');let list=[],at=0,opener=null;
let blobUrl=null;
function show(){const m=list[at];stage.innerHTML='';if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null;}
 if(m.dataset.kind==='video'){
  const box=document.createElement('div');box.className='vbox';
  const msg=document.createElement('p');msg.className='vmsg';msg.textContent='Video yükleniyor…';
  const el=document.createElement('video');el.controls=true;el.playsInline=true;el.setAttribute('playsinline','');el.loop=true;el.preload='auto';
  box.append(el,msg);stage.appendChild(box);const want=at;
  // load the whole file, then play it from memory: works on phones and in-app browsers that refuse streamed video
  fetch(m.dataset.src).then(r=>{if(!r.ok)throw new Error(r.status);return r.blob();}).then(b=>{
   if(want!==at)return;blobUrl=URL.createObjectURL(new Blob([b],{type:'video/mp4'}));el.src=blobUrl;msg.textContent='';
   const p=el.play();if(p&&p.catch)p.catch(()=>{msg.textContent='Başlatmak için ▶ dokun';});
  }).catch(()=>{el.src=m.dataset.src;msg.textContent='';});
 }else{const el=document.createElement('img');el.src=m.dataset.src;el.alt=m.getAttribute('aria-label')||'';stage.appendChild(el);}
 cap.textContent=m.closest('.card').querySelector('.id').textContent+(list.length>1?'  ·  '+(at+1)+'/'+list.length:'');
 lb.querySelector('.prev').style.display=lb.querySelector('.next').style.display=list.length>1?'':'none';}
function openLb(m){opener=m;list=[...m.closest('.imgs').querySelectorAll('.media')];at=list.indexOf(m);show();lb.classList.add('open');document.body.style.overflow='hidden';lb.querySelector('.x').focus();}
function closeLb(){lb.classList.remove('open');stage.innerHTML='';if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null;}document.body.style.overflow='';opener&&opener.focus();}
document.addEventListener('click',e=>{const m=e.target.closest('.media');if(m){e.preventDefault();openLb(m);}});
lb.querySelector('.x').onclick=closeLb;lb.onclick=e=>{if(e.target===lb)closeLb();};
lb.querySelector('.prev').onclick=()=>{at=(at-1+list.length)%list.length;show();};lb.querySelector('.next').onclick=()=>{at=(at+1)%list.length;show();};
document.addEventListener('keydown',e=>{if(!lb.classList.contains('open'))return;if(e.key==='Escape')closeLb();if(e.key==='ArrowLeft')lb.querySelector('.prev').click();if(e.key==='ArrowRight')lb.querySelector('.next').click();});
let x0=null;lb.addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true});lb.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>50&&list.length>1)lb.querySelector(dx<0?'.next':'.prev').click();x0=null;});
const bs=[...document.querySelectorAll('.filters button')];
bs.forEach(b=>b.onclick=()=>{bs.forEach(x=>x.setAttribute('aria-pressed',x===b));const f=b.dataset.f;
document.querySelectorAll('.card').forEach(c=>c.classList.toggle('hide',f!=='all'&&(f==='video'?c.dataset.video!=='1':c.dataset.mode!==f)));
document.querySelectorAll('.day').forEach(s=>s.classList.toggle('hide',!s.querySelector('.card:not(.hide)')));});
</script></body></html>`;
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  console.log(`board: ${path.relative(ROOT, dir)}/index.html (${c.items.length} items)`);
}

function buildPacks(ids) {
  const items = (ids.length ? c.items.filter((i) => ids.includes(i.id)) : c.items.filter((i) => i.status === 'approved'))
    .filter((i) => i.status !== 'retired').sort(byTime);
  if (!items.length) { console.error('nothing to pack (give ids, or approve items first)'); process.exit(1); }
  const where = (i) => i.mode === 'manual' ? 'Instagram app on the phone (sticker by hand)'
    : i.mode === 'auto' ? (i.format === 'reel' ? 'Meta Business Suite (Instagram Reel + Facebook) · Buffer (TikTok + YouTube Shorts, 30 min later)'
      : 'Meta Business Suite (Instagram + Facebook)')
    : i.mode === 'shotgun' ? 'Shotgun Smartboard (by hand)' : i.mode === 'website' ? '/site ' + i.id : i.mode === 'meta-ads' ? '/ads ' + i.id : i.mode;
  const days = {};
  for (const i of items) {
    const dir = path.join(OUT, 'packs', i.date, i.id);
    fs.mkdirSync(dir, { recursive: true });
    const files = [];
    (i.visuals || []).forEach((v, k) => {
      let src, name;
      if (v.startsWith('video:')) {
        const id = v.slice(6); src = path.join(OUT, 'video', id + '.mp4');
        name = id.startsWith('feed-') ? 'facebook-4x5.mp4' : id.startsWith('story-') || i.format === 'story' ? 'story.mp4' : 'instagram-reel.mp4';
      } else { src = path.join(OUT, v + '.png'); name = (i.format === 'story' ? 'story' : 'post') + (k ? '-' + (k + 1) : '') + '.png'; }
      if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(dir, name)); files.push(name); } else files.push(name + ' (MISSING: ' + v + ')');
    });
    const cap = [i.caption_tr || '', i.hashtags ? '\n' + i.hashtags : ''].filter(Boolean).join('\n').trim();
    if (cap) fs.writeFileSync(path.join(dir, 'caption.txt'), cap + '\n');
    const s = i.sticker_spec;
    const readme = [`# ${i.id} · ${i.date} ${i.time} (İstanbul)`, '', i.title, '', `**Where:** ${where(i)}`, `**Status:** ${i.status}`, '',
      '**Files:** ' + (files.join(', ') || 'none'), cap ? '**Caption:** caption.txt' : '',
      i.collaborators ? '**Collaborators:** ' + i.collaborators.join(', ') : '',
      s ? '**Sticker:** ' + Object.entries(s).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' / ') : v}`).join(' · ') : '',
      i.checklist ? '**Steps:**\n' + i.checklist.map((x) => '- [ ] ' + x).join('\n') : '',
      i.needs?.length ? '**Still needed:**\n' + i.needs.map((x) => '- ' + x).join('\n') : ''].filter((x) => x !== '').join('\n\n');
    fs.writeFileSync(path.join(dir, 'README.md'), readme + '\n');
    (days[i.date] ||= []).push(`- [ ] ${i.time} · **${i.id}** · ${where(i)} · \`${i.id}/\``);
  }
  for (const [d, lines] of Object.entries(days)) {
    const f = path.join(OUT, 'packs', d, 'index.md');
    fs.writeFileSync(f, `# ${d} · what to post\n\n${lines.join('\n')}\n`);
    console.log(path.relative(ROOT, f));
  }
}
