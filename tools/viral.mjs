// Photos of other people (source "shared" in photos.json, Bertuğ 28 Dec 2026) and viral videos (source "viral" in clips.json): posted first, deleted when the owner objects (Bertuğ's choice of 27 Dec 2026). Rules: clients/doksanland/viral-video.md
// A clip in clips.json with source "viral" needs: owner (@handle of who filmed it), page (the owner's own post), file (clip-<key>.mp4 in the private inbox), why (why it is everywhere), checked, license "none (viral rule)".
// A photo needs: owner (@handle or the name of the photographer, page or office), page (the owner's own post or site), url or file (share-<key>.jpg in the private inbox), shows, checked, license "none (share rule)".
// One list of checks, used by autopilot (tools/campaign.mjs) and by the publisher (tools/publish/meta.mjs).
export const isViral = (m) => m?.source === 'viral';
export const isShared = (m) => m?.source === 'shared';
// Agencies sell every single use and send bills for it: their pictures are never taken
const AGENCY = /getty|reuters|shutterstock|alamy|depo ?photos|anadolu ajans|associated press|agence france|demirören haber|ihlas haber|\b(AA|AFP|AP|DHA|İHA|IHA|EPA)\b/i;
// The pictures of an item. A Reel is named "video:reel-n57", and its line and clip stand in visuals.json under n57-1-text, n57-2-text …
export const looksOf = (i, V) => (i.visuals || []).flatMap((q) => { const r = String(q).match(/^video:reel-(.+)$/)?.[1]; return r ? Object.values(V).filter((v) => String(v.id).startsWith(`${r}-`)) : [V[String(q).replace(/^video:/, '')] || V[q]]; }).filter(Boolean);
export const clipsOf = (i, V, C) => [...new Set(looksOf(i, V).map((v) => v.clip))].filter((k) => k && isViral(C[k]));
export const sharedOf = (i, V, P) => [...new Set(looksOf(i, V).flatMap((v) => [v.photo, v.photo2, ...(v.cells || []).map((c) => c.photo)]))].filter((k) => k && isShared(P?.[k]));
// Whose work a post shows, for the numbers (learn.mjs, mix.mjs): ours | photo | video | screen (TV, series, film, match: `kind: "screen"` on the entry)
export const originOf = (i, { V, C, P }) => { const c = clipsOf(i, V, C), p = sharedOf(i, V, P); return [...c.map((k) => C[k]), ...p.map((k) => P[k])].some((m) => m.kind === 'screen') ? 'screen' : c.length ? 'video' : p.length ? 'photo' : 'ours'; };
const low = (s) => String(s || '').replace(/^@/, '').toLowerCase();
export function viralProblems(i, { V, C, P = {}, blocked = [], items = [], go = '', now = Date.now() }) {
  const b = [], mine = clipsOf(i, V, C), pics = sharedOf(i, V, P); if (!mine.length && !pics.length) return b;
  const viral = (x) => clipsOf(x, V, C).length > 0 || sharedOf(x, V, P).length > 0;
  for (const k of pics) { const m = P[k], who = String(m.owner || '').trim();
    if (m.removed) b.push(`${k}: the owner does not want it`);
    if (who.length < 2) b.push(`${k}: whose photo is it? owner is missing`);
    if (AGENCY.test(`${m.owner} ${m.by || ''}`)) b.push(`${k}: a news or stock agency (${who}), never without a contract`);
    if (!/^https:\/\//.test(m.page || '')) b.push(`${k}: the link to the owner's own post or page is missing`);
    if (!m.shows || !m.checked) b.push(`${k}: what does it show, and when was it checked?`);
    const said = i.format === 'story' ? looksOf(i, V).map((v) => v.by || '').join(' ') : i.caption_tr || '';
    if (who && !low(said).includes(low(who))) b.push(`${k}: ${who} is not named ${i.format === 'story' ? 'on the story' : 'in the caption'}`);
    if (blocked.some((x) => low(x.handle || x) === low(who)) || [...Object.values(P), ...Object.values(C)].some((x) => x.removed && low(x.owner) === low(who))) b.push(`${k}: ${who} said no before`); }
  for (const k of mine) { const m = C[k];
    if (m.removed) b.push(`${k}: the owner does not want it`);
    if (!/^@[\w.]+$/.test(m.owner || '')) b.push(`${k}: who filmed it? owner must be an @handle`);
    if (!/^https:\/\//.test(m.page || '')) b.push(`${k}: the link to the owner's own post is missing`);
    // Real sound first (Bertuğ, 29 Dec 2026): a clip people watch for its sound never goes out with library music over it
    if (!['real', 'added', 'none'].includes(m.sound)) b.push(`${k}: listen first, then "sound" in clips.json: real (somebody sings, plays, speaks, a crowd, an animal), added (a song laid over it) or none`);
    if (m.sound === 'real' && (!i.own_sound || i.audio?.id)) b.push(`${k}: the real sound matters here (${m.sound_what || 'real'}): own_sound true, no audio, clip_audio or sound in the recipe`);
    if (!m.why || !m.checked) b.push(`${k}: why is it everywhere, and when was it checked?`);
    if (m.owner && !low(i.caption_tr).split(/[^\w.]+/).map((w) => w.replace(/\.+$/, '')).includes(low(m.owner))) b.push(`${k}: ${m.owner} is not named in the caption`);
    if (blocked.some((x) => low(x.handle || x) === low(m.owner)) || Object.values(C).some((x) => x.removed && low(x.owner) === low(m.owner))) b.push(`${k}: ${m.owner} said no before`); }
  if (mine.length && i.format !== 'reel') b.push('a viral video goes out as a Reel only');
  // Two owners said no within 30 days: this way stops by itself until Bertuğ has looked at it (viral_go in clips.json = the day he said go on)
  const no = items.filter((x) => x.takedown && viral(x) && Date.parse(x.takedown.at) > Math.max(Date.parse(go) || 0, now - 30 * 864e5));
  if (no.length >= 2) b.push(`other people's work is paused: ${no.map((x) => x.id).join(' and ')} had to be deleted within 30 days, ask Bertuğ`);
  // Instagram stops recommending pages whose last 30 days are mostly other people's work: so at least 1 post in 3 of the 14 days before it stays ours (Bertuğ loosened it on 28 Dec 2026)
  const t = Date.parse(i.date), near = items.filter((x) => x !== i && x.id !== i.id && x.format !== 'story' && ['approved', 'published', 'publishing'].includes(x.status) && Date.parse(x.date) <= t && Date.parse(x.date) > t - 14 * 864e5);
  if (i.format !== 'story' && (near.filter(viral).length + 1) * 3 > (near.length + 1) * 2) b.push('more than two posts in three of these two weeks would be somebody else\'s work, Instagram stops recommending such pages');
  return b;
}
