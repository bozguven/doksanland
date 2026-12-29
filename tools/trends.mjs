// Trend reader. Runs on GitHub every half hour (trends.yml), free, no AI, reads only, never posts.
//   1. Reels and posts that run far above normal on the pages of trend-pages.json (Meta's official Business Discovery API)
//   2. words several of those pages use in the same days
//   3. the songs and sounds Instagram itself lists as trending (official Audio API)
// The result has other people's captions: it goes to the DRAFT release "inbox" as trends.json (people with write access only). The log shows counts.
// X and Google topics are in radar.json (tools/radar.mjs).
import { limited } from './publish/budget.mjs';
import fs from 'node:fs';
process.on('uncaughtException', (e) => { if (!limited(e)) { console.error(e); process.exit(1); } console.log(`::notice::Meta's hourly limit, the next run tries again (${e.message})`); process.exit(0); });
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0', now = Date.now(), DAY = 864e5;
const get = async (u, p) => { const x = new URL(`${G}/${u}`); for (const [k, v] of Object.entries(p)) x.searchParams.set(k, v);
  const j = await (await fetch(x, { headers: { Authorization: `OAuth ${T}` }, signal: AbortSignal.timeout(30000) })).json(); if (j.error) throw new Error(j.error.message); return j; };
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1] || 0;
const words = (s) => s.toLocaleLowerCase('tr').replace(/https?:\S+|[@#]\S+/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const STOP = new Set('ve bir bu da de için çok ne o ben sen biz siz ama gibi daha var yok mi mı mu mü ki ile en her şey link bio profil takip et beğen kaydet paylaş'.split(' '));
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id;
const rising = [], said = new Map(), pages = {};
for (const h of JSON.parse(fs.readFileSync('clients/doksanland/trend-pages.json', 'utf8')).pages) {
  try {
    const b = (await get(ig, { fields: `business_discovery.username(${h}){followers_count,media.limit(40){timestamp,media_product_type,like_count,view_count,caption,permalink}}` })).business_discovery, M = b.media?.data || [];
    const old = M.filter((m) => now - Date.parse(m.timestamp) > 2 * DAY), nl = mid(old.map((m) => m.like_count || 0)), nv = mid(old.map((m) => m.view_count || 0).filter(Boolean));
    pages[h] = { followers: b.followers_count, read: M.length };
    for (const m of M) {
      const age = (now - Date.parse(m.timestamp)) / DAY; if (age > 10) continue;
      const x = Math.max(nl ? (m.like_count || 0) / nl : 0, nv ? (m.view_count || 0) / nv : 0);
      if (x >= 2) rising.push({ page: h, times_normal: +x.toFixed(1), days: +age.toFixed(1), kind: m.media_product_type, likes: m.like_count, views: m.view_count, caption: (m.caption || '').slice(0, 220), link: m.permalink });
      const w = words(m.caption || ''), seen = new Set();
      for (const n of [2, 3, 4]) for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n); if (g.filter((k) => !STOP.has(k) && k.length > 2).length >= 2) seen.add(g.join(' ')); }
      for (const g of seen) { if (!said.has(g)) said.set(g, new Set()); said.get(g).add(h); }
    }
  } catch (e) { pages[h] = { error: e.message.slice(0, 120) }; }
}
const phrases = [...said].filter(([, p]) => p.size >= 2).map(([text, p]) => ({ text, pages: [...p] })).sort((a, b) => b.pages.length - a.pages.length || b.text.length - a.text.length).slice(0, 30);
const sounds = {};
for (const type of ['music', 'original_sound']) try {
  const r = await get('ig_audio', { audio_type: type, user_id: ig });
  sounds[type] = (r.audio || r.data || []).slice(0, 25).map((a) => ({ id: a.audio_id, title: a.title, by: a.display_artist || a.ig_username, link: `https://www.instagram.com/reels/audio/${a.audio_id}/` }));
} catch (e) { sounds[type] = { error: e.message.slice(0, 120) }; }
const bad = Object.entries(pages).filter(([, p]) => p.error), none = bad.length === Object.keys(pages).length;
if (none && bad.some(([, p]) => limited(p.error))) throw new Error(`budget: no page could be read, ${bad[0][1].error}`);
fs.writeFileSync('trends.json', JSON.stringify({ at: new Date(now).toISOString(), pages, rising: rising.sort((a, b) => b.times_normal - a.times_normal).slice(0, 40), phrases, sounds }, null, 1));
console.log(`${Object.keys(pages).length - bad.length} pages read, ${bad.length} not: ${bad.map(([h, p]) => `${h} (${p.error})`).join(', ') || '-'}`);
console.log(`${rising.length} posts far above normal, ${phrases.length} shared phrases, sounds: ${Object.entries(sounds).map(([k, v]) => `${k} ${v.length ?? v.error}`).join(', ')}`);
if (none) process.exit(1);
