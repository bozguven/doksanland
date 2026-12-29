// Permission requests by direct message (Bertuğ, 28 Dec 2026), for owners without a mail address. Runs on GitHub (community.yml, every 5 minutes), no AI.
// The first message is written in Chrome: Instagram's API may answer a person, never start a conversation. From then on this file reads the answers and sends ours.
// It opens only conversations with accounts that stand in permissions.json (`to`, a fingerprint: no user name in this public file). Nothing of the content goes into a log or this repository:
//   draft release "inbox" (private)   permission-talks.json: the messages per request, and our answers (tools/permissions.mjs talk | say)
import './budget.mjs';
import fs from 'node:fs'; import { goodReply, plain, print } from './ours.mjs';
const T = process.env.META_PAGE_TOKEN, R = process.env.GITHUB_REPOSITORY, GH = process.env.GH_TOKEN, G = 'https://graph.facebook.com/v25.0', FILE = 'permission-talks.json';
const asks = JSON.parse(fs.readFileSync('clients/doksanland/permissions.json', 'utf8')).asks.filter((a) => a.via === 'dm' && a.to && a.sent && a.status !== 'silent');
if (!asks.length) { console.log('no request by direct message'); process.exit(0); }
const meta = async (u, p = {}) => { const x = new URL(u.startsWith('http') ? u : `${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v); const j = await (await fetch(x, { headers: { Authorization: `OAuth ${T}` } })).json(); if (j.error) throw new Error(`${j.error.code} ${String(j.error.message).slice(0, 160)}`); return j; };
const gh = async (m, u, body) => { const r = await fetch(u.startsWith('http') ? u : `https://api.github.com/repos/${R}/${u}`, { method: m, headers: { Authorization: `Bearer ${GH}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body }); if (!r.ok) throw new Error(`GitHub ${r.status}`); return r.status === 204 ? null : r.json(); };
const rel = (await gh('GET', 'releases?per_page=30')).find((x) => x.draft && x.name === 'inbox'); if (!rel) { console.log('no private inbox yet'); process.exit(0); }
const old = rel.assets.find((a) => a.name === FILE); let box = { talks: {}, out: [] };
if (old) { const r = await fetch(old.url, { headers: { Authorization: `Bearer ${GH}`, Accept: 'application/octet-stream' } }); if (!r.ok) throw new Error('the private file could not be read'); box = await r.json(); }
const before = JSON.stringify(box);
let ask = null; try { ask = JSON.parse(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs?.ask || 'null'); } catch {}
if (ask?.key && asks.some((a) => a.id === ask.id) && !box.out.some((o) => o.key === ask.key)) box.out.push({ key: ask.key, id: ask.id, text: plain(ask.text), at: new Date().toISOString() });
const me = await meta('me', { fields: 'id' });
for (const a of asks) try {
  const t = box.talks[a.id] ||= { thread: '', list: [] };
  for (let u = `${me.id}/conversations`, p = { platform: 'instagram', fields: 'id,participants', limit: '50' }, k = 0; u && !t.thread && k < 6; k++) {
    const j = await meta(u, p); t.thread = (j.data || []).find((c) => (c.participants?.data || []).some((x) => x.username && print(x.username) === a.to))?.id || ''; u = j.paging?.next; p = {}; }
  if (!t.thread) { console.log(`${a.id}: conversation not visible yet`); continue; }
  const L = ((await meta(t.thread, { fields: 'messages.limit(20){id,created_time,from,message}' })).messages?.data || []).reverse(), theirs = (m) => !!m.from?.username && print(m.from.username) === a.to;
  t.list = L.map((m) => ({ at: m.created_time, us: !theirs(m), text: m.message || '(no text: picture, voice or something Instagram does not hand over)' }));
  const last = L.filter(theirs).at(-1); console.log(`${a.id}: ${L.filter(theirs).length} messages from the owner`);
  for (const o of box.out.filter((x) => x.id === a.id && !x.sent && !x.skip)) {
    if (process.env.PUBLISH_ENABLED !== 'true') o.skip = 'switched off (PUBLISH_ENABLED)';
    else if (!goodReply(o.text)) o.skip = 'text refused';
    else if (!last || Date.now() - Date.parse(last.created_time) > 23.5 * 36e5) o.skip = 'more than 24 hours since the last message of the owner: Instagram does not allow it, answer in Chrome';
    else { const r = await (await fetch(`${G}/me/messages`, { method: 'POST', headers: { Authorization: `OAuth ${T}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: { id: last.from.id }, messaging_type: 'RESPONSE', message: { text: o.text } }) })).json();
      if (r.error) o.skip = `Instagram says no: ${r.error.code}`; else o.sent = new Date().toISOString(); }
    console.log(`${a.id}: answer ${o.sent ? 'sent' : `not sent, ${o.skip}`}`);
  }
} catch (e) { console.log(`${a.id}: ${e.message}`); }
box.out = box.out.slice(-40);
if (JSON.stringify(box) !== before) {
  if (old) await gh('DELETE', `releases/assets/${old.id}`);
  await gh('POST', `https://uploads.github.com/repos/${R}/releases/${rel.id}/assets?name=${FILE}`, JSON.stringify(box));
}
