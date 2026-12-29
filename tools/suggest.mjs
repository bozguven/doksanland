// The picks of Bertuğ (desk oneri) and of our second chooser (desk konuk): .claude/agents/oneri.md, konuk.md.
//   node tools/suggest.mjs                         new picks: downloads them from the private inbox to out/picks and shows what waits (needs gh)
//   node tools/suggest.mjs add "<our idea>" [konuk]   a pick that Bertuğ sent in the chat instead of Instagram
//   node tools/suggest.mjs <n> idea|made|later|no|note "<our own words>" [post id]     what became of it. PUBLIC file: never a name, a user name, a link or words of the original
//   node tools/suggest.mjs say oneri|konuk "<short Turkish answer>"   a direct message to that chooser (rules in konuk.md), then [visual id] [now]. `now` = also when we wrote last, only when Bertuğ asks for this message in the main chat. Nothing of it is written into the repository
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { goodReply, plain } from './publish/ours.mjs';
const F = 'clients/doksanland/suggestions.json', R = 'bozguven/doksanland', d = JSON.parse(fs.readFileSync(F, 'utf8')), save = () => fs.writeFileSync(F, JSON.stringify(d, null, 1) + '\n'), a = process.argv.slice(2), today = new Date().toISOString().slice(0, 10), gh = (...x) => execFileSync('gh', ['api', ...x], { maxBuffer: 1e8 });
const clean = (t) => { if (!t || /@\w|https?:|instagram\.com/i.test(t)) { console.error('Our own words only: no names, no links. This file is public.'); process.exit(1); } return t; };
if (a[0] === 'add') { const n = `c${1 + d.picks.filter((p) => /^c/.test(p.n)).length}`; d.picks.push({ n, day: today, state: 'idea', idea: clean(a[1]), ...(a[2] === 'konuk' ? { who: 'konuk' } : {}) }); save(); console.log(`${n} written down`); }
else if (a[0] === 'say') {
  if (!['oneri', 'konuk'].includes(a[1]) || !goodReply(a[2])) { console.error('say oneri|konuk "<5 to 400 letters, no links, no names>" [visual id, for example n46-2]'); process.exit(1); }
  gh('-X', 'POST', `repos/${R}/actions/workflows/community.yml/dispatches`, '-f', 'ref=main', '-f', `inputs[say]=${JSON.stringify({ id: `${a[1]}-${Date.now()}`, who: a[1], text: plain(a[2]), pic: a[3], ...(a[4] === 'now' ? { now: true } : {}) })}`); console.log('handed over. Two minutes later the list below says if it arrived');
} else if (a[0]) {
  if (!['idea', 'made', 'later', 'no', 'note'].includes(a[1])) { console.error('state: idea, made, later, no, or note (feedback or a lesson, not a post)'); process.exit(1); }
  const n = /^\d+$/.test(a[0]) ? +a[0] : a[0]; let p = d.picks.find((x) => x.n === n); if (!p) { let who; try { who = JSON.parse(fs.readFileSync('out/picks/who.json', 'utf8'))[n]; } catch {} d.picks.push(p = { n, day: today, ...(who === 'konuk' ? { who } : {}) }); } Object.assign(p, { state: a[1], idea: clean(a[2]), decided: today, ...(a[3] ? { post: a[3] } : {}) }); save(); console.log(`pick ${n}: ${a[1]}`);
} else {
  let L = []; try {
    const rel = JSON.parse(gh(`repos/${R}/releases?per_page=30`)).find((x) => x.draft && x.name === 'inbox'), get = (n) => { const x = rel.assets.find((y) => y.name === n); return x && gh('-H', 'Accept: application/octet-stream', `repos/${R}/releases/assets/${x.id}`); };
    const box = JSON.parse(get('suggestions.json') || '{"list":[]}'); for (const t of (box.unread || []).filter((t) => Date.now() - Date.parse(t) < 864e5)) console.log(`LEFT UNREAD desk konuk (${t}): did not look meant for us. Tell Bertuğ in one line, he can ask her`);
    for (const o of (box.out || []).slice(-6)) console.log(`ANSWER to ${o.who} (${o.at.slice(0, 16)}): ${o.sent ? 'sent' : o.skip ? 'NOT sent, ' + o.skip : 'waiting'} · we wrote: ${o.text}${o.pic ? ` [picture ${o.pic}]` : ''}`);
    L = box.list.filter((x) => !d.picks.some((p) => p.n === x.n)); fs.mkdirSync('out/picks', { recursive: true });
    fs.writeFileSync('out/picks/who.json', JSON.stringify(Object.fromEntries(L.map((x) => [x.n, x.who || 'oneri']))));
    for (const x of L) { if (x.file) fs.writeFileSync('out/picks/' + x.file, get(x.file)); console.log(`${Date.now() - Date.parse(x.till || x.at) < 18e4 ? 'STILL WRITING' : 'NEW'} ${x.n} desk ${x.who || 'oneri'} (${x.at}) ${x.text || ''} ${x.links.join(' ')} ${x.file ? 'out/picks/' + x.file : x.hidden ? 'NOT VISIBLE: Instagram does not hand it over, ask for a screenshot' : 'no picture'}`); }
  } catch (e) { console.log('the private inbox could not be read: ' + e.message.slice(0, 120)); }
  if (L.length) console.log('RULE (Bertuğ, 29 Dec 2026; brief, "The two creators"): make every pick AS ASKED: their scene, their words, their form. Never another idea in its place, whatever an older prompt says. Write the wish as a list into `notes` and check the finished post against it.');
  for (const p of d.picks.filter((x) => ['idea', 'later'].includes(x.state))) console.log(`${p.state.toUpperCase()} ${p.n} desk ${p.who || 'oneri'} (${p.day}): ${p.idea}`); if (!L.length) console.log('nothing new');
}
