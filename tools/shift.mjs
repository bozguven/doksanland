// The start of every shift in one call: what waits, and nothing that does not. No AI, reads only. Saves Claude about ten separate calls and the big files (1 Jan 2027, economy.md).
//   node tools/shift.mjs                 what to do now. Steps without work are named "nothing" and are skipped
//   node tools/shift.mjs item N153 ...   everything about single posts: calendar entry, its visuals, photos and clips. Never open campaign.json, visuals.json or photos.json whole
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const D = 'clients/doksanland/', J = (f) => JSON.parse(fs.readFileSync(D + f, 'utf8')), cut = (s, n = 170) => { s = String(s ?? '').replace(/\s*\n\s*/g, ' / '); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const run = (...a) => { try { return execFileSync('node', a, { encoding: 'utf8', maxBuffer: 5e7, stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { return `COULD NOT RUN ${a.join(' ')}: ${cut(e.stderr || e.message)}`; } };
const gh = (...a) => execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 5e7, stdio: ['ignore', 'pipe', 'pipe'] });
const c = J('campaign.json').items, [cmd, ...ids] = process.argv.slice(2);
if (cmd === 'item') {
  const V = J('visuals.json'), P = J('photos.json').photos, C = J('clips.json').clips;
  for (const id of ids.map((x) => x.toUpperCase())) {
    const i = c.find((x) => x.id === id); if (!i) { console.log(`${id}: not in the calendar`); continue; }
    const v = V.filter((x) => x.id.startsWith(id.toLowerCase() + '-')), pics = [...new Set(v.map((x) => x.photo).filter(Boolean))], clips = [...new Set(v.map((x) => x.clip).filter(Boolean))];
    console.log(JSON.stringify({ post: i, visuals: v, photos: Object.fromEntries(pics.map((k) => [k, P[k]])), clips: Object.fromEntries(clips.map((k) => [k, C[k]])) }, null, 1));
  }
  process.exit(0);
}
const say = (h, l) => { const t = (Array.isArray(l) ? l : String(l || '').split('\n')).filter(Boolean); console.log(t.length ? `\n## ${h}\n${t.join('\n')}` : `\n## ${h}: nothing`); return t.length; };
const now = new Date(), ist = (n = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(+now + n * 864e5)), clock = (z) => new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit' }).format(now);
console.log(`${ist()} · ${clock('Europe/Istanbul')} Istanbul · ${clock('Europe/Paris')} Paris. First of all: Bertuğ's notes (control-room.md, "At the start of a shift").`);
// 1. promises
const jobs = run('tools/jobs.mjs').split('\n'), today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now), J1 = J('jobs.json').jobs;
const mac = (x) => /Mac|Bertuğ/.test(x.needs || ''), due = J1.filter((x) => x.state === 'planned' && x.at.slice(0, 10) <= today && !mac(x)); // what needs his Mac or himself is no job of a shift
say('Jobs due today or late (tools/jobs.mjs)', [...jobs.filter((l) => l.startsWith('LATE') && !J1.some((x) => mac(x) && l.startsWith(`LATE ${x.name}:`))), ...due.map((x) => `${x.at}  ${x.id}: ${x.name}${x.needs ? ` (needs: ${x.needs})` : ''}${x.how ? ` · ${x.how}` : ''}`), ...jobs.filter((l) => l.startsWith('COULD'))]);
// 2. the two creators, comments
const s = run('tools/suggest.mjs').split('\n');
say('Creators: new or unanswered (tools/suggest.mjs; oneri.md, konuk.md)', s.filter((l) => /^(NEW|STILL|LEFT|RULE|COULD|the private)/.test(l) || /^ANSWER .*: (waiting|NOT sent)/.test(l)));
say('Creators: ideas not made yet', s.filter((l) => l.startsWith('IDEA')).map((l) => cut(l, 130)));
try {
  const rel = JSON.parse(gh('repos/bozguven/doksanland/releases?per_page=30')).find((x) => x.draft && x.name === 'inbox'), a = rel?.assets.find((x) => x.name === 'comments.json');
  const w = a ? JSON.parse(gh('-H', 'Accept: application/octet-stream', `repos/bozguven/doksanland/releases/assets/${a.id}`)).waiting || [] : [];
  say('Comments waiting for an answer (topluluk.md)', w.length ? [`${w.length} waiting`] : []);
} catch (e) { say('Comments', [`the private inbox could not be read: ${cut(e.message)}`]); }
say('Old permission requests', run('tools/permissions.mjs').split('\n').filter((l) => !l.startsWith('sent')).concat('five mails of December: look for a no in Gmail only in the evening shift'));
// 3. the day
try { execFileSync('git', ['fetch', '-q', 'origin', '+radar:refs/remotes/origin/radar'], { stdio: 'pipe' }); } catch {}
say('Big stories without a yes or no (tools/news.mjs)', run('tools/news.mjs').split('\n').filter((l) => /^(DECIDE|COULD)/.test(l)));
try {
  const r = JSON.parse(execFileSync('git', ['show', 'refs/remotes/origin/radar:radar.json'], { encoding: 'utf8', maxBuffer: 5e7 }));
  say('Radar: a waiting post fits today, or clashes with the news (genel-yayin-yonetmeni.md, "Today first")', [...r.fits.filter((f) => f.strong).map((f) => `FITS ${f.id} (${f.date}) ${cut(f.post, 60)} ← ${cut(f.why.join(' | '))}`), ...r.clashes.map((f) => `CLASH ${f.id} (${f.date}) ${cut(f.post, 60)} ← ${cut(f.why.join(' | '))}`)]);
  say(`Radar: hot now (${Math.round((now - Date.parse(r.at)) / 6e4)} min old)`, r.leads.filter((l) => l.hot).slice(0, 12).map((l) => cut(`${l.sources.length} sources${l.searches ? `, ${l.searches} searches` : ''} | ${l.title}`)));
} catch (e) { say('Radar', [`could not be read: ${cut(e.message)}`]); }
// 4. the calendar
const live = (i) => !['retired', 'missed', 'failed'].includes(i.status), line = (i) => `${i.date.slice(5)} ${i.time} ${i.id.padEnd(5)} ${i.status.padEnd(9)} ${i.format.padEnd(8)} ${(i.desk || '').padEnd(8)} ${cut(i.title, 90)}${(i.needs || []).length ? ` · NEEDS: ${cut(i.needs.join(' · '), 160)}` : ''}`;
const gone = c.filter((i) => ['failed', 'missed'].includes(i.status) && i.date >= ist(-2)).concat(c.filter((i) => i.status === 'publishing'));
say('Did not go out', gone.map(line));
say('Calendar: today and the next 4 days, Istanbul time (one post in full: node tools/shift.mjs item <id>)', c.filter((i) => live(i) && i.date >= ist() && i.date <= ist(4)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map(line));
say('Wait for the editor in chief (tools/decide.mjs)', [...new Set(run('tools/decide.mjs').split('\n').filter((l) => /^N\d+ |^COULD/.test(l)).map((l) => cut(l, 110)))]);
const days = run('tools/decide.mjs', 'days').split('\n'), made = days.slice(0, 4).map((l) => +(l.match(/(\d+) made/) || [0, 0])[1]), stock = c.filter((i) => i.stock && i.status === 'approved').length;
say('Places', days);
const reels = [0, 1, 2, 3].map((n) => ist(n)).filter((d) => !c.some((i) => live(i) && i.status !== 'draft' && i.date === d && i.format === 'reel'));
const short = made.reduce((n, x) => n + Math.max(0, 2 - x), 0), fill = Math.max(0, 4 - stock);
console.log(`\n## New timeless posts to make: ${short + fill} (${short} for days with fewer than 2, ${fill} for the stock: it has ${stock}, 4 is enough)${reels.length ? ` · no Reel yet on ${reels.join(', ')}: turn or move one` : ''}`);
if (short + fill) { const m = run('tools/campaign.mjs', 'mix').split('\n'); console.log(m.filter((l) => /too few|Other people|AI pictures|due now/.test(l)).map((l) => cut(l, 260)).join('\n')); }
else console.log('0 means: no new timeless post in this shift. News, a trend, a famous person and the picks of the two creators are always made.');
// 5. the machine
try { const t = J('tech.json'); say(`Health check (${t.at.slice(0, 16)} UTC)`, t.findings.filter((f) => f.level === 'error').map((f) => `ERROR ${cut(f.what)} → ${cut(f.fix, 120)}`)); } catch {}
