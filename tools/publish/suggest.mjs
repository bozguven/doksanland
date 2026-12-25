// The choosers: people Bertuğ named, who share funny things with @doksanland by direct message. Runs on GitHub (community.yml, every 5 minutes), no AI.
// It opens only their conversations. All other messages of the page are never read. Nothing of the content goes into a log or this public repository:
//   draft release "inbox" (private)   suggestions.json (the list) · pick-<n>.jpg|mp4 (the picture, deleted after 14 days or when decided)
//   clients/doksanland/suggestions.json (public)   only our own words: number, idea, decision (tools/suggest.mjs)
import fs from 'node:fs'; import { createHash } from 'node:crypto';
const T = process.env.META_PAGE_TOKEN, R = process.env.GITHUB_REPOSITORY, GH = process.env.GH_TOKEN, G = 'https://graph.facebook.com/v25.0', DAYS = 14, H = { Authorization: `Bearer ${GH}`, Accept: 'application/vnd.github+json' };
const meta = async (u, p = {}) => { const x = new URL(u.startsWith('http') ? u : `${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v); const j = await (await fetch(x, { headers: { Authorization: `OAuth ${T}` } })).json(); if (j.error) throw new Error(`${j.error.code} ${String(j.error.message).slice(0, 160)}`); return j; };
const gh = async (m, u, body, type = 'application/json') => { const r = await fetch(u.startsWith('http') ? u : `https://api.github.com/repos/${R}/${u}`, { method: m, headers: { ...H, 'Content-Type': type }, body }); if (!r.ok) throw new Error(`GitHub ${r.status}`); return r.status === 204 ? null : r.json(); };
const rel = (await gh('GET', 'releases?per_page=30')).find((x) => x.draft && x.name === 'inbox'); if (!rel) { console.log('no private inbox yet'); process.exit(0); }
const asset = (n) => rel.assets.find((a) => a.name === n), read = async (n, d) => { const a = asset(n); if (!a) return d; const r = await fetch(a.url, { headers: { ...H, Accept: 'application/octet-stream' } }); return r.ok ? r.json() : d; };
const drop = async (n) => { const a = asset(n); if (a) { await gh('DELETE', `releases/assets/${a.id}`); rel.assets = rel.assets.filter((x) => x !== a); } }, put = async (n, body, type) => { await drop(n); rel.assets.push(await gh('POST', `https://uploads.github.com/repos/${R}/releases/${rel.id}/assets?name=${n}`, body, type)); };
// only these accounts may suggest: fingerprints of the user names, so no name is in this public file. A new chooser is only added by Bertuğ in the main chat
const WHO = { oneri: 'a2524fa91fe3f24c468b4365b3c1cb827ab03562a044ee02936030248a52cd8c', konuk: '9a7c441b4f9dfe17ad0ba4fe1d85c8d66f5cf48f1d4fe0a1605bd0795b76b863' };   // desk: fingerprint
const print = (name) => createHash('sha256').update(`doksanland:${name}`).digest('hex');
if (process.env.SHAPE) {   // what does Instagram send for a share? Only names of fields, kinds and hosts, never content
  const b = await read('suggestions.json', { threads: {}, list: [] }), shape = (o) => typeof o === 'string' ? (/^https?:/.test(o) ? `<link ${new URL(o).host}>` : `<text ${o.length}>`) : Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o;
  const ms = (await meta(b.threads.konuk, { fields: 'messages.limit(20){id,created_time,from}' })).messages.data.filter((m) => b.list.some((x) => x.who === 'konuk' && x.at === m.created_time));
  for (const m of ms) { console.log('--- message', m.created_time.slice(11, 19)); for (const f of ['attachments', 'shares', 'story', 'is_unsupported', 'attachments{id,name,mime_type,image_data,video_data,file_url,generic_template,type,payload}', 'shares{id,name,link,description,template}', 'reel', 'tags', 'sticker']) try { const r = await meta(m.id, { fields: f }); delete r.id; console.log(f, JSON.stringify(shape(r)).slice(0, 700));
      const urls = []; const w = (o) => typeof o === 'string' ? /^https:/.test(o) && urls.push(o) : o && typeof o === 'object' && Object.values(o).forEach(w); w(r);
      if (f === 'attachments' || f === 'shares') for (const u of urls) try { const q = await fetch(u, { signal: AbortSignal.timeout(20000) }); console.log('   ', new URL(u).host, q.status, q.headers.get('content-type'), q.headers.get('content-length')); await q.body?.cancel(); } catch (e) { console.log('   ', new URL(u).host, e.name); } } catch (e) { console.log(f, 'ERR', e.message.slice(0, 110)); } }
  process.exit(0); }
const box = await read('suggestions.json', { next: 1, seen: [], list: [] }), before = JSON.stringify(box);
const START = Date.parse('2026-12-25T21:36:00Z');   // the day she became a chooser: older messages are never opened
box.threads ||= box.thread ? { oneri: box.thread } : {}; delete box.thread;
const me = await meta('me', { fields: 'id' }).catch(() => null);
for (const [who, mark] of Object.entries(WHO)) try {
  const his = (name) => print(name) === mark;
  if (!me) throw new Error('no access');
  // the conversation: found once by the user name, then opened directly by its number
  if (!box.threads[who]) for (let u = `${me.id}/conversations`, p = { platform: 'instagram', fields: 'id,participants', limit: '50' }, k = 0; u && !box.threads[who] && k < 6; k++) {
    const j = await meta(u, p), t = (j.data || []).find((c) => (c.participants?.data || []).some((x) => his(x.username)))?.id; if (t) box.threads[who] = t; u = j.paging?.next; p = {}; }
  if (!box.threads[who]) { console.log(`${who}: no conversation yet`); continue; }
  const ids = ((await meta(box.threads[who], { fields: 'messages.limit(20){id,created_time,from}' })).messages?.data || []).filter((m) => his(m.from?.username) && !box.seen.includes(m.id) && (who !== 'konuk' || Date.parse(m.created_time) >= START)).reverse();
  for (const m of ids) {
    const d = { ...m }, miss = []; for (const f of ['message', 'attachments', 'shares', 'story']) try { Object.assign(d, await meta(m.id, { fields: f })); } catch (e) { miss.push(`${f}: ${e.message.slice(0, 60)}`); }
    const n = box.next++, text = d.message || '', web = new Set(), media = [];
    const walk = (o) => { if (typeof o === 'string') { if (/^https:\/\//.test(o)) (/instagram\.com\/(p|reel|reels|stories|share)\//.test(o) ? web.add(o) : media.push(o)); } else if (o && typeof o === 'object') Object.values(o).forEach(walk); };
    walk(d.attachments); walk(d.shares); walk(d.story); for (const l of text.match(/https:\/\/\S+/g) || []) web.add(l);
    let file = ''; for (const u of media) { try { const r = await fetch(u, { signal: AbortSignal.timeout(40000) }), t = r.headers.get('content-type') || '', e = /jpe?g|webp|png/.test(t) ? 'jpg' : /mp4|video/.test(t) ? 'mp4' : ''; if (!r.ok || !e) continue; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 40e6) continue; file = `pick-${n}.${e}`; await put(file, b, t); break; } catch {} }
    // a comment sent along comes as a message of its own: it belongs to the share next to it
    const near = box.list.find((x) => (x.who || 'oneri') === who && Math.abs(Date.parse(x.at) - Date.parse(d.created_time)) <= 9e4 && (file || web.size ? !x.file && !x.links.length : !x.text));
    if (near && !(near.file && file)) { near.text ||= text; near.links.push(...web); near.file ||= file; box.seen.push(m.id); console.log(`${who}: joined to the pick next to it`); continue; }
    box.list.push({ n, who, at: d.created_time, text, links: [...web], file, ...(miss.length ? { miss } : {}) }); box.seen.push(m.id);
    console.log(`${who}: pick ${n}: ${text ? 'text' : 'no text'}, ${web.size} links, ${file ? file.split('.')[1] : 'no picture'}${miss.length ? `, not readable: ${miss.join(' | ')}` : ''}`);
  }
  if (!ids.length) console.log(`${who}: nothing new`);
} catch (e) { console.log(`${who}: messages could not be read: ${e.message}`); }
// Ordinary chat is none of our business: from the second chooser only a share counts (with the words next to it), or a text that starts with "fikir" or "öneri"
const chat = (x) => x.who === 'konuk' && (Date.parse(x.at) < START || (x.text && !x.file && !x.links.length && !/^\s*(fikir|öneri)/i.test(x.text) && Date.now() - Date.parse(x.at) > 12e4));
const talk = box.list.filter(chat); for (const x of talk) if (x.file) await drop(x.file); box.list = box.list.filter((x) => !chat(x)); if (talk.length) console.log(`${talk.length} ordinary messages thrown away`);
// tidy up: decided or old
const done = JSON.parse(fs.readFileSync('clients/doksanland/suggestions.json', 'utf8')).picks.filter((p) => ['no', 'made'].includes(p.state)).map((p) => p.n);
for (const x of box.list) if (x.file && (done.includes(x.n) || Date.now() - Date.parse(x.at) > DAYS * 864e5)) { await drop(x.file); x.file = ''; }
box.list = box.list.slice(-60); box.seen = box.seen.slice(-200);
if (JSON.stringify(box) !== before) await put('suggestions.json', JSON.stringify(box), 'application/json');
