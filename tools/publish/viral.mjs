// Fetches a public photo or video of a professional account with Meta's official Business Discovery API (the same door as peers.mjs), for a Reel under the viral rule (clients/doksanland/viral-video.md).
//   node tools/publish/viral.mjs <key> <handle> <link to the owner's post>     writes clip-<key>.mp4, or share-<key>-1.jpg … for a photo post; viral.yml keeps it in the private draft release "inbox"
//   node tools/publish/viral.mjs <key> <handle or name> <https picture address>[,<address>…]   photos from the owner's own site or the press: share-<key>-1.jpg …
// Instagram gives no file when the sound is copyrighted or the owner switched downloads off: then we do not take it from anywhere else.
import fs from 'node:fs';
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0', [key, who, link] = process.argv.slice(2), h = String(who || '').replace(/^@/, ''), code = (u) => String(u || '').match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/)?.[1];
const PICS = String(link || '').split(',').filter((u) => /^https:\/\//.test(u) && !/instagram\.com/.test(u));
if (/^[a-z0-9-]{2,40}$/.test(key || '') && PICS.length) {
  let k = 0; for (const u of PICS.slice(0, 10)) { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } }), t = r.headers.get('content-type') || ''; if (r.ok && /^image\/(jpeg|png|webp)/.test(t)) fs.writeFileSync(`share-${key}-${++k}.jpg`, Buffer.from(await r.arrayBuffer())); else console.log(`not a picture: ${u} (${r.status} ${t})`); }
  console.log(`${k} photos`); process.exit(k ? 0 : 1); }
const PROBE = key === 'probe';   // probe <handle>[,<handle>…]: of how many videos would Instagram give us the file? Downloads nothing
if (!PROBE && (!/^[a-z0-9-]{2,40}$/.test(key || '') || !/^[\w.]+$/.test(h) || !code(link))) throw new Error('usage: <key> <handle> <link to the post>');
const get = async (u, p) => { const x = new URL(`${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v); const j = await (await fetch(x, { headers: { Authorization: `OAuth ${T}` } })).json(); if (j.error) throw new Error(j.error.message); return j; };
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id;
if (PROBE) { for (const x of String(who).split(',').filter((y) => /^[\w.]+$/.test(y))) try {
  const v = ((await get(ig, { fields: `business_discovery.username(${x}){media.limit(50){media_type,media_url}}` })).business_discovery.media?.data || []).filter((y) => y.media_type === 'VIDEO'); console.log(`@${x}: file for ${v.filter((y) => y.media_url).length} of ${v.length} videos`); } catch (e) { console.log(`@${x}: ${e.message}`); }
  process.exit(0); }
let after = '', m, n = 0;
for (let k = 0; k < 6 && !m; k++) {
  const a = (await get(ig, { fields: `business_discovery.username(${h}){media.limit(50)${after ? `.after(${after})` : ''}{id,timestamp,media_type,media_product_type,permalink,media_url,children{media_type,media_url}}}` })).business_discovery;
  const l = a.media?.data || []; n += l.length; m = l.find((x) => code(x.permalink) === code(link)); after = a.media?.paging?.cursors?.after; if (!after || !l.length) break;
}
if (!m) { console.log(`NOT FOUND in the last ${n} posts of @${h}: is it really the owner's own post?`); process.exit(1); }
if (m.media_type !== 'VIDEO') {
  const l = (m.children?.data || [m]).filter((x) => x.media_type === 'IMAGE' && x.media_url); let k = 0;
  for (const x of l) { const r = await fetch(x.media_url); if (r.ok) fs.writeFileSync(`share-${key}-${++k}.jpg`, Buffer.from(await r.arrayBuffer())); }
  console.log(`${k} photos, posted ${m.timestamp}`); process.exit(k ? 0 : 1); }
if (!m.media_url) { console.log('Instagram gives no file: the sound is copyrighted or downloads are off. Use the Repost button or our own version.'); process.exit(1); }
const r = await fetch(m.media_url); if (!r.ok) { console.log(`the file could not be opened: ${r.status}`); process.exit(1); }
fs.writeFileSync(`clip-${key}.mp4`, Buffer.from(await r.arrayBuffer())); console.log(`clip-${key}.mp4: posted ${m.timestamp}, ${Math.round(fs.statSync(`clip-${key}.mp4`).size / 1e5) / 10} MB`);
