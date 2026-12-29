// The choosers: people Bertuğ named, who share funny things with @doksanland by direct message. Runs on GitHub (community.yml, every 5 minutes), no AI.
// It opens only their conversations. All other messages of the page are never read. Nothing of the content goes into a log or this public repository:
//   draft release "inbox" (private)   suggestions.json (the list) · pick-<n>.jpg|mp4 (the picture, deleted after 14 days or when decided)
//   clients/doksanland/suggestions.json (public)   only our own words: number, idea, decision (tools/suggest.mjs)
import './budget.mjs';
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { marked, goodReply, urgent, plain } from './ours.mjs';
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
const decided = JSON.parse(fs.readFileSync('clients/doksanland/suggestions.json', 'utf8')).picks.map((p) => p.n);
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
    // People write to a friend in pieces ("abi şu dizide" / "o kadar küçük yapmışlar ki" / "sanki"): what comes within 3 minutes of the last piece is one thought
    { const w = Date.parse(d.created_time), L = box.list.filter((x) => (x.who || 'oneri') === who).at(-1), more = !!(file || web.size || !text.trim());
      if (L && !decided.includes(L.n) && w - Date.parse(L.till || L.at) <= 18e4 && !marked(text) && !(more && L.share && (L.file || !file))) {
        if (text) L.text = [L.text, text].filter(Boolean).join(' / '); if (more) Object.assign(L, { share: true, file: file || L.file || '', links: [...new Set([...(L.links || []), ...web])], hidden: !file && !L.file && !web.size && !(L.links || []).length });
        L.till = d.created_time; box.seen.push(m.id); box.next--; console.log(`${who}: one more piece of the same thought`); continue; } }
    // a comment comes as a message of its own: it belongs to the last share before it (up to 10 minutes), or to a share that follows within 90 seconds
    const share = !!(file || web.size || !text.trim()), when = Date.parse(d.created_time), mine = box.list.filter((x) => (x.who || 'oneri') === who), last = mine.at(-1), gap = last ? when - Date.parse(last.at) : Infinity;
    if (last && !share && last.share && gap <= 6e5 && !marked(text)) { last.text = [last.text, text].filter(Boolean).join(' / '); box.seen.push(m.id); box.next--; console.log(`${who}: joined to the pick before it`); continue; }
    if (last && share && !last.share && gap <= 9e4 && !text) { Object.assign(last, { share, file, links: [...web], hidden: !file && !web.size }); box.seen.push(m.id); console.log(`${who}: joined to the pick before it`); continue; }
    box.list.push({ n, who, at: d.created_time, text, links: [...web], file, share, hidden: share && !file && !web.size, ...(miss.length ? { miss } : {}) }); box.seen.push(m.id);
    console.log(`${who}: pick ${n}: ${text ? 'text' : 'no text'}, ${web.size} links, ${file ? file.split('.')[1] : 'no picture'}${d.is_unsupported ? ', Instagram keeps it closed' : ''}${miss.length ? `, not readable: ${miss.join(' | ')}` : ''}`);
  }
  if (!ids.length) console.log(`${who}: nothing new`);
} catch (e) { console.log(`${who}: messages could not be read: ${e.message}`); }
// Since 26 Dec 2026 the second chooser writes to us the way she writes to a friend, without any special words (Bertuğ told her so): everything she writes here is meant for us, the desk decides what it is. Only what is older than the day she started stays out
const chat = (x) => x.who === 'konuk' && Date.parse(x.at) < START;
// An idea that only works today: words like "bugün", "gündem", "trend", "acil". It does not wait for the next shift: the news and trend desk is woken (at most twice a day, 08:30 to 21:30 in Türkiye)
const hot = box.list.filter((x) => !decided.includes(x.n) && urgent(x.text) && !(x.who === 'konuk' && process.env.CHAT_WAKE === 'true') && !x.woke && Date.now() - Date.parse(x.at) < 6 * 36e5 && !chat(x)), tr = new Date(Date.now() + 3 * 36e5).toISOString().slice(11, 16); box.woke = (box.woke || []).filter((t) => Date.now() - t < 864e5);
if (hot.length && tr > '08:30' && tr < '21:30' && box.woke.length < 2) { await gh('POST', 'releases', JSON.stringify({ tag_name: `news-pick-${Math.floor(Date.now() / 1e3)}`, target_commitish: 'main', name: 'A pick for today', prerelease: true, body: 'One of our two choosers has an idea for today. node tools/suggest.mjs shows it.' })); box.woke.push(Date.now()); for (const x of hot) x.woke = true; console.log('waking the news desk: a pick for today'); }
const talk = box.list.filter(chat); for (const x of talk) if (x.file) await drop(x.file); box.list = box.list.filter((x) => !chat(x)); if (talk.length) box.unread = [...(box.unread || []), ...talk.map((x) => x.at)].slice(-10); if (talk.length) console.log(`${talk.length} ordinary messages thrown away`);
// tidy up: decided or old
const done = JSON.parse(fs.readFileSync('clients/doksanland/suggestions.json', 'utf8')).picks.filter((p) => ['no', 'made', 'note'].includes(p.state)).map((p) => p.n);
for (const x of box.list) if (x.file && (done.includes(x.n) || Date.now() - Date.parse(x.at) > DAYS * 864e5)) { await drop(x.file); x.file = ''; }
// Short answers to the choosers, written by their desk (tools/suggest.mjs say). Only to these two people, only after they wrote to us (Instagram: within 24 hours), never at night,
// never two in a row: the next one goes out only after they wrote again, except when Bertuğ asks for one in the main chat (`now`, 29 Dec 2026). At most 24 in 24 hours (8 until 27 Dec 2026: one long evening of talk silenced the next day). With `pic` a draft from control-room/p goes first. CHOOSER_REPLIES in community.yml names the desks that may answer; PUBLISH_ENABLED=false stops this too. The text never goes into a log.
box.out ||= []; let say = null; try { say = JSON.parse(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs?.say || 'null'); } catch {}
if (say?.id && WHO[say.who] && !box.out.some((x) => x.id === say.id)) box.out.filter((x) => x.who === say.who && !x.sent && !x.skip).forEach((x) => { x.skip = 'replaced by a newer one'; }) || box.out.push({ id: say.id, who: say.who, text: plain(say.text), ...(say.now === true ? { now: true } : {}), pic: /^[a-z0-9-]{2,30}$/.test(say.pic || '') && fs.existsSync(`control-room/p/${say.pic}.jpg`) ? say.pic : undefined, at: new Date().toISOString() });
const may = (process.env.CHOOSER_REPLIES || '').split(',').map((x) => x.trim()), clock = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
for (const o of box.out.filter((x) => !x.sent && !x.skip)) try {
  const last = box.out.filter((x) => x.who === o.who && x.sent).map((x) => Date.parse(x.sent)), hrs = (t) => (Date.now() - t) / 36e5;
  if (!goodReply(o.text)) { o.skip = 'text refused'; }
  else if (!may.includes(o.who) || process.env.PUBLISH_ENABLED !== 'true') { o.skip = 'answers to this chooser are switched off'; }
  else if (hrs(Date.parse(o.at)) > 23) { o.skip = 'waited too long'; }
  else if (o.who !== 'oneri' && (clock < 9 || clock >= 22)) { console.log(`${o.who}: an answer waits for the morning`); continue; }
  else if (o.who !== 'oneri' && last.filter((t) => hrs(t) < 24).length >= 24) { console.log(`${o.who}: an answer waits, 24 were sent today`); continue; }
  else {
    const m = ((await meta(box.threads[o.who], { fields: 'messages.limit(20){id,created_time,from}' })).messages?.data || []).filter((x) => x.from?.username && print(x.from.username) === WHO[o.who])[0];
    if (!o.now && m && last.length && Date.parse(m.created_time) < Math.max(...last)) { console.log(`${o.who}: an answer waits until the chooser writes again`); continue; }
    if (!m || hrs(Date.parse(m.created_time)) > 23.5) o.skip = 'more than 24 hours since the last message: Instagram does not allow it';
    else { const send = async (message) => (await fetch(`${G}/me/messages`, { method: 'POST', headers: { Authorization: `OAuth ${T}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: { id: m.from.id }, messaging_type: 'RESPONSE', message }) })).json();
      let r = o.pic ? await send({ attachment: { type: 'image', payload: { url: `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/main/control-room/p/${o.pic}.jpg` } } }) : {};
      if (!r.error) r = await send({ text: o.text });
      if (r.error) o.skip = `Instagram says no: ${r.error.code}/${r.error.error_subcode || 0} ${String(r.error.message).slice(0, 140)}`; else o.sent = new Date().toISOString(); }
  }
  console.log(`${o.who}: answer ${o.sent ? 'sent' : `not sent, ${o.skip}`}`);
} catch (e) { console.log(`${o.who}: answer not sent, ${e.message}`); }
box.out = box.out.slice(-40);
box.list = box.list.slice(-60); box.seen = box.seen.slice(-200);
if (box.fresh) { delete box.fresh; }
// A chooser wrote: wake the desk within minutes (Bertuğ, 26 Dec 2026: "conversation on instant base"; 27 Dec 2026: his own picks too, after a day without an answer). After 3 quiet minutes, 09:00 to 22:00 in Paris, at most 12 times a day.
// A new pick waits until 15 minutes after the last call; a message that answers ours goes at once. CHAT_WAKE=false in community.yml switches it off
const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)), WAKES = 12; box.rang = (box.rang || []).filter((t) => day(t) === day(Date.now()));
const open = (x) => !decided.includes(x.n) && Date.now() - Date.parse(x.till || x.at) < 13 * 36e5, waiting = box.list.filter((x) => !x.rang && open(x)), quiet = waiting.every((x) => Date.now() - Date.parse(x.till || x.at) >= 18e4);
const talking = waiting.some((x) => box.out.some((o) => o.who === (x.who || 'oneri') && o.sent && Date.parse(x.at) - Date.parse(o.sent) > 0 && Date.parse(x.at) - Date.parse(o.sent) < 30 * 6e4));
const ring = process.env.CHAT_WAKE === 'true' && process.env.PUBLISH_ENABLED === 'true' && waiting.length > 0 && quiet && clock >= 9 && clock < 22 && box.rang.length < WAKES && (talking || Date.now() - Math.max(0, ...box.rang) > 15 * 6e4);
if (ring) { box.rang.push(Date.now()); for (const x of waiting) x.rang = true; }
// "It arrived": free, no AI, so that nobody writes into silence. Bertuğ gets one for every batch of picks. The second chooser only when no answer of ours came within an hour. Never twice for the same pick
if (process.env.CHAT_WAKE === 'true' && process.env.PUBLISH_ENABLED === 'true' && clock >= 9 && clock < 22) for (const who of Object.keys(WHO)) try {
  const old = who === 'oneri' ? 18e4 : 36e5, L = box.list.filter((x) => (x.who || 'oneri') === who && !x.got && open(x)), sent = Math.max(0, ...box.out.filter((o) => o.who === who && o.sent).map((o) => Date.parse(o.sent)));
  const N = L.filter((x) => Date.parse(x.at) > sent); if (!N.length || !box.threads[who] || !may.includes(who) || !N.some((x) => Date.now() - Date.parse(x.till || x.at) >= old) || N.some((x) => Date.now() - Date.parse(x.till || x.at) < 18e4)) continue;
  const blind = N.filter((x) => x.hidden).length, text = (N.length === 1 ? 'Geldi, masada 👀' : `${N.length} paylaşım geldi, hepsi masada 👀`) + (blind ? (N.length === 1 ? ' Yalnız Instagram bunu bize göstermiyor, ekran görüntüsünü atar mısın?' : blind === 1 ? ' Birini Instagram bize göstermiyor, ekran görüntüsünü atar mısın?' : ` ${blind} tanesini Instagram bize göstermiyor, ekran görüntüsü atar mısın?`) : '');
  const m = ((await meta(box.threads[who], { fields: 'messages.limit(20){id,created_time,from}' })).messages?.data || []).filter((x) => x.from?.username && print(x.from.username) === WHO[who])[0]; if (!m || Date.now() - Date.parse(m.created_time) > 23 * 36e5) continue;
  const r = await (await fetch(`${G}/me/messages`, { method: 'POST', headers: { Authorization: `OAuth ${T}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: { id: m.from.id }, messaging_type: 'RESPONSE', message: { text } }) })).json();
  if (!r.error) for (const x of N) x.got = new Date().toISOString(); console.log(`${who}: receipt ${r.error ? `not sent, ${r.error.code}` : 'sent'}`);
} catch (e) { console.log(`${who}: receipt not sent, ${e.message}`); }
if (JSON.stringify(box) !== before) await put('suggestions.json', JSON.stringify(box), 'application/json');
if (ring) {
  for (const r of (await gh('GET', 'releases?per_page=30')).filter((x) => x.tag_name.startsWith('chat-'))) { await gh('DELETE', `releases/${r.id}`); await gh('DELETE', `git/refs/tags/${r.tag_name}`).catch(() => 0); }
  await gh('POST', 'releases', JSON.stringify({ tag_name: `chat-${Math.floor(Date.now() / 1e3)}`, target_commitish: 'main', name: 'A chooser wrote', prerelease: true, body: 'A message of one of our two choosers is waiting (desks konuk and oneri). node tools/suggest.mjs shows it.' })); console.log(`waking the choosers' desks (${box.rang.length} of ${WAKES} today)`);
}
