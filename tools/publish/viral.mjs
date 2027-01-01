// Fetches a public photo or video of a professional account with Meta's official Business Discovery API (the same door as peers.mjs), for a Reel under the viral rule (clients/doksanland/viral-video.md).
//   node tools/publish/viral.mjs <key> <handle> <link to the owner's post>     writes clip-<key>.mp4, or share-<key>-1.jpg … for a photo post; viral.yml keeps it in the private draft release "inbox"
//   node tools/publish/viral.mjs <key> <handle or name> <https picture address>[,<address>…]   photos from the owner's own site or the press: share-<key>-1.jpg …
//   node tools/publish/viral.mjs <key> <handle> "find:<words from the caption>"   when a screenshot shows the account and the first words, but there is no link
// Instagram gives no file when the sound is copyrighted or the owner switched downloads off: then we do not take it from anywhere else.
// The account is not a professional one ("Invalid user id")? Then, for ONE video a desk or a chooser picked, yt-dlp fetches the public post without any login (Bertuğ's yes, 28 Dec 2026). Never in bulk, never with cookies or a password.
//   node tools/publish/viral.mjs <key> unknown <link to a Reel>   a chooser sent only the link: the backup tells who posted it. The name goes into clip-<key>.txt (private) and must stand in the caption
import { limited } from './budget.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
// "No, there is no file" is an answer: the run stays green and says NO FILE (log and summary). Red, with a mail to Bertuğ, only when something is broken.
function no(why) { const t = `NO FILE: ${why}`; console.log(`${t}\n::warning::${t}`); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${t}\n`); process.exit(0); }
process.on('uncaughtException', (e) => { if (limited(e)) no(`Meta's hourly limit is reached, try again in an hour (${e.message})`); console.error(e); process.exit(1); });
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0', [key, who, link] = process.argv.slice(2), h = String(who || '').replace(/^@/, ''), code = (u) => String(u || '').match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/)?.[1];
const FIND = String(link || '').match(/^find:(.+)/s)?.[1].trim().toLowerCase() || '', fits = (x) => FIND ? String(x.caption || '').toLowerCase().includes(FIND) : code(x.permalink) === code(link);
const PICS = String(link || '').split(',').filter((u) => /^https:\/\//.test(u) && !/instagram\.com/.test(u));
if (/^[a-z0-9-]{2,40}$/.test(key || '') && PICS.length) {
  let k = 0; for (const u of PICS.slice(0, 10)) { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } }), t = r.headers.get('content-type') || ''; if (r.ok && /^image\/(jpeg|png|webp)/.test(t)) fs.writeFileSync(`share-${key}-${++k}.jpg`, Buffer.from(await r.arrayBuffer())); else console.log(`not a picture: ${u} (${r.status} ${t})`); }
  if (!k) no('none of the addresses is a picture'); console.log(`${k} photos`); process.exit(0); }
const PROBE = key === 'probe';   // probe <handle>[,<handle>…]: of how many videos would Instagram give us the file? Downloads nothing
if (!PROBE && (!/^[a-z0-9-]{2,40}$/.test(key || '') || !/^[\w.]+$/.test(h) || !(code(link) || FIND.length > 7))) throw new Error('usage: <key> <handle> <link to the post>');
const get = async (u, p) => { const x = new URL(`${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v); const j = await (await fetch(x, { headers: { Authorization: `OAuth ${T}` } })).json(); if (j.error) throw new Error(j.error.message); return j; };
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id;
if (PROBE) { for (const x of String(who).split(',').filter((y) => /^[\w.]+$/.test(y))) try {
  const v = ((await get(ig, { fields: `business_discovery.username(${x}){media.limit(50){media_type,media_url}}` })).business_discovery.media?.data || []).filter((y) => y.media_type === 'VIDEO'); console.log(`@${x}: file for ${v.filter((y) => y.media_url).length} of ${v.length} videos`); } catch (e) { console.log(`@${x}: ${e.message}`); }
  process.exit(0); }
function publicVideo() {
  const y = (...x) => execFileSync('yt-dlp', ['--ignore-config', '--no-playlist', '--no-warnings', ...x, `https://www.instagram.com/reel/${code(link)}/`], { encoding: 'utf8', timeout: 180000, maxBuffer: 5e7 });
  let i; try { i = JSON.parse(y('-J')); } catch (e) { const why = String(e.stderr || e.message).trim().split('\n').at(-1).slice(0, 400); if (/No video formats|no video in this post/i.test(why)) no('the backup finds no video in this post: is it a photo post?'); console.log(`the backup got nothing either: ${why}`); process.exit(1); }
  const by = [i.channel, i.uploader_id, i.uploader].filter(Boolean).map((x) => String(x).replace(/^@/, '').toLowerCase());
  if (h !== 'unknown' && !by.includes(h.toLowerCase())) no(`posted by ${by.join(' / ') || 'nobody we can read'}, not by @${h}: not taken`);
  y('-f', 'bv*+ba/b', '--merge-output-format', 'mp4', '--max-filesize', '200M', '-o', `clip-${key}.mp4`);
  if (!fs.existsSync(`clip-${key}.mp4`)) { console.log('the backup saved no file'); process.exit(1); }
  console.log(`clip-${key}.mp4 by the backup (yt-dlp, no login): @${h}, ${i.duration || '?'} s, posted ${i.upload_date || '?'}`); words(i.description, null, i.channel || i.uploader_id || i.uploader); process.exit(0);
}
// What the owner wrote, for the rights gate, which may not open Instagram itself: the text of the post and, for a professional account, the bio. Private (inbox), never in the log
function words(text, bio, by) {
  const h = by || String(who).replace(/^@/, '');
  fs.writeFileSync(`clip-${key}.txt`, `@${h}\n\nTEXT OF THE POST\n${text || '(none came back: empty, or not given to us)'}\n\nBIO\n${bio ?? 'not readable here: not a professional account. Somebody has to look in the app'}\n`);
  if (/(no|don'?t|do not|without)\s+(re-?posts?|re-?upload)|ne pas (republier|reposter)|izinsiz|all rights reserved|tous droits/i.test(`${text || ''} ${bio || ''}`)) console.log('LOOK: the owner may not want reposts, read the text file in the inbox');
  console.log(`clip-${key}.txt: ${bio == null ? 'text of the post, no bio' : 'text of the post and bio'}`);
}
if (h === 'unknown') { if (!code(link)) throw new Error('unknown needs the link to the post'); publicVideo(); }
let after = '', m, n = 0, bio = '';
for (let k = 0; k < (FIND ? 6 : 40) && !m; k++) {   // with a link also an old post: up to 2,000 posts back
  const a = (await get(ig, { fields: `business_discovery.username(${h}){biography,media.limit(50)${after ? `.after(${after})` : ''}{id,caption,timestamp,media_type,media_product_type,permalink,media_url,children{media_type,media_url}}}` }).catch((e) => { if (!/invalid user id/i.test(e.message)) throw e; if (FIND) no(`@${h} is not a professional account, so its posts can't be searched: the backup needs the link`); console.log(`@${h} is not a professional account, trying the backup`); publicVideo(); })).business_discovery;
  bio = a.biography || ''; const l = a.media?.data || []; n += l.length; m = l.find(fits); after = a.media?.paging?.cursors?.after; if (!after || !l.length) break;
}
if (!m) no(`NOT FOUND in the last ${n} posts of @${h}: is it really the owner's own post?`);
console.log(`post: ${m.permalink}`); words(m.caption, bio);
if (m.media_type !== 'VIDEO') {
  const l = (m.children?.data || [m]).filter((x) => x.media_type === 'IMAGE' && x.media_url); let k = 0;
  for (const x of l) { const r = await fetch(x.media_url); if (r.ok) fs.writeFileSync(`share-${key}-${++k}.jpg`, Buffer.from(await r.arrayBuffer())); }
  if (!k) no('the post has no photo we can open'); console.log(`${k} photos, posted ${m.timestamp}`); process.exit(0); }
if (!m.media_url) no('Instagram gives no file: the sound is copyrighted or downloads are off. Use the Repost button or our own version.');
const r = await fetch(m.media_url); if (!r.ok) { console.log(`the file could not be opened: ${r.status}`); process.exit(1); }
fs.writeFileSync(`clip-${key}.mp4`, Buffer.from(await r.arrayBuffer())); console.log(`clip-${key}.mp4: posted ${m.timestamp}, ${Math.round(fs.statSync(`clip-${key}.mp4`).size / 1e5) / 10} MB`);
