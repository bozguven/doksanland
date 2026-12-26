// The choosers: people Bertuğ named, who share funny things with @doksanland by direct message. Runs on GitHub (community.yml, every 5 minutes), no AI.
// It opens only their conversations. All other messages of the page are never read. Nothing of the content goes into a log or this public repository:
//   draft release "inbox" (private)   suggestions.json (the list) · pick-<n>.jpg|mp4 (the picture, deleted after 14 days or when decided)
//   clients/doksanland/suggestions.json (public)   only our own words: number, idea, decision (tools/suggest.mjs)
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { ours, marked } from './ours.mjs';
const T = process.env.META_PAGE_TOKEN, R = process.env.GITHUB_REPOSITORY, GH = process.env.GH_TOKEN, G = 'https://graph.facebook.com/v25.0', DAYS = 14, H = { Authorization: `Bearer ${GH}`, Accept: 'application/vnd.github+json' };
const meta = async (u, p = {}) => { const x = new URL(u.startsWith('http') ? u : `${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v); const j = await (await fetch(x, { headers: { Authorization: `OAuth ${T}` } })).json(); if (j.error) throw new Error(`${j.error.code} ${String(j.error.message).slice(0, 160)}`); return j; };
const gh = async (m, u, body, type = 'application/json') => { const r = await fetch(u.startsWith('http') ? u : `https://api.github.com/repos/${R}/${u}`, { method: m, headers: { ...H, 'Content-Type': type }, body }); if (!r.ok) throw new Error(`GitHub ${r.status}`); return r.status === 204 ? null : r.json(); };
const rel = (await gh('GET', 'releases?per_page=30')).find((x) => x.draft && x.name === 'inbox'); if (!rel) { console.log('no private inbox yet'); process.exit(0); }
const asset = (n) => rel.assets.find((a) => a.name === n), read = async (n, d) => { const a = asset(n); if (!a) return d; const r = await fetch(a.url, { headers: { ...H, Accept: 'application/octet-stream' } }); return r.ok ? r.json() : d; };
const drop = async (n) => { const a = asset(n); if (a) { await gh('DELETE', `releases/assets/${a.id}`); rel.assets = rel.assets.filter((x) => x !== a); } }, put = async (n, body, type) => { await drop(n); rel.assets.push(await gh('POST', `https://uploads.github.com/repos/${R}/releases/${rel.id}/assets?name=${n}`, body, type)); };
// only these accounts may suggest: fingerprints of the user names, so no name is in this public file. A new chooser is only added by Bertuğ in the main chat
const WHO = { oneri: 'a2524fa91fe3f24c468b4365b3c1cb827ab03562a044ee02936030248a52cd8c', konuk: '9a7c441b4f9dfe17ad0ba4fe1d85c8d66f5cf48f1d4fe0a1605bd0795b76b863' };   // desk: fingerprint
const print = (name) => createHash('sha256').update(`doksanland:${name}`).digest('hex');
const box = await read('suggestions.json', { next: 1, seen: [], list: [] }), before = JSON.stringify(box);
const START = Date.parse('2026-12-25T21:36:00Z');   // the day she became a chooser: older messages are never opened
box.threads ||= box.thread ? { oneri: box.thread } : {}; delete box.thread;
if (box.v !== 2) { box.v = 2; box.list = box.list.filter((x) => x.who !== 'konuk'); box.fresh = true; }   // 25 Dec 2026: read her first shares again, an error had thrown some away
const me = await meta('me', { fields: 'id' }).catch(() => null);
for (const [who, mark] of Object.entries(WHO)) try {
  const his = (name) => print(name) === mark;
  if (!me) throw new Error('no access');
  // the conversation: found once by the user name, then opened directly by its number
  if (!box.threads[who]) for (let u = `${me.id}/conversations`, p = { platform: 'instagram', fields: 'id,participants', limit: '50' }, k = 0; u && !box.threads[who] && k < 6; k++) {
    const j = await meta(u, p), t = (j.data || []).find((c) => (c.participants?.data || []).some((x) => his(x.username)))?.id; if (t) box.threads[who] = t; u = j.paging?.next; p = {}; }
  if (!box.threads[who]) { console.log(`${who}: no conversation yet`); continue; }
  const ids = ((await meta(box.threads[who], { fields: 'messages.limit(20){id,created_time,from}' })).messages?.data || []).filter((m) => his(m.from?.username) && (!box.seen.includes(m.id) || (box.fresh && who === 'konuk')) && (who !== 'konuk' || Date.parse(m.created_time) >= START)).reverse();
  for (const m of ids) {
    const d = { ...m }, miss = []; for (const f of ['message', 'attachments', 'shares', 'story', 'is_unsupported']) try { Object.assign(d, await meta(m.id, { fields: f })); } catch (e) { miss.push(`${f}: ${e.message.slice(0, 60)}`); }
    const n = box.next++, text = d.message || '', web = new Set(), media = [];
    const walk = (o) => { if (typeof o === 'string') { if (/^https:\/\//.test(o)) (/instagram\.com\/(p|reel|reels|stories|share)\//.test(o) ? web.add(o) : media.push(o)); } else if (o && typeof o === 'object') Object.values(o).forEach(walk); };
    walk(d.attachments); walk(d.shares); walk(d.story); for (const l of text.match(/https:\/\/\S+/g) || []) web.add(l);
    let file = ''; for (const u of media) { try { const r = await fetch(u, { signal: AbortSignal.timeout(40000) }), t = r.headers.get('content-type') || '', e = /jpe?g|webp|png/.test(t) ? 'jpg' : /mp4|video/.test(t) ? 'mp4' : ''; if (!r.ok || !e) continue; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 40e6) continue; file = `pick-${n}.${e}`; await put(file, b, t); break; } catch {} }
    // a comment comes as a message of its own: it belongs to the last share before it (up to 10 minutes), or to a share that follows within 90 seconds
    const share = !!(file || web.size || !text.trim()), when = Date.parse(d.created_time), mine = box.list.filter((x) => (x.who || 'oneri') === who), last = mine.at(-1), gap = last ? when - Date.parse(last.at) : Infinity;
    if (last && !share && last.share && gap <= 6e5 && !marked(text)) { last.text = [last.text, text].filter(Boolean).join(' / '); box.seen.push(m.id); box.next--; console.log(`${who}: joined to the pick before it`); continue; }
    if (last && share && !last.share && gap <= 9e4 && !text) { Object.assign(last, { share, file, links: [...web], hidden: !file && !web.size }); box.seen.push(m.id); console.log(`${who}: joined to the pick before it`); continue; }
    box.list.push({ n, who, at: d.created_time, text, links: [...web], file, share, hidden: share && !file && !web.size, ...(miss.length ? { miss } : {}) }); box.seen.push(m.id);
    console.log(`${who}: pick ${n}: ${text ? 'text' : 'no text'}, ${web.size} links, ${file ? file.split('.')[1] : 'no picture'}${d.is_unsupported ? ', Instagram keeps it closed' : ''}${miss.length ? `, not readable: ${miss.join(' | ')}` : ''}`);
  }
  if (!ids.length) console.log(`${who}: nothing new`);
} catch (e) { console.log(`${who}: messages could not be read: ${e.message}`); }
// Ordinary chat is none of our business: from the second chooser only a share counts (with the words next to it), or a text about our work (ours.mjs). Of the rest only the time is kept, so the desk can say that something was left unread
const chat = (x) => x.who === 'konuk' && (Date.parse(x.at) < START || (x.text && !x.share && !x.file && !x.links.length && !ours(x.text) && Date.now() - Date.parse(x.at) > 12e4));
const talk = box.list.filter(chat); for (const x of talk) if (x.file) await drop(x.file); box.list = box.list.filter((x) => !chat(x)); if (talk.length) box.unread = [...(box.unread || []), ...talk.map((x) => x.at)].slice(-10); if (talk.length) console.log(`${talk.length} ordinary messages thrown away`);
// tidy up: decided or old
const done = JSON.parse(fs.readFileSync('clients/doksanland/suggestions.json', 'utf8')).picks.filter((p) => ['no', 'made', 'note'].includes(p.state)).map((p) => p.n);
for (const x of box.list) if (x.file && (done.includes(x.n) || Date.now() - Date.parse(x.at) > DAYS * 864e5)) { await drop(x.file); x.file = ''; }
box.list = box.list.slice(-60); box.seen = box.seen.slice(-200);
if (box.fresh) { delete box.fresh; }
if (JSON.stringify(box) !== before) await put('suggestions.json', JSON.stringify(box), 'application/json');
