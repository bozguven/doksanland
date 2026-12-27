// How do other public business accounts post? Official Business Discovery API, reads only.
// The full table goes to a DRAFT release, which only people with write access can see. Logs get counts only.
//   node tools/publish/peers.mjs handle1 handle2 ...
import fs from 'node:fs';
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0';
const get = async (u, p) => { const x = new URL(`${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v);
  const r = await fetch(x, { headers: { Authorization: `OAuth ${T}` } }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j; };
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id;
const out = {}, SHEET = process.env.SHEET === 'true';   // SHEET: the last 24 pictures of a page on one sheet, for the weekly look at styles (desk tasarim). Only looked at in the private inbox, never used
for (const h of process.argv.slice(2)) {
  try {
    let after = '', media = [], a;
    for (let k = 0; k < (SHEET ? 1 : 3); k++) {
      const q = `business_discovery.username(${h}){username,followers_count,follows_count,media_count,media.limit(50)${after ? `.after(${after})` : ''}{id,timestamp,media_type,media_product_type,like_count,comments_count,view_count,caption,permalink${SHEET ? ',media_url,thumbnail_url' : ''}}}`;
      a = (await get(ig, { fields: q })).business_discovery;
      media.push(...(a.media?.data || [])); after = a.media?.paging?.cursors?.after; if (!after) break;
    }
    out[h] = { followers: a.followers_count, follows: a.follows_count, posts: a.media_count, media };
    console.log(`${h}: ${media.length} posts read`);
  } catch (e) { console.log(`${h}: ${e.message}`); }
}
if (SHEET) {
  fs.mkdirSync('sheet', { recursive: true });
  for (const [h, a] of Object.entries(out)) { let n = 0; fs.mkdirSync(`sheet/${h}`, { recursive: true });
    for (const m of a.media.slice(0, 24)) { const u = m.thumbnail_url || (m.media_type !== 'VIDEO' && m.media_url); if (!u) continue; const r = await fetch(u).catch(() => null); if (r?.ok) fs.writeFileSync(`sheet/${h}/${String(n++).padStart(2, '0')}.jpg`, Buffer.from(await r.arrayBuffer())); }
    console.log(`${h}: ${n} pictures for the sheet`); }
} else fs.writeFileSync('peers.json', JSON.stringify(out));
