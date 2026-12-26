// Jobs that are not posts: follows, tests, renewals, monthly checks, and proof that every shift really ran. File: clients/doksanland/jobs.json (Paris time).
//   node tools/jobs.mjs                       what is coming and what is late. Read it before telling Bertuğ what comes next
//   node tools/jobs.mjs done <id> ["result"]  it happened (a repeating job moves to its next date)
//   node tools/jobs.mjs end <id> ["result"]   a repeating job is finished for good
//   node tools/jobs.mjs ran "<shift name>"    last step of every shift, name as in room.json
//   node tools/jobs.mjs move <id> "2026-12-26 11:24"
//   A job can also wait for a follower count instead of a date: "followers": 10000, state "waiting". It speaks up by itself when we get there
import fs from 'node:fs';
const F = 'clients/doksanland/jobs.json', ROOM = 'clients/doksanland/room.json';
export const paris = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }).format(d);
const mins = (s) => Date.parse(s.replace(' ', 'T') + ':00Z') / 6e4; // Paris clock compared with Paris clock
export const read = () => JSON.parse(fs.readFileSync(F, 'utf8'));
const fans = () => { try { return JSON.parse(fs.readFileSync('clients/doksanland/stats.json', 'utf8')).followers || 0; } catch { return 0; } };
export const reached = (j = read(), n = fans()) => j.jobs.filter((x) => x.state === 'waiting' && x.followers && n >= x.followers);
// A job is late one hour after its time, a shift 90 minutes after its start.
export function late(now = paris(), j = read(), shifts = JSON.parse(fs.readFileSync(ROOM, 'utf8')).shifts) {
  const out = j.jobs.filter((x) => x.state === 'planned' && mins(now) - mins(x.at) > 60).map((x) => ({ id: x.name, text: `was planned for ${x.at.slice(11)} on ${x.at.slice(0, 10)} and did not happen`, fix: x.needs ? `Needs: ${x.needs}. Then write to Claude in the main chat.` : 'The next shift does it.' }));
  for (const x of reached(j)) out.push({ id: x.name, text: `we have reached ${x.followers} followers, now is the time`, fix: x.how });
  for (const s of shifts) {
    let start = `${now.slice(0, 10)} ${s.at}`;
    if (mins(now) - mins(start) < 90) start = new Date((mins(start) - 1440) * 6e4).toISOString().slice(0, 16).replace('T', ' ');
    if (start >= (j.since || '2026-12-25 07:00') && !((j.ran || {})[s.name] >= start)) out.push({ id: s.name, text: `the shift of ${start.slice(11)} did not report back`, fix: 'The next shift looks at it. If the next one is missing too, write to Claude in the main chat.' });
  }
  return out;
}
if (process.argv[1]?.endsWith('jobs.mjs')) {
  const [cmd, id, arg] = process.argv.slice(2), j = read(), save = () => fs.writeFileSync(F, JSON.stringify(j, null, 1) + '\n'), x = j.jobs.find((k) => k.id === id);
  if (cmd === 'ran') {
    if (!JSON.parse(fs.readFileSync(ROOM, 'utf8')).shifts.some((s) => s.name === id)) throw new Error('unknown shift: ' + id);
    (j.ran ||= {})[id] = paris(); save();
  } else if (cmd) {
    if (!x) throw new Error('unknown job: ' + id);
    if (cmd === 'move') { if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(arg || '')) throw new Error('time as "2026-12-26 11:24"'); x.at = arg; x.state = 'planned'; }
    else if (cmd === 'end') { x.last = paris(); x.state = 'done'; if (arg) x.result = arg; }
    else if (cmd === 'done') {
      x.last = paris(); if (arg) x.result = arg;
      if (x.repeat) { const [n, u] = x.repeat.split(' '), d = new Date(x.at.replace(' ', 'T') + ':00Z'); do { u.startsWith('month') ? d.setUTCMonth(d.getUTCMonth() + +n) : d.setUTCDate(d.getUTCDate() + +n); } while (d.toISOString().slice(0, 16).replace('T', ' ') <= paris()); x.at = d.toISOString().slice(0, 16).replace('T', ' '); } else x.state = 'done';
    } else throw new Error('commands: done | end | ran | move');
    save();
  }
  for (const k of j.jobs.filter((k) => k.state === 'planned').sort((a, b) => a.at.localeCompare(b.at))) console.log(`${k.at}  ${k.id}: ${k.name}${k.needs ? ` (needs: ${k.needs})` : ''}`);
  for (const k of j.jobs.filter((k) => k.state === 'waiting')) console.log(`at ${k.followers} followers  ${k.id}: ${k.name} (now ${fans()})`);
  const L = late(); console.log(L.length ? L.map((l) => `LATE ${l.id}: ${l.text}`).join('\n') : 'nothing is late');
}
