// Comments: reads them and sends the replies that were written for them. No AI here, no comment text in the logs.
// Everything lives in the DRAFT release "inbox": drafts are visible only to people with write access to this repository.
//   asset comments.json   what people wrote (last 14 days)     body   {"replies":[...]}: what we answered
// With COMMENTS_WAKE=true (community.yml) a new comment by day wakes Claude (task "Doksanland gündem alarmı") through a release, at most 6 times a day, an hour apart (economy.md). No text in it.
// New replies come in as the workflow input "replies": [{"comment_id":"...","message":"..."}]
import './budget.mjs';
import fs from 'node:fs';
import { plain } from './ours.mjs';
const T = process.env.META_PAGE_TOKEN, R = process.env.GITHUB_REPOSITORY, GH = process.env.GH_TOKEN, G = 'https://graph.facebook.com/v25.0';
const LIVE = process.env.PUBLISH_ENABLED === 'true', MAX = 6;
const meta = async (method, u, p = {}) => { const x = new URL(`${G}/${u}`); if (method === 'GET') for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v);
  const r = await fetch(x, { method, headers: { Authorization: `OAuth ${T}`, 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(p) });
  const j = await r.json(); if (j.error) throw new Error(j.error.message); return j; };
const gh = async (method, u, body, type = 'application/json') => { const r = await fetch(u.startsWith('http') ? u : `https://api.github.com/repos/${R}/${u}`, { method, headers: { Authorization: `Bearer ${GH}`, Accept: 'application/vnd.github+json', 'Content-Type': type }, body });
  if (!r.ok) throw new Error(`GitHub ${r.status}`); return r.status === 204 ? null : r.json(); };
const box = async () => { const l = (await gh('GET', 'releases?per_page=30')).find((x) => x.draft && x.name === 'inbox');
  return l || gh('POST', 'releases', JSON.stringify({ tag_name: 'inbox', name: 'inbox', draft: true, body: '{"replies":[]}' })); };
const rel = await box(), ig = (await meta('GET', 'me', { fields: 'instagram_business_account{id,username}' })).instagram_business_account;
// 1. read
const media = (await meta('GET', `${ig.id}/media`, { limit: '30', fields: 'id,permalink,timestamp,comments_count,caption' })).data.filter((m) => m.comments_count && Date.now() - new Date(m.timestamp) < 14 * 864e5);
const posts = [];
for (const m of media) posts.push({ ...m, comments: (await meta('GET', `${m.id}/comments`, { limit: '50', fields: 'id,text,username,timestamp,like_count,hidden,replies{id,text,username,timestamp}' })).data });
const all = posts.flatMap((p) => p.comments), ours = (x) => x.username === ig.username;
// open = a comment nobody of us answered, or somebody who wrote back to us in a thread after our last answer (until 25 Dec 2026 those were never seen)
const open = all.flatMap((x) => { const R = [...(x.replies?.data || [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp)), last = R.map(ours).lastIndexOf(true);
  if (x.hidden) return [];
  if (last < 0) return ours(x) ? R.map((r) => ({ ...r, to: r.username })) : [x];
  return R.slice(last + 1).filter((r) => !ours(r)).map((r) => ({ ...r, to: r.username })); });
console.log(`${all.length} comments on ${posts.length} posts, ${open.length} without an answer from us`);
// 2. send what is waiting
let q; try { q = JSON.parse(rel.body || '{}'); } catch { q = {}; } q.replies ||= [];
let add = []; try { add = JSON.parse(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs?.replies || '[]'); } catch { console.log('the input "replies" is not valid JSON: ignored'); }
for (const r of Array.isArray(add) ? add.slice(0, 20) : []) if (r.comment_id && !q.replies.some((x) => x.comment_id === r.comment_id)) q.replies.push({ comment_id: String(r.comment_id), message: String(r.message || '') });
let n = 0;
for (const r of q.replies.filter((x) => !x.sent && !x.skip)) {
  const t = plain(r.message).trim();
  if (!open.some((x) => x.id === r.comment_id)) r.skip = 'already answered, hidden or gone';
  else if (!t || t.length > 160 || /https?:|www\.|DOĞRULANACAK/i.test(t)) r.skip = 'text refused';
  else if (LIVE && n < MAX) {
    if (n) await new Promise((f) => setTimeout(f, 20e3 + Math.random() * 40e3));
    const who = open.find((x) => x.id === r.comment_id).to, text = who && !t.startsWith('@') ? `@${who} ${t}` : t; // inside a thread Instagram only knows who is meant by the name
    try { r.sent = (await meta('POST', `${r.comment_id}/replies`, { message: text })).id; n++; } catch (e) { r.skip = e.message; }
  }
}
q.replies = q.replies.slice(-300);
// 3. wake Claude for comments nobody has looked at yet
const now = Date.now(), min = new Date(now + 3 * 36e5).toISOString().slice(11, 16), told = new Set(q.told || []), news = open.filter((x) => !told.has(x.id) && !q.replies.some((r) => r.comment_id === x.id));
q.woke = (q.woke || []).filter((t) => now - t < 864e5);
if (process.env.COMMENTS_WAKE === 'true' && news.length && min > '08:30' && min < '23:45' && q.woke.length < 6 && now - (q.woke.at(-1) || 0) > 36e5) {
  for (const r of (await gh('GET', 'releases?per_page=30')).filter((x) => x.tag_name.startsWith('comments-'))) { await gh('DELETE', `releases/${r.id}`); await gh('DELETE', `git/refs/tags/${r.tag_name}`).catch(() => 0); }
  await gh('POST', 'releases', JSON.stringify({ tag_name: `comments-${Math.floor(now / 1e3)}`, target_commitish: 'main', name: 'Comments', prerelease: true, body: 'New comments are waiting in the inbox.' }));
  q.woke.push(now); for (const x of open) told.add(x.id); console.log(`waking Claude for ${news.length} new comments`);
}
q.told = [...told].slice(-500);
await gh('PATCH', `releases/${rel.id}`, JSON.stringify({ body: JSON.stringify(q) }));
const old = rel.assets?.find((a) => a.name === 'comments.json'); if (old) await gh('DELETE', `releases/assets/${old.id}`);
await gh('POST', `https://uploads.github.com/repos/${R}/releases/${rel.id}/assets?name=comments.json`, JSON.stringify({ at: new Date().toISOString(), waiting: open.map((x) => ({ id: x.id, text: x.text, thread: !!x.to })), posts }));
console.log(`${n} replies sent, ${q.replies.filter((x) => !x.sent && !x.skip).length} waiting`);
