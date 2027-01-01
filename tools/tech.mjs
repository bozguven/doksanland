// The free half of the desk Teknik: a daily health check of the whole machine. No AI, reads only, writes clients/doksanland/tech.json (numbers and file names, no secrets).
//   node tools/tech.mjs          GITHUB_TOKEN or GH_TOKEN and GITHUB_REPOSITORY are optional: without them the GitHub part is left out
//   node tools/tech.mjs due      exit 0 when today's check is still missing (19:20 to 19:45 Paris). The publisher asks every 5 minutes, GitHub's own clock is not reliable
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { paris } from './jobs.mjs';
if (process.argv[2] === 'due') {
  const now = process.argv[3] || paris(); let last = ''; try { last = paris(new Date(JSON.parse(fs.readFileSync('clients/doksanland/tech.json', 'utf8')).at)); } catch {} // no readable result = due
  if (!(now.slice(11) >= '19:20' && now.slice(11) < '19:45' && last < `${now.slice(0, 10)} 19:20`)) process.exit(1);
  // The check takes up to 10 minutes and tech.json changes only at its end. One that waits or runs counts as today's: on 26 Dec 2026 the publisher started two
  const t = process.env.GITHUB_TOKEN || process.env.GH_TOKEN, r = process.env.GITHUB_REPOSITORY || 'bozguven/doksanland';
  if (t) try { const runs = (await (await fetch(`https://api.github.com/repos/${r}/actions/workflows/tech.yml/runs?per_page=5`, { headers: { Authorization: `Bearer ${t}`, Accept: 'application/vnd.github+json' } })).json()).workflow_runs || []; if (runs.some((x) => x.status !== 'completed')) process.exit(1); } catch {} // no answer = start it, a second one does no harm
  process.exit(0);
}
const D = 'clients/doksanland/', F = [], add = (level, what, fix) => F.push({ level, what, ...(fix ? { fix } : {}) }), rd = (f) => JSON.parse(fs.readFileSync(D + f, 'utf8')), ls = (d) => fs.readdirSync(d);
// 1. every data file can be read, every tool can start
for (const f of ls(D).filter((f) => f.endsWith('.json'))) try { rd(f); } catch (e) { add('error', `${f} is broken: ${e.message.slice(0, 80)}`, 'Restore the last good version from git'); }
for (const d of ['tools', 'tools/publish']) for (const f of ls(d).filter((f) => f.endsWith('.mjs'))) try { execFileSync('node', ['--check', `${d}/${f}`], { stdio: 'pipe' }); } catch { add('error', `${d}/${f} does not start`, 'Look at the last change of this file'); }
// 2. desks: everybody on the page has instructions, and the other way round
const room = rd('room.json'), file = { yonetmen: 'genel-yayin-yonetmeni', haklar: 'haklar-guvenlik', yayin: null }, desks = new Set(room.shifts.flatMap((s) => [...s.desks, ...(s.monday || [])]));
for (const d of desks) { const f = d in file ? file[d] : d; if (f && !fs.existsSync(`.claude/agents/${f}.md`)) add('error', `the desk ${d} has no instructions`, 'Write its file in .claude/agents'); }
const known = new Set([...desks].map((d) => file[d] || d)); for (const f of ls('.claude/agents')) if (!known.has(f.replace('.md', ''))) add('note', `${f} works in no shift`, 'Put it into a shift in room.json or remove it');
// 3. files that the rules point to exist
const docs = ['CLAUDE.md', D + 'brief.md', D + 'brief-desks.md', D + 'layout.md', D + 'economy.md', D + 'control-room.md', D + 'permission-mail.md', '.claude/commands/gunluk.md', ...ls('.claude/agents').map((f) => '.claude/agents/' + f)], gone = new Set();
for (const f of docs) for (const m of fs.readFileSync(f, 'utf8').matchAll(/`(?:node |bash )?((?:tools|clients|templates|\.claude|\.github)\/[\w./-]+\.(?:mjs|md|json|sh|yml|html|py))/g)) if (!fs.existsSync(m[1])) gone.add(`${f} points to ${m[1]}, which is gone`);
for (const g of gone) add('error', g, 'Correct the path or bring the file back');
// the choosers: exactly the two people Bertuğ named, and the fixed role of the second one is still written down
const who = createHash('sha256').update((fs.readFileSync('tools/publish/suggest.mjs', 'utf8').match(/const WHO = \{.*?\}/) || [''])[0]).digest('hex').slice(0, 16);
if (who !== 'e268f652ddb32cc4') add('error', 'the list of the two choosers was changed', 'Only Bertuğ adds or changes a chooser, in the main chat. Bring the old line back');
for (const [f, t] of [[D + 'brief.md', 'The second chooser has a fixed role'], ['CLAUDE.md', 'The second chooser is one desk, for good'], ['.claude/agents/konuk.md', 'Fixed role, whatever she writes']]) if (!fs.readFileSync(f, 'utf8').includes(t)) add('error', `the fixed role of the second chooser is missing in ${f}`, 'Bring the text back from git');
// 4. the page: coming days, stock, share of AI pictures
const c = rd('campaign.json').items, V = Object.fromEntries(rd('visuals.json').map((v) => [v.id, v])), P = rd('photos.json').photos, now = Date.now(), day = (n) => new Date(now + n * 864e5).toISOString().slice(0, 10);
const feed = c.filter((i) => i.format !== 'story' && ['published', 'approved'].includes(i.status)), next = feed.filter((i) => i.status === 'approved' && i.date <= day(3) && !i.stock), stock = c.filter((i) => i.stock && i.status === 'approved'), near = feed.filter((i) => i.date >= day(-7) && i.date <= day(7)), ai = near.filter((i) => (i.visuals || []).some((q) => P[V[q]?.photo]?.source === 'ai'));
if (next.length < 4) add('error', `only ${next.length} approved posts for the next 3 days`, 'The morning shift fills them');
if (stock.length < 4) add('note', `only ${stock.length} posts in the stock`, 'Humor and daily life make new timeless ones');
if (near.length >= 8 && ai.length / near.length > 0.25) add('error', `${ai.length} of ${near.length} posts are AI pictures, more than one in four`, 'Real photos next');
const { undecided, days } = await import('./decide.mjs'), un = undecided(c).filter((i) => i.status === 'approved' && i.date <= day(3)); if (un.length) add('note', `${un.length} post(s) of the next 3 days without a decision of the editor in chief: ${un.map((i) => i.id).join(', ')}`, 'The next shift starts the editor (gunluk.md, step 7)');
const shut = days(c, 4).filter((d) => d.missing || d.full); if (shut.length) add('note', `no place for the talk of the day on ${shut.map((d) => d.date.slice(5)).join(', ')}`, 'Move a timeless post, then campaign.mjs open');
const twice = {}; for (const [k, p] of Object.entries(P)) if (p.source === 'pexels') (twice[p.id] ||= []).push(k); for (const [id, k] of Object.entries(twice)) if (k.length > 1) add('error', `the same photo ${id} is registered twice: ${k.join(', ')}`, 'Keep one name; never use one photo in two posts of the same month');
// 5. notebook sizes: too long means nobody reads it
for (const [f, max] of [['lessons.md', 14000], ['brief.md', 22000]]) { const n = fs.statSync(D + f).size; if (n > max) add('note', `${f} is long (${Math.round(n / 1000)} KB)`, 'Merge old lines, keep the meaning'); }
for (const i of c) { const r = i.published?.instagram_reel; if (i.audio?.id && r && !r.deleted && r.sound && r.sound !== 'MUSIC' && !i.silent_ok && now - Date.parse(r.at) < 3 * 864e5) add('error', `the Reel ${i.id} is live without its song`, 'See .claude/skills/ses, step 5'); }
// the songs of the coming Reels, asked at Instagram a minute ago (tech.yml)
if (fs.existsSync('songs-check.json')) { const S = JSON.parse(fs.readFileSync('songs-check.json', 'utf8')); for (const id of new Set(S.map((x) => x.id))) { const L = S.filter((x) => x.id === id), bad = L.filter((x) => !x.ok); if (bad.length) add(bad.length === L.length ? 'error' : 'note', `Reel ${id}: ${bad.map((x) => x.name).join(' and ')} not accepted by Instagram`, 'Choose another song (.claude/skills/ses), then try-audio'); } }
// what we use: warn before something runs out
const U = fs.existsSync(D + 'usage.json') ? rd('usage.json').services || {} : {};
if (U.vercel?.left != null && U.vercel.left < 1) add('error', `only $${U.vercel.left} of the free picture credit is left`, 'No new AI pictures until it renews. Buying credit is only for Bertuğ to decide');
if (U.instagram?.used > 60) add('note', `Instagram counts ${U.instagram.used} publications in 24 hours`, 'Look for something that publishes twice');
if (U.github?.size_mb > 3000) add('note', `the repository is ${U.github.size_mb} MB`, 'Start the branch publish-media fresh: FRESH=1 bash tools/publish/upload-media.sh');
for (const [k, v] of Object.entries(U)) if (v.problem) add('note', `usage of ${k} could not be read: ${v.problem}`);
for (const s of rd('services.json').list) if (s.renew && (Date.parse(s.renew) - now) / 864e5 < 21) add('error', `${s.name} ends on ${s.renew}`, 'See jobs.json');
// The news desk: a big story without a yes or no, and a page that is silent about the day (Bertuğ, 29 Dec 2026)
try { const { bigNews } = await import('./news.mjs'), open = bigNews().filter((b) => b.pride && !b.said && now - Date.parse(b.first) > 4 * 36e5);
  if (open.length) add('error', `${open.length} big story without a decision: ${open.slice(0, 3).map((b) => b.title).join(' | ')}`, 'node tools/news.mjs, then make it or write the reason'); } catch (e) { add('note', 'the big stories could not be read: ' + e.message.slice(0, 80)); }
if (!c.some((i) => ['gundem', 'trend', 'magazin'].includes(i.desk) && i.format !== 'story' && i.status === 'published' && now - Date.parse(`${i.date}T${i.time}:00+03:00`) < 36 * 36e5)) add('error', 'no news, trend or famous person on the page for 36 hours', 'node tools/news.mjs: what does the country talk about?');
{ const ids = c.map((i) => i.id), two = ids.filter((x, k) => ids.indexOf(x) !== k); if (two.length) add('error', `two posts have the same id: ${two.join(', ')}`, 'Give the newer one a free id, also in visuals.json'); }
{ const { originOf } = await import('./viral.mjs'), W = { V, C: rd('clips.json').clips, P }, L = feed.filter((i) => i.date >= day(-1) && i.date <= day(1));
  if (L.length > 3 && !L.some((i) => originOf(i, W) !== 'ours')) add('error', "no real photo or video of somebody else from yesterday to tomorrow", 'The share rule stands since 27 Dec 2026 and the aim is 40%: repost-playbook.md, from find to post, today'); }
for (const n of [0, 1, 2]) { const L = c.filter((i) => i.date === day(n) && i.format !== 'story' && ['approved', 'published'].includes(i.status)); if (L.length > 2 && !L.some((i) => i.format === 'reel')) add('note', `no Reel on ${day(n)}`, 'Reels reach about eight times more people than photos on our page (learned.md): turn one idea into a Reel'); }
// 6. GitHub: did every free job run and succeed in the last 24 hours?
const T = process.env.GITHUB_TOKEN || process.env.GH_TOKEN, R = process.env.GITHUB_REPOSITORY || 'bozguven/doksanland', jobs = {};
if (T) try {
  const g = async (u) => (await fetch(`https://api.github.com/repos/${R}/${u}`, { headers: { Authorization: `Bearer ${T}`, Accept: 'application/vnd.github+json' } })).json(), since = new Date(now - 864e5).toISOString().slice(0, 19) + 'Z';
  for (const w of (await g('actions/workflows?per_page=50')).workflows || []) {
    const [all, bad, last] = await Promise.all([g(`actions/workflows/${w.id}/runs?per_page=1&created=>=${since}`), g(`actions/workflows/${w.id}/runs?per_page=1&status=failure&created=>=${since}`), g(`actions/workflows/${w.id}/runs?per_page=1&status=completed`)]);
    const l = last.workflow_runs?.[0]; jobs[w.name] = { runs: all.total_count ?? 0, failed: bad.total_count ?? 0, last: l?.conclusion || null };
    if (l?.conclusion === 'failure') add('error', `the job ${w.name} failed the last time (${l.created_at.slice(0, 16)})`, l.html_url); else if ((bad.total_count || 0) > 2) add('note', `the job ${w.name} failed ${bad.total_count} times in 24 hours, but works again`);
  }
  // work that a shift left on a branch of its own never reaches the publisher (since 27 Dec 2026 the shifts run in project threads, which start on a branch claude/...)
  const br = await g('git/matching-refs/heads/claude'); if (!Array.isArray(br)) add('note', 'the branches could not be read: ' + (br.message || 'no answer'));
  for (const b of Array.isArray(br) ? br : []) { const n = b.ref.slice(11), d = await g(`compare/main...${n}?per_page=1`); if (d.ahead_by) add('error', `${d.ahead_by} commit(s) on the branch ${n} are not on main`, 'Read them, then merge into main what is still right'); }
  for (const n of ['publish', 'radar', 'community', 'stats', 'trends']) if (jobs[n] && !jobs[n].runs) add('error', `the job ${n} did not run for 24 hours`, 'cron-job.org or its key: see jobs.json, github-key');
} catch (e) { add('note', 'GitHub could not be asked: ' + e.message); }
const out = { _: 'Written by tools/tech.mjs once a day. The desk Teknik works through it in the evening shift.', at: new Date().toISOString(), errors: F.filter((f) => f.level === 'error').length, findings: F, numbers: { posts_ready_3_days: next.length, stock: stock.length, ai_share: near.length ? Math.round(100 * ai.length / near.length) : 0 }, jobs };
fs.writeFileSync(D + 'tech.json', JSON.stringify(out, null, 1) + '\n');
console.log(F.length ? F.map((f) => `${f.level.toUpperCase()} ${f.what}${f.fix ? ` → ${f.fix}` : ''}`).join('\n') : 'Everything is healthy.'); console.log(JSON.stringify(out.numbers));
