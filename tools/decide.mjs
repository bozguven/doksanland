// The editor in chief's decision on every post: who said yes, when, and why. The rights gate asks "may we?", the editor asks "is it good enough, and is this its day?".
// A separate subagent (genel-yayin-yonetmeni) that did not make the posts and did not talk to a chooser decides. Bertuğ, 26 Dec 2026: no lock in the code for now, so a missing decision is a warning and never stops a post.
//   node tools/decide.mjs                      what still waits for the editor, without saying whose idea it is
//   node tools/decide.mjs all                  the same for every coming post, to look at the whole plan again
//   node tools/decide.mjs <id> yes|later|no "<why>" ["<what it was better than>"]     our own words, public file. later = back to draft, no = out
//   node tools/decide.mjs days [n]             the coming days: made posts, open places, what is missing
import fs from 'node:fs';
const D = 'clients/doksanland/', F = D + 'campaign.json', J = (f) => JSON.parse(fs.readFileSync(D + f, 'utf8'));
const at = (i) => Date.parse(`${i.date}T${i.time}:00+03:00`), LIVE = ['draft', 'ready', 'approved'];
const coming = (items) => items.filter((i) => i.format !== 'story' && LIVE.includes(i.status) && /^\d{4}-/.test(i.date) && at(i) > Date.now()).sort((a, b) => at(a) - at(b));
// What people see. A decision counts only for the version it was made for
export const seen = (i) => { const V = Object.fromEntries(J('visuals.json').map((v) => [v.id, v])); return [i.caption_tr, ...(i.visuals || []).map((v) => { const { stamp, ...x } = V[v] || { id: v }; return JSON.stringify(x); })].join('|'); };
const hash = (s) => { let h = 5381; for (const ch of s) h = (h * 33 ^ ch.codePointAt(0)) >>> 0; return h.toString(36); };
export const decided = (i) => i.decision?.verdict === 'yes' && i.decision.of === hash(seen(i));
export const undecided = (items) => coming(items).filter((i) => !decided(i));
// The plan of a day: at most 3 made posts and one evening place for what people talk about on that day. A day of its own (New Year's Eve) may have 4 posts that belong to it.
export const EVENING = '18:30';   // the afternoon shift starts at 16:37 in Istanbul: a place before that can only be filled in the morning
export function days(items, n = 7) {
  return [...Array(n)].map((_, k) => { const date = new Date(Date.now() + 3 * 36e5 + k * 864e5).toISOString().slice(0, 10), X = items.filter((i) => i.date === date && i.format !== 'story'), made = X.filter((i) => ['approved', 'publishing', 'published', 'ready'].includes(i.status)), open = X.filter((i) => i.status === 'planned'), own = made.filter((i) => i.fixed || i.today).length;
    return { date, made: made.length, open: open.map((i) => `${i.time} ${i.desk}`), missing: !open.length && !made.some((i) => i.today) && own < 4 && k > 0, full: made.length > 3 && own < made.length }; });
}
if (process.argv[1]?.endsWith('decide.mjs')) {
  const [id, verdict, why, over] = process.argv.slice(2), c = JSON.parse(fs.readFileSync(F, 'utf8'));
  if (id === 'days') for (const d of days(c.items, +verdict || 7)) console.log(`${d.date}  ${d.made} made  ${d.open.length ? 'open: ' + d.open.join(', ') : 'no open place'}${d.missing ? '  MISSING: keep one place after ' + EVENING : ''}${d.full ? '  TOO FULL: move a timeless post' : ''}`);
  else if (!id || id === 'all') {
    const V = Object.fromEntries(J('visuals.json').map((v) => [v.id, v])), L = id ? coming(c.items) : undecided(c.items);
    for (const i of L) console.log(`${i.id} ${i.date} ${i.time} ${i.format}${i.fixed ? ` · only on its day: ${i.fixed}` : ''}${i.today ? ` · today: ${i.today}` : ''}${['trend', 'gundem'].includes(i.desk) ? ' · news or trend of these days, old after a few days' : ''}\n  picture: ${(i.format === 'reel' ? [i.id.toLowerCase() + '-1'] : i.visuals).map((v) => `control-room/p/${v}.jpg`).join(' ')}\n  line: ${(i.visuals || []).map((v) => V[v]?.text).filter(Boolean).join(' / ').replace(/\n/g, ' ') || i.title}\n  caption: ${(i.caption_tr || '').split('\n\n')[0].replace(/\n/g, ' / ')}\n  for: ${i.send_to || 'NOBODY NAMED'}`);
    console.log(`${L.length} post(s)${id ? '' : ' wait for the editor'}`);
  } else {
    const i = c.items.find((x) => x.id === id.toUpperCase());
    if (!i || !LIVE.includes(i.status) || !['yes', 'later', 'no'].includes(verdict) || (why || '').length < 15 || /@\w|https?:/.test(why + (over || ''))) { console.error('decide.mjs <id of a coming post> yes|later|no "<why, our own words, no names>" ["<better than what>"]'); process.exit(1); }
    i.decision = { verdict, by: 'genel-yayin-yonetmeni', at: new Date().toISOString().slice(0, 16) + 'Z', why, ...(over ? { over } : {}), of: hash(seen(i)) };
    if (verdict === 'no') { i.status = 'retired'; i.approval = null; } if (verdict === 'later') { i.status = 'draft'; i.approval = null; i.needs = [...new Set([...(i.needs || []), `Editor: ${why}`])]; delete i.stock; }
    fs.writeFileSync(F, JSON.stringify(c, null, 2) + '\n'); console.log(`${i.id}: ${verdict}`);
  }
}
