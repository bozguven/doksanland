// Searches public posts by hashtag with Meta's official Hashtag Search API (no scraping, no login). Reads only.
//   node tools/publish/hashtag.mjs "<tag tag …>" [shortcode to look for]     writes hashtag.json; hashtag.yml keeps it in the private draft release "inbox". The log gets counts only.
// Meta's limits: 30 different tags in 7 days, no account names in the answer. Needs the feature Instagram Public Content Access.
import './budget.mjs';
import fs from 'node:fs';
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0', [tags, code] = process.argv.slice(2);
const get = async (u, p) => { const x = new URL(`${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v);
  const j = await (await fetch(x, { headers: { Authorization: `OAuth ${T}` } })).json(); if (j.error) throw new Error(j.error.message); return j; };
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id, out = {};
for (const q of String(tags || '').split(/\s+/).filter(Boolean).slice(0, 6)) try {
  const id = (await get('ig_hashtag_search', { user_id: ig, q })).data[0].id; out[q] = {};
  for (const kind of ['top_media', 'recent_media']) {
    const l = []; let after = '';
    for (let k = 0; k < 4; k++) { const r = await get(`${id}/${kind}`, { user_id: ig, limit: 50, fields: 'id,caption,media_type,permalink,timestamp,like_count,comments_count', ...(after ? { after } : {}) }); l.push(...(r.data || [])); after = r.paging?.cursors?.after; if (!after || !r.data?.length) break; }
    out[q][kind] = l; console.log(`#${q} ${kind}: ${l.length} posts${code && l.some((m) => m.permalink?.includes(code)) ? ', THE LINK IS AMONG THEM' : ''}`);
  }
} catch (e) { console.log(`#${q}: ${e.message}`); }
fs.writeFileSync('hashtag.json', JSON.stringify(out));
