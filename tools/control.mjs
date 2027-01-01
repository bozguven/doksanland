// One file for the control room: calendar + numbers + radar + lessons -> out/control/live.json (the document meta/live of the artifact).
//   node tools/control.mjs        then db_get meta/live with as_file: true for its version (never without: 65,000 tokens), and db_write_files {op: "set", path: "meta/live", file_path, ifVersion}
// It also names the pictures that the artifact still needs. Everything on the page comes from here except desk status, log and notes.
import fs from 'node:fs';
import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { S, report } from './looks.mjs';
const D = 'clients/doksanland/', J = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const c = J(D + 'campaign.json').items, vis = Object.fromEntries(J(D + 'visuals.json').map((v) => [v.id, v])), full = J(D + 'stats.json', {}), light = J('out/control/stats.json', {}), stats = (light.at || '') > (full.at || '') ? light : full, room = J(D + 'room.json', {});
let radar = {}; try { execFileSync('git', ['fetch', '-q', 'origin', 'radar']); radar = JSON.parse(execFileSync('git', ['show', 'FETCH_HEAD:radar.json'], { encoding: 'utf8', maxBuffer: 1e8 })); } catch {}
const have = (f) => fs.existsSync('control-room/p/' + f), missing = new Set(), pics = fs.readdirSync('control-room/p').filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4)).sort(), by = Object.fromEntries((stats.posts || []).map((p) => [p.item, p]));
const posts = c.filter((i) => i.status !== 'retired' && /^\d{4}-/.test(i.date)).map((i) => {
  const reel = i.format === 'reel', base = (v) => v.replace(/-s$/, ''), lines = reel ? Object.values(vis).filter((v) => v.id.startsWith(i.id.toLowerCase() + '-') && v.text).map((v) => v.text) : [];
  const imgs = reel ? [i.id.toLowerCase() + '-1'] : (i.visuals || []).filter((v) => !v.startsWith('video:')).map(base), n = by[i.id], st = (stats.stories || {})[i.id];
  for (const f of imgs) if (!have(f + '.jpg')) missing.add(f + '.jpg');
  if (reel && !have(i.id.toLowerCase() + '.mp4')) missing.add(i.id.toLowerCase() + '.mp4');
  const open = ['draft', 'ready'].includes(i.status), alts = open ? pics.filter((f) => f.startsWith(i.id.toLowerCase() + '-') && !imgs.includes(f)) : []; // drafts: the other versions we made, to compare
  return { id: i.id, date: i.date, time: i.time, desk: i.desk, format: i.format, line: (reel ? lines.join('\n') : vis[base(i.visuals?.[0] || '')]?.text) || i.title.replace(/^Story: /, ''), caption: i.caption_tr || '', imgs, ...(reel ? { video: i.id.toLowerCase() } : {}),
    status: i.status, ...(i.ask ? { ask: i.ask } : {}), ...((i.needs || []).length ? { needs: i.needs } : {}), ...(i.audio ? { music: `${i.audio.title}, ${i.audio.artist}`, ...(/^\d+$/.test(i.audio.id) ? { song: String(i.audio.id) } : {}) } : {}), ...(i.after ? { after: i.after } : {}), ...(i.gate?.note ? { gate: i.gate.note } : {}), ...(i.decision ? { editor: { say: i.decision.verdict, why: i.decision.why, at: i.decision.at } } : {}), ...(open && i.send_to ? { send_to: i.send_to } : {}), ...(alts.length ? { alts } : {}),
    ...(n ? { link: n.permalink, n: { likes: n.likes, comments: n.comments, reach: n.reach, views: n.views, shares: n.shares, saves: n.saves } } : st ? { n: st } : {}) };
});
const md = fs.readFileSync(D + 'lessons.md', 'utf8').split(/^## /m).slice(1).map((s) => { const [h, ...r] = s.split('\n'); return { from: h.replace(/\s*\(.*/, ''), items: r.filter((l) => l.startsWith('- ')).map((l) => l.slice(2)) }; });
const live = { at: new Date().toISOString(), counted: stats.at, followers: stats.followers, account: stats.account, history: stats.history, people: stats.people, peers: stats.peers, posts,
  radar: { at: radar.at, feeds: Object.keys(radar.health || {}).length, failed: Object.values(radar.health || {}).filter((h) => /failed|HTTP/.test(h)).length, wakes: radar.wakes || [], wake_log: radar.wake_log || [], leads: (radar.leads || []).slice(0, 8).map(({ title, about, link, sources, searches, hot, at }) => ({ title, about, link, sources, searches, hot, at })) },
  looks: { ...report(c), names: Object.fromEntries(Object.entries(S.looks).map(([k, v]) => [k, v.name])), stars_names: { hayvan: 'Animals', insan: 'People', esya: 'Objects and food', yer: 'Places', yazi: 'Words only' } }, lessons: md, problems: J('out/control/problems.json', []), jobs: J(D + 'jobs.json', {}).jobs || [], usage: { ...J(D + 'usage.json', {}), ...J(D + 'services.json', {}) }, ...room };
delete live.usage._;
delete live._; fs.mkdirSync('out/control', { recursive: true }); fs.writeFileSync('out/control/live.json', JSON.stringify(live));
console.log(`live.json: ${posts.length} posts, ${(JSON.stringify(live).length / 1024).toFixed(0)} KB. Counted ${stats.at}, radar ${radar.at}.`);
// What is really on the page: control-room/on-page.json, written by "uploaded" after publish_files. A picture in the repo alone does not open for Bertuğ (29 Dec 2026).
const sha = (f) => createHash('sha256').update(fs.readFileSync('control-room/p/' + f)).digest('hex').slice(0, 12), need = [...new Set(posts.flatMap((p) => [...p.imgs, ...(p.alts || [])].map((f) => f + '.jpg').concat(p.video ? [p.video + '.mp4'] : [])))].filter(have);
const page = J('control-room/on-page.json', {}), late = need.filter((f) => page[f] !== sha(f));
for (const f of need.filter((f) => f.endsWith('.mp4'))) { const b = fs.readFileSync('control-room/p/' + f); if (b.indexOf('moov') > b.indexOf('mdat')) console.log(`${f}: may not play on a phone. ffmpeg -i <file> -c copy -movflags +faststart <new file>`); }
if (process.argv[2] === 'uploaded') { const only = process.argv.slice(3); for (const f of need) if (!only.length || only.includes(f)) page[f] = sha(f); fs.writeFileSync('control-room/on-page.json', JSON.stringify(Object.fromEntries(Object.entries(page).sort()), null, 1) + '\n'); console.log('on-page.json written. Commit and push it.'); }
else if (late.length) console.log(`NOT ON THE PAGE YET, or an old version (${late.length}). publish_files, patch mode, then "node tools/control.mjs uploaded <files>":\n` + JSON.stringify(late.map((f) => ({ as: 'p/' + f, path: process.cwd() + '/control-room/p/' + f }))));
console.log(missing.size ? `Pictures the control room still needs (720 px wide): ${[...missing].join(' ')}` : late.length ? 'All pictures are made, but not all are on the page.' : 'All pictures are made and on the page.');
