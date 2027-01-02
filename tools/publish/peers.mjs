// How do other public business accounts post? Official Business Discovery API, reads only.
// The full table goes to a DRAFT release, which only people with write access can see. Logs get counts only.
//   node tools/publish/peers.mjs handle1 handle2 ...
import './budget.mjs';
import fs from 'node:fs';
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0';
const get = async (u, p) => { const x = new URL(`${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v);
  const r = await fetch(x, { headers: { Authorization: `OAuth ${T}` } }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j; };
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id;
const LENGTH = process.env.LENGTH === 'true';   // LENGTH: how many seconds the Reels of a page run (ffprobe reads only the head of the public file; nothing is saved). Instagram gives no file for Reels with songs of its library or a rights claim: those are counted as `nofile`
const out = {}, SHEET = process.env.SHEET === 'true';   // SHEET: the last 24 pictures of a page on one sheet, for the weekly look at styles (desk tasarim). Only looked at in the private inbox, never used
for (const h of process.argv.slice(2)) {
  try {
    let after = '', media = [], a;
    for (let k = 0; k < (SHEET ? 1 : +(process.env.PAGES || 3)); k++) {
      const q = `business_discovery.username(${h}){username,biography,followers_count,follows_count,media_count,media.limit(50)${after ? `.after(${after})` : ''}{id,timestamp,media_type,media_product_type,like_count,comments_count,view_count,caption,permalink${SHEET ? ',media_url,thumbnail_url' : LENGTH ? ',media_url' : ''}}}`;
      a = (await get(ig, { fields: q })).business_discovery;
      media.push(...(a.media?.data || [])); after = a.media?.paging?.cursors?.after; if (!after) break;
    }
    out[h] = { bio: a.biography, followers: a.followers_count, follows: a.follows_count, posts: a.media_count, media };
    console.log(`${h}: ${media.length} posts read`);
  } catch (e) { console.log(`${h}: ${e.message}`); }
}
if (LENGTH) {
  const { execFile } = await import('node:child_process'), res = {};
  const secs = (u) => new Promise((ok) => execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', u], { timeout: 20000 }, (e, o) => ok(e ? null : Math.round(+o * 10) / 10)));
  for (const [h, a] of Object.entries(out)) {
    const v = a.media.filter((m) => m.media_type === 'VIDEO'), r = { followers: a.followers, videos: v.length, nofile: 0, reels: [] };
    for (let i = 0; i < v.length; i += 12) await Promise.all(v.slice(i, i + 12).map(async (m) => { const s = m.media_url && await secs(m.media_url); if (s) r.reels.push([s, m.view_count ?? null, m.like_count ?? null, m.comments_count ?? null, m.timestamp, m.permalink]); else r.nofile++; }));
    res[h] = r; console.log(`${h}: ${r.reels.length} lengths, ${r.nofile} without a file`);
  }
  fs.writeFileSync('peers-length.json', JSON.stringify(res));
} else if (SHEET) {
  // the bio (some say "no repost") and the link of every picture on the sheet, in the same order: private inbox, look-links.json
  const links = {};
  fs.mkdirSync('sheet', { recursive: true });
  for (const [h, a] of Object.entries(out)) { let n = 0; links[h] = { bio: a.bio, posts: [] }; fs.mkdirSync(`sheet/${h}`, { recursive: true });
    for (const m of a.media.slice(0, 24)) { const u = m.thumbnail_url || (m.media_type !== 'VIDEO' && m.media_url); if (!u) continue; const r = await fetch(u).catch(() => null); if (r?.ok) { links[h].posts.push([m.permalink, m.media_type, (m.caption || '').slice(0, 300)]); fs.writeFileSync(`sheet/${h}/${String(n++).padStart(2, '0')}.jpg`, Buffer.from(await r.arrayBuffer())); } }
    console.log(`${h}: ${n} pictures for the sheet`); }
  fs.writeFileSync('look-links.json', JSON.stringify(links));
} else fs.writeFileSync('peers.json', JSON.stringify(out));
