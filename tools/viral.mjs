// Viral videos of other people: posted first, deleted when the owner objects (Bertuğ's choice of 27 Dec 2026). Rules: clients/doksanland/viral-video.md
// A clip in clips.json with source "viral" needs: owner (@handle of who filmed it), page (the owner's own post), file (clip-<key>.mp4 in the private inbox), why (why it is everywhere), checked, license "none (viral rule)".
// One list of checks, used by autopilot (tools/campaign.mjs) and by the publisher (tools/publish/meta.mjs).
export const isViral = (m) => m?.source === 'viral';
// The pictures of an item. A Reel is named "video:reel-n57", and its line and clip stand in visuals.json under n57-1-text, n57-2-text …
export const looksOf = (i, V) => (i.visuals || []).flatMap((q) => { const r = String(q).match(/^video:reel-(.+)$/)?.[1]; return r ? Object.values(V).filter((v) => String(v.id).startsWith(`${r}-`)) : [V[String(q).replace(/^video:/, '')] || V[q]]; }).filter(Boolean);
export const clipsOf = (i, V, C) => [...new Set(looksOf(i, V).map((v) => v.clip))].filter((k) => k && isViral(C[k]));
const low = (s) => String(s || '').replace(/^@/, '').toLowerCase();
export function viralProblems(i, { V, C, blocked = [], items = [], go = '', now = Date.now() }) {
  const b = [], mine = clipsOf(i, V, C); if (!mine.length) return b;
  const viral = (x) => clipsOf(x, V, C).length > 0;
  for (const k of mine) { const m = C[k];
    if (m.removed) b.push(`${k}: the owner does not want it`);
    if (!/^@[\w.]+$/.test(m.owner || '')) b.push(`${k}: who filmed it? owner must be an @handle`);
    if (!/^https:\/\//.test(m.page || '')) b.push(`${k}: the link to the owner's own post is missing`);
    if (!m.why || !m.checked) b.push(`${k}: why is it everywhere, and when was it checked?`);
    if (m.owner && !low(i.caption_tr).split(/[^\w.]+/).map((w) => w.replace(/\.+$/, '')).includes(low(m.owner))) b.push(`${k}: ${m.owner} is not named in the caption`);
    if (blocked.some((x) => low(x.handle || x) === low(m.owner)) || Object.values(C).some((x) => x.removed && low(x.owner) === low(m.owner))) b.push(`${k}: ${m.owner} said no before`); }
  if (i.format !== 'reel') b.push('a viral video goes out as a Reel only');
  // Two owners said no within 30 days: this way stops by itself until Bertuğ has looked at it (viral_go in clips.json = the day he said go on)
  const no = items.filter((x) => x.takedown && viral(x) && Date.parse(x.takedown.at) > Math.max(Date.parse(go) || 0, now - 30 * 864e5));
  if (no.length >= 2) b.push(`viral videos are paused: ${no.map((x) => x.id).join(' and ')} had to be deleted within 30 days, ask Bertuğ`);
  // Instagram stops recommending pages whose last 30 days are mostly other people's work: at most 1 post in 4 of the 14 days before it
  const t = Date.parse(i.date), near = items.filter((x) => x !== i && x.id !== i.id && x.format !== 'story' && ['approved', 'published', 'publishing'].includes(x.status) && Date.parse(x.date) <= t && Date.parse(x.date) > t - 14 * 864e5);
  if ((near.filter(viral).length + 1) * 4 > near.length + 1) b.push('more than one post in four of these two weeks would be somebody else\'s video');
  return b;
}
