// How do other public business accounts post? Official Business Discovery API, reads only.
// The full table goes to a DRAFT release, which only people with write access can see. Logs get counts only.
//   node tools/publish/peers.mjs handle1 handle2 ...
import fs from 'node:fs';
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0';
const get = async (u, p) => { const x = new URL(`${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v);
  const r = await fetch(x, { headers: { Authorization: `OAuth ${T}` } }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j; };
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id;
const out = {};
for (const h of process.argv.slice(2)) {
  try {
    let after = '', media = [], a;
    for (let k = 0; k < 3; k++) {
      const q = `business_discovery.username(${h}){username,followers_count,follows_count,media_count,media.limit(50)${after ? `.after(${after})` : ''}{id,timestamp,media_type,media_product_type,like_count,comments_count,view_count,caption,permalink}}`;
      a = (await get(ig, { fields: q })).business_discovery;
      media.push(...(a.media?.data || [])); after = a.media?.paging?.cursors?.after; if (!after) break;
    }
    out[h] = { followers: a.followers_count, follows: a.follows_count, posts: a.media_count, media };
    console.log(`${h}: ${media.length} posts read`);
  } catch (e) { console.log(`${h}: ${e.message}`); }
}
fs.writeFileSync('peers.json', JSON.stringify(out));
