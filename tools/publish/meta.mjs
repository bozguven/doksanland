#!/usr/bin/env node
// Doksanland → Meta publisher (adapted from ZinAI). Publishes APPROVED campaign items to Instagram and the Facebook Page
// through Meta's official Graph API, at their date/time (Europe/Istanbul). Runs from GitHub Actions
// (.github/workflows/publish.yml), so it works with every computer off.
//
//   node tools/publish/meta.mjs plan            what is queued, when, and what blocks it
//   node tools/publish/meta.mjs media           video/image files the queued items need (one per line)
//   node tools/publish/meta.mjs check           checks the token: Page name, Instagram account
//   node tools/publish/meta.mjs run             publishes what is due (dry run unless PUBLISH_ENABLED=true)
//   node tools/publish/meta.mjs run --now <id>  publishes one approved item now (still needs PUBLISH_ENABLED=true)
//
// Env (set in GitHub → Settings → Secrets and variables → Actions; never in this repo):
//   META_PAGE_TOKEN   secret: long-lived Page access token for the Doksanland Page
//   META_PAGE_ID      variable (optional: found from the token if missing)
//   META_IG_USER_ID   variable (optional: found from the Page if missing)
//   PUBLISH_ENABLED   variable: "true" to really publish; anything else = dry run
//   META_FACEBOOK     variable: "true" to also post to the Facebook Page (needs pages_manage_posts)
//
// What it will never publish: an item that is not status "approved", one with [DOĞRULANACAK] or [À CONFIRMER]
// in its text, one with anything left in "blocked_by", a "manual" sticker story, or anything
// more than 12 h late. It writes what it did back into campaign.json ("published", ids, errors).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { plain } from './ours.mjs';
import { looksOf, isViral, isShared, viralProblems } from '../viral.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CLIENT = process.env.ZINAI_CLIENT || 'doksanland';
const FILE = path.join(ROOT, 'clients', CLIENT, 'campaign.json');
const OUT = path.join(ROOT, 'out', CLIENT);
const V = 'v25.0';
const G = `https://graph.facebook.com/${V}`;
const LATE_MS = 12 * 3600e3;
const MAX_TRIES = 3;
const AHEAD_MS = 4.7 * 60e3; // runs come every 5 minutes: take what is due before the next one and wait for its minute
const RAW = process.env.MEDIA_RAW_BASE || 'https://raw.githubusercontent.com/bozguven/doksanland/publish-media';

const TZ = process.env.LOCAL_TZ || 'Europe/Istanbul';
const TOKEN = process.env.META_PAGE_TOKEN || '';
const LIVE = process.env.PUBLISH_ENABLED === 'true';
// Facebook Page posting needs pages_manage_posts, which our Meta app doesn't offer: off unless META_FACEBOOK=true
const FB = process.env.META_FACEBOOK === 'true';
const load = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const save = (c) => fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- time (local, Europe/Istanbul by default) ----------
function parisToDate(date, time) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time || '12:00').split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(guess)).reduce((o, x) => ((o[x.type] = x.value), o), {});
  const asParis = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(guess - (asParis - guess));
}

// ---------- what each item publishes ----------
const vid = (ref) => (ref || '').replace(/^video:/, '');
function targets(i) {
  const t = [];
  const ch = (i.channel || '').toLowerCase();
  if (i.format === 'reel') {
    const reel = vid(i.variants?.instagram_reel || (i.visuals || []).find((v) => v.startsWith('video:reel')));
    if (reel && ch.includes('instagram')) t.push({ net: 'instagram', kind: 'reel', file: `video/${reel}.mp4` });
    if (FB && ch.includes('facebook')) {
      const fb = vid(i.variants?.facebook_feed) || reel;
      if (fb) t.push({ net: 'facebook', kind: fb.startsWith('feed') ? 'video' : 'reel', file: `video/${fb}.mp4` });
    }
  } else if (i.format === 'post') {
    const img = (i.visuals || []).find((x) => !x.startsWith('video:'));
    if (img && ch.includes('instagram')) t.push({ net: 'instagram', kind: 'post', file: `${img}.jpg` });
  } else if (i.format === 'carousel') {
    // 2 to 10 images, in order; Instagram fetches each JPEG from the public publish-media branch
    const imgs = (i.visuals || []).filter((x) => !x.startsWith('video:')).slice(0, 10).map((x) => `${x}.jpg`);
    if (imgs.length >= 2 && ch.includes('instagram')) t.push({ net: 'instagram', kind: 'carousel', file: imgs[0], files: imgs });
  } else if (i.format === 'story') {
    const v = (i.visuals || []).find((x) => x.startsWith('video:'));
    const img = (i.visuals || []).find((x) => !x.startsWith('video:'));
    const file = v ? `video/${vid(v)}.mp4` : img ? `${img}.jpg` : null;
    if (file && ch.includes('instagram')) t.push({ net: 'instagram', kind: 'story', file });
    if (FB && file && ch.includes('facebook')) t.push({ net: 'facebook', kind: 'story', file });
  }
  return t;
}
function caption(i) {
  // Doksanland captions are Turkish (caption_tr); a curated item's credit line is added if the caption lacks it
  const parts = [i.caption_fr, plain(i.caption_tr)].filter(Boolean);
  let s = parts.join('\n\n· · ·\n\n');
  if (i.credit && !s.includes(i.credit)) s += `\n\nKaynak: ${i.credit}`;
  if (i.hashtags) s += `\n\n${i.hashtags}`;
  return s.trim();
}
const rj = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'clients', CLIENT, f), 'utf8')); } catch { return d; } };
const VIS = Object.fromEntries(rj('visuals.json', []).map((v) => [v.id, v])), PHO = rj('photos.json', {}).photos || {}, CLI = rj('clips.json', {}).clips || {}, ASK = Object.fromEntries((rj('permissions.json', {}).asks || []).map((a) => [a.id, a]));
function blockers(i) {
  const b = [];
  if (i.status !== 'approved') b.push(`status ${i.status}`);
  if (i.mode !== 'auto') b.push(`mode ${i.mode} (not for the API)`);
  if (/À CONFIRMER|DOĞRULANACAK/i.test(JSON.stringify([i.caption_fr, i.caption_tr, i.title_text, i.hashtags]))) b.push('[DOĞRULANACAK] in the text');
  for (const x of i.blocked_by || []) b.push(`blocked: ${x}`);
  for (const x of i.needs || []) b.push(`needs: ${x}`);
  if (i.after && c.items.find((x) => x.id === i.after)?.status !== 'published') b.push(`waits for ${i.after}`);
  // Its own sound is the joke: then the file must really have a sound track
  if (i.format === 'reel' && i.own_sound && !i.audio?.id) for (const t of targets(i)) { const f = path.join(OUT, t.file || ''); if (t.file && fs.existsSync(f) && !fs.readFileSync(f).includes('soun')) b.push(`${t.file} has no sound in it`); }
  if (i.format === 'reel' && !i.audio?.id && !i.own_sound) b.push('no sound chosen (audio or own_sound, see .claude/skills/ses)');
  // Safety stop: the last Reel lost its song, so no other Reel with a song goes out until one with audio.proof has shown that it works again
  if (i.format === 'reel' && i.audio?.id && !i.audio.proof && songs().at(-1) && songs().at(-1).published.instagram_reel.sound !== 'MUSIC') b.push(`the last Reel (${songs().at(-1).id}) went out without its song`);
  // Instagram's API cannot put anything tappable on a story, so a story never asks for a tap; a CC licence needs the name on the picture
  if (i.format === 'story') for (const x of (i.visuals || []).map((q) => VIS[q]).filter(Boolean)) {
    if (/gönderide|tıkla|yukarı kaydır|linke|bağlantıya|ankete|oy ver/i.test(`${x.text} ${x.sub || ''}`)) b.push(`${x.id}: the story asks for a tap that is not possible`);
    if (/^CC BY/.test(PHO[x.photo]?.license || '') && !/CC BY/.test(x.by || '')) b.push(`${x.id}: the licence asks for the photographer's name on the story`);
    if (x.by && !isShared(PHO[x.photo]) && !/^CC BY/.test(PHO[x.photo]?.license || '') && x.by.trim() !== 'Fotoğraf temsili') b.push(`${x.id}: a credit on the picture that no licence asks for`);
  }
  // Something that is not ours and has no free licence: only with a written yes (permission-mail.md)
  for (const x of looksOf(i, VIS)) for (const m of [PHO[x?.photo], CLI[x?.clip]].filter(Boolean)) if (m.permission ? !ASK[m.permission] || ASK[m.permission].status === 'no' : /^permission/i.test(m.license || '')) b.push(`${x.id}: no written permission yet (${m.permission || 'no request named'})`);
  // A famous face (person), brief "Famous people": a request that says yes, a picture that was given to us, or (27 Dec 2026) a free photo from Wikimedia Commons taken at a public occasion,
  // together with a true story of now ("hook" and two sources on the item) and the author and licence in the caption. An AI picture of a real person only as a clearly drawn cartoon (drawn: true), brief "Famous people as a cartoon".
  const freeFace = (m) => m.source === 'commons' && /^(CC0|Public domain|CC BY \d)/i.test(m.license || '') && typeof m.occasion === 'string' && m.occasion.length > 14 && typeof i.hook === 'string' && i.hook.length > 14 && (i.sources || []).length > 1;
  for (const x of looksOf(i, VIS)) for (const m of [PHO[x?.photo], PHO[x?.photo2], CLI[x?.clip]].filter(Boolean)) if (m.person) {
    if (m.source === 'ai') { if (m.drawn !== true) b.push(`${x.id}: an AI face of a real person that is not a drawn cartoon (${m.person})`); else if (!(i.hook?.length > 14 && (i.sources || []).length > 1)) b.push(`${x.id}: cartoon of ${m.person}: hook and two sources are missing`); continue; }
    if (isViral(m) || isShared(m)) { if (!(i.hook?.length > 14 && (i.sources || []).length > 1)) b.push(`${x.id}: ${m.person} is in it: hook and two sources are missing`); continue; }   // share rule, 27 and 28 Dec 2026
    if (!(m.permission && ASK[m.permission]?.status === 'yes') && !(typeof m.supplied === 'string' && m.supplied.length > 14) && !freeFace(m)) b.push(`${x.id}: ${m.person} is in the picture, without a written yes or a free photo with occasion, hook and two sources`);
    if (freeFace(m) && i.format !== 'story' && !(i.caption_tr || '').includes(m.by)) b.push(`${x.id}: the photographer ${m.by} is not named in the caption`);
    if (freeFace(m) && i.format !== 'story' && /^CC BY/i.test(m.license) && !(i.caption_tr || '').includes(m.license)) b.push(`${x.id}: the licence ${m.license} is not named in the caption`);
    if (freeFace(m) && i.format !== 'story' && /^CC BY/i.test(m.license) && !/creativecommons\.org\/licenses\/by\/.*kırpıldı/s.test(i.caption_tr || '')) b.push(`${x.id}: the caption needs the address of the licence and what we changed (brief, "Famous people")`);
  }
  // Somebody else's viral video, posted first and deleted if the owner objects (viral-video.md)
  b.push(...viralProblems(i, { V: VIS, C: CLI, P: PHO, blocked: rj('do-not-repost.json', {}).blocked, items: c.items, go: rj('clips.json', {}).viral_go }));
  for (const p of i.permissions || []) if (!ASK[p] || ASK[p].status === 'no') b.push(`the owner said no, or no such request (${p})`);   // Bertuğ, 29 Dec 2026: nobody waits for an answer, a no stops it
  if (isAI(i) && i.format !== 'story' && !/yapay zek/i.test(i.caption_tr || '')) b.push('an AI picture, but the caption does not say so ("Görsel: yapay zeka")');
  if (!targets(i).length) b.push('no Instagram/Facebook target or no media');
  for (const t of targets(i)) for (const f of t.files || [t.file]) if (!fs.existsSync(path.join(OUT, f))) b.push(`missing file ${f}`);
  return [...new Set(b)];
}
// A post with an AI picture always carries Instagram's AI label. Set from photos.json / clips.json, so nobody can forget it; if Instagram refuses the label, the post does not go out.
const isAI = (i) => i.ai === true || (i.visuals || []).some((q) => PHO[VIS[q]?.photo]?.source === 'ai');
const aiLabel = (i) => (isAI(i) ? { is_ai_generated: true } : {});
// Did the song really arrive? Instagram's own answer about the published Reel: MUSIC, or ORIGINAL_SOUND when it was lost
async function heard(id) { for (let k = 0; k < 6; k++) { const r = await api('GET', id, { fields: 'media_audio_type' }).catch(() => null); if (r?.media_audio_type) return r.media_audio_type; await sleep(10e3); } return 'UNKNOWN'; }
const songs = () => c.items.filter((x) => x.audio?.id && x.published?.instagram_reel?.sound).sort((a, b) => a.published.instagram_reel.at.localeCompare(b.published.instagram_reel.at));
const done = (i, t) => i.published?.[`${t.net}_${t.kind}`];

// ---------- Graph API ----------
let USED = 0;   // per cent of Meta's hourly calls; numbers (stats) stop at half, so posts always get through
async function api(method, url, params = {}, headers = {}, body) {
  if (cmd === 'stats' && USED >= 50) throw new Error(`budget: ${USED}% of Meta's hour is used, kept for our posts`);
  const u = new URL(url.startsWith('http') ? url : `${G}/${url}`);
  const h = { Authorization: `OAuth ${TOKEN}`, ...headers };
  let b = body;
  if (method === 'GET') for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  else if (!b && Object.keys(params).length) { b = JSON.stringify(params); h['Content-Type'] = 'application/json'; }
  const r = await fetch(u, { method, headers: h, body: b });
  try { const a = JSON.parse(r.headers.get('x-app-usage') || '{}'); USED = Math.max(0, a.call_count || 0, a.total_time || 0, a.total_cputime || 0); } catch { /* no header */ }
  const txt = await r.text();
  let j; try { j = JSON.parse(txt); } catch { j = { raw: txt }; }
  if (!r.ok || j.error) throw new Error(`${method} ${u.pathname}: ${j.error?.message || txt.slice(0, 300)}`);
  return j;
}
const bytes = (f) => fs.readFileSync(path.join(OUT, f));
let IDS;
async function ids() {
  if (IDS) return IDS;
  let page = process.env.META_PAGE_ID, ig = process.env.META_IG_USER_ID, name, username;
  const me = await api('GET', page || 'me', { fields: 'id,name,instagram_business_account{id,username}' });
  page = me.id; name = me.name;
  ig = ig || me.instagram_business_account?.id; username = me.instagram_business_account?.username;
  if (!ig) throw new Error('No Instagram business account linked to this Page (or the token lacks instagram_basic).');
  return (IDS = { page, ig, name, username });
}

async function igWait(container) {
  for (let k = 0; k < 60; k++) {
    let s; try { s = await api('GET', container, { fields: 'status_code,status' }); } catch (e) { if (!/\(#4\)|request limit/.test(e.message) || k > 12) throw e; log('Meta asks us to wait (request limit), next look in a minute'); await sleep(60e3); continue; }
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram processing ${s.status_code}: ${s.status || ''}`);
    await sleep(10e3);
  }
  throw new Error('Instagram processing timed out');
}
async function publishInstagram(i, t) {
  const { ig } = await ids();
  const isVideo = t.file.endsWith('.mp4');
  let container;
  if (t.kind === 'carousel') {
    const children = [];
    for (const f of t.files) children.push((await api('POST', `${ig}/media`, { image_url: `${RAW}/${f}`, is_carousel_item: true })).id);
    for (const ch of children) await igWait(ch);
    container = (await api('POST', `${ig}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: caption(i), ...aiLabel(i) })).id;
  } else if (isVideo) {
    // A song only arrives when Instagram fetches the video itself (video_url): with a direct upload it is checked, accepted and then silently lost (N13 and N22, 25 Dec 2026)
    const song = t.kind === 'reel' && i.audio?.id;
    const params = { media_type: t.kind === 'reel' ? 'REELS' : 'STORIES', ...(song ? { video_url: `${RAW}/${t.file}` } : { upload_type: 'resumable' }), ...(t.kind === 'reel' && i.cover_ms ? { thumb_offset: i.cover_ms } : {}), ...aiLabel(i) };
    if (t.kind === 'reel') { params.caption = caption(i); params.share_to_feed = true;
      if (i.audio?.id) params.audio_configuration = { audio_id: String(i.audio.id), audio_volume: i.audio.volume || 100, video_volume: i.audio.video_volume || 1 };
      const collab = (i.collaborators || []).filter((x) => /^@?[\w.]+$/.test(x)).map((x) => x.replace('@', ''));
      if (collab.length) params.collaborators = collab; }
    container = await api('POST', `${ig}/media`, params).then((r) => r.id).catch(async (e) => {
      if (params.audio_configuration && i.audio.alt && /audio|music|sound/i.test(e.message)) {   // the song left the library: take the second choice
        log(`song ${i.audio.id} refused (${e.message}); trying ${i.audio.alt}`); params.audio_configuration.audio_id = String(i.audio.alt);
        return (await api('POST', `${ig}/media`, params)).id;
      }
      if (!params.collaborators || !/not visible|collaborat/i.test(e.message)) throw e;
      log(`collaborators refused (${e.message}); posting without them`);
      delete params.collaborators;
      return (await api('POST', `${ig}/media`, params)).id;
    });
    if (!song) { const data = bytes(t.file); await api('POST', `https://rupload.facebook.com/ig-api-upload/${V}/${container}`, {},
      { offset: '0', file_size: String(data.length), 'Content-Type': 'application/octet-stream' }, data); }
  } else {
    // images: Instagram fetches them itself (JPEG only), from the public publish-media branch
    const params = { image_url: `${RAW}/${t.file}`, ...aiLabel(i) };
    if (t.kind === 'story') params.media_type = 'STORIES';
    else params.caption = caption(i);
    container = (await api('POST', `${ig}/media`, params)).id;
  }
  await igWait(container);
  const pub = await api('POST', `${ig}/media_publish`, { creation_id: container });
  return pub.id;
}
// Two locks against a double post (N53 went out twice on 27 Dec 2026: a queued run still had the calendar from before the first one posted):
// 1. the newest calendar on GitHub, read again in the last second: already out, stopped or moved → this run leaves it alone;
// 2. Instagram itself: the same words are already on the page and no other item owns that post → it is written down, not posted again.
function newest(i) {
  if (!process.env.GITHUB_ACTIONS) return null;
  const at = (ref) => JSON.parse(execFileSync('git', ['show', `${ref}:clients/doksanland/campaign.json`], { cwd: ROOT, maxBuffer: 64e6, stdio: 'pipe' }).toString()).items.find((x) => x.id === i.id);
  try {
    execFileSync('git', ['fetch', '-q', 'origin', 'main'], { cwd: ROOT, stdio: 'pipe' });   // no --depth here: it would cut the history the save step needs
    const n = at('FETCH_HEAD'), was = at('HEAD');
    if (!n) return { status: 'gone' };
    return { ...n, moved: !!was && (n.date !== was.date || n.time !== was.time) };
  } catch (e) { throw new Error(`cannot read the newest calendar: ${e.message.slice(0, 160)}`); }
}
const sameWords = (a, b) => { const n = (x) => (x || '').normalize('NFC').replace(/\s+/g, ' ').trim(); return n(a) !== '' && n(a) === n(b); };
function alreadyOut(list, i, t, due, words, known) {
  const free = (list || []).filter((m) => !known.has(m.id));
  if (t.kind === 'story') return free.find((m) => Math.abs(Date.parse(m.timestamp) - due) < 10 * 6e4)?.id;
  return free.find((m) => Date.parse(m.timestamp) > due - 864e5 && sameWords(m.caption, words))?.id;
}
// Copies of our own posts: same words, no item owns them, younger than the recorded one. [{ i, keep, id, at }]
function copies(list, items) {
  const known = new Set(items.flatMap((x) => Object.values(x.published || {}).map((p) => p.id))), out = [];
  for (const i of items) for (const [k, p] of Object.entries(i.published || {})) {
    const own = /^instagram_(post|carousel|reel)$/.test(k) && !p.deleted && (list || []).find((m) => m.id === p.id);
    if (own) for (const m of list) if (!known.has(m.id) && sameWords(m.caption, own.caption) && m.timestamp > own.timestamp && Date.parse(m.timestamp) - Date.parse(own.timestamp) < 864e5) out.push({ i, keep: own.id, id: m.id, at: m.timestamp });
  }
  return out;
}
const lastPosts = async () => (await api('GET', `${(await ids()).ig}/media`, { fields: 'id,caption,timestamp', limit: '25' })).data;
async function onInstagram(i, t, due) {
  const { ig } = await ids();
  const r = await api('GET', `${ig}/${t.kind === 'story' ? 'stories' : 'media'}`, { fields: t.kind === 'story' ? 'id,timestamp' : 'id,caption,timestamp', limit: '15' });
  return alreadyOut(r.data, i, t, +due, t.kind === 'story' ? '' : caption(i), new Set(c.items.flatMap((x) => Object.values(x.published || {}).map((p) => p.id))));
}
async function rupload(url, data) {
  return api('POST', url, {}, { offset: '0', file_size: String(data.length), 'Content-Type': 'application/octet-stream' }, data);
}
async function publishFacebook(i, t) {
  const { page } = await ids();
  const data = bytes(t.file);
  if (t.kind === 'story') {
    const s = await api('POST', `${page}/video_stories`, { upload_phase: 'start' });
    await rupload(s.upload_url, data);
    const f = await api('POST', `${page}/video_stories`, { upload_phase: 'finish', video_id: s.video_id });
    return f.post_id || s.video_id;
  }
  if (t.kind === 'reel') {
    const s = await api('POST', `${page}/video_reels`, { upload_phase: 'start' });
    await rupload(s.upload_url, data);
    await api('POST', `${page}/video_reels`, { upload_phase: 'finish', video_id: s.video_id, video_state: 'PUBLISHED', description: caption(i) });
    return s.video_id;
  }
  // 4:5 feed video: simple multipart upload to the Page
  const fd = new FormData();
  fd.set('description', caption(i));
  fd.set('source', new Blob([data], { type: 'video/mp4' }), path.basename(t.file));
  const r = await api('POST', `https://graph-video.facebook.com/${V}/${page}/videos`, {}, {}, fd);
  return r.id;
}

// ---------- commands ----------
const [cmd = 'plan', ...args] = process.argv.slice(2);
const c = load();
const now = new Date();
const queue = c.items.filter((i) => ['approved', 'publishing'].includes(i.status) || (i.status === 'draft' && i.mode === 'auto'))
  .map((i) => ({ i, due: /^\d{4}-/.test(i.date) ? parisToDate(i.date, i.time) : null }))
  .filter((x) => x.due).sort((a, b) => a.due - b.due);

if (cmd === 'plan') {
  log(`Publisher ${LIVE ? 'LIVE' : 'DRY RUN (PUBLISH_ENABLED is not "true")'} · now ${now.toISOString()}`);
  for (const { i, due } of queue) {
    const b = blockers(i);
    const when = due.toLocaleString('tr-TR', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' });
    const tg = targets(i).map((t) => `${t.net}:${t.kind}${done(i, t) ? '✓' : ''}`).join(' ');
    log(`${b.length ? '✗' : '✓'} ${i.id.padEnd(5)} ${when}  ${tg}${b.length ? '  ← ' + b.join('; ') : ''}`);
  }
} else if (cmd === 'media') {
  const files = new Set();
  // only items that could really go out: the repo is public, so blocked media is never uploaded
  for (const { i } of queue) if (!blockers(i).filter((b) => !/^(missing file|waits for)/.test(b)).length) for (const t of targets(i)) for (const f of t.files || [t.file]) files.add(f);
  log([...files].join('\n'));
} else if (cmd === 'check') {
  if (!TOKEN) { log('META_PAGE_TOKEN is not set.'); process.exit(1); }
  const x = await ids();
  const lim = await api('GET', `${x.ig}/content_publishing_limit`, { fields: 'quota_usage,config' }).catch((e) => ({ error: e.message }));
  log(`OK · Page "${x.name}" (${x.page}) · Instagram @${x.username} (${x.ig}) · publishing limit: ${JSON.stringify(lim.data?.[0] || lim)}`);
  log(`Mode: ${LIVE ? 'LIVE' : 'dry run'}`);
} else if (cmd === 'probe-audio') {
  // Which way of sending a song does Instagram really read? A made-up song must be refused; where it is accepted, the song is ignored. Never publishes.
  const { ig } = await ids(), item = args[0] || 'N23', i = c.items.find((x) => x.id === item), file = targets(i)[0].file, good = { audio_id: String(i.audio.id), audio_volume: 100, video_volume: 1 }, bad = { ...good, audio_id: '123456789012345' }, url = `${RAW}/${file}`;
  const form = async (params) => { const r = await fetch(`${G}/${ig}/media`, { method: 'POST', headers: { Authorization: `OAuth ${TOKEN}` }, body: new URLSearchParams(params) }), j = await r.json(); if (j.error) throw new Error(`${j.error.message} ${j.error.error_user_msg || ''}`); return j; };
  const ways = { 'resumable, json object (what we do)': (a) => api('POST', `${ig}/media`, { media_type: 'REELS', upload_type: 'resumable', audio_configuration: a }), 'resumable, json text': (a) => api('POST', `${ig}/media`, { media_type: 'REELS', upload_type: 'resumable', audio_configuration: JSON.stringify(a) }),
    'resumable, form': (a) => form({ media_type: 'REELS', upload_type: 'resumable', audio_configuration: JSON.stringify(a) }), 'video_url, json object': (a) => api('POST', `${ig}/media`, { media_type: 'REELS', video_url: url, audio_configuration: a }), 'video_url, form': (a) => form({ media_type: 'REELS', video_url: url, audio_configuration: JSON.stringify(a) }) };
  for (const [n, f] of Object.entries(ways)) for (const [k, a] of [['made-up song', bad], ['real song', good]]) {
    try { const m = await f(a); let w = 'container made'; if (m.id && n.startsWith('video_url')) await igWait(m.id).then(() => { w = 'container FINISHED'; }, (e) => { w = e.message; }); log(`${n} | ${k} | ${w} | keys ${Object.keys(m)}`);
      if (k === 'real song') for (const fl of ['audio_configuration', 'audio_id', 'copyright_check_status']) await api('GET', m.id, { fields: fl }).then((r) => log(`   ${fl}: ${JSON.stringify(r).slice(0, 200)}`), (e) => log(`   ${fl}: ${e.message.slice(0, 120)}`)); } catch (e) { log(`${n} | ${k} | REFUSED: ${e.message.slice(0, 260)}`); }
  }
  for (const id of ['N13', 'N22']) { const m = c.items.find((x) => x.id === id)?.published?.instagram_reel?.id; if (m) for (const fl of ['media_url', 'media_audio_type']) await api('GET', m, { fields: fl }).then((r) => log(`${id} ${fl}: ${r[fl] === undefined ? 'left out' : fl === 'media_url' ? 'given' : JSON.stringify(r[fl]).slice(0, 160)}`), (e) => log(`${id} ${fl}: ${e.message.slice(0, 130)}`)); }
} else if (cmd === 'try-audio') {
  // Sends each approved Reel with its song exactly the way the publisher does (Instagram fetches the video) and waits until it is accepted. Never publishes: the container expires after 24 hours.
  //   A draft is not on publish-media yet: its video comes from the branch previews (run render first).
  //   try-audio [ids]     try-audio --soon   only the Reels of the next 3 days, result in songs-check.json for the daily health check
  const { ig } = await ids(), soon = args.includes('--soon'), want = args.filter((x) => !x.startsWith('--')), res = [];
  for (const i of c.items.filter((x) => x.format === 'reel' && x.audio?.id && (want.length ? want.includes(x.id) : x.status === 'approved') && (!soon || Date.parse(x.date) < Date.now() + 3 * 864e5))) {
    for (const [name, song] of [['song', i.audio.id], ['second choice', i.audio.alt]].filter((x) => x[1])) try {
      const k = (await api('POST', `${ig}/media`, { media_type: 'REELS', video_url: `${i.status === 'approved' ? RAW : RAW.replace('publish-media', 'previews')}/${targets(i)[0].file}`, caption: 'test', ...(i.cover_ms ? { thumb_offset: i.cover_ms } : {}), audio_configuration: { audio_id: String(song), audio_volume: i.audio.volume || 100, video_volume: i.audio.video_volume || 1 } })).id;
      await igWait(k); log(`OK   ${i.id} ${name}${name === 'song' ? ` "${i.audio.title}"` : ''} accepted (not published)`); res.push({ id: i.id, name, ok: true });
    } catch (e) { log(`FAIL ${i.id} ${name}: ${e.message}`); res.push({ id: i.id, name, ok: false, why: e.message.slice(0, 120) }); if (!soon) log(`::warning::FAIL ${i.id} ${name}: not accepted`); }
  }
  // A refused song is an answer for the desk, not a broken job: the run stays green, the last line says it
  if (soon) fs.writeFileSync('songs-check.json', JSON.stringify(res)); else log(res.length && res.every((x) => x.ok) ? 'RESULT: OK, every song accepted' : `RESULT: NOT OK: ${res.filter((x) => !x.ok).map((x) => `${x.id} ${x.name}`).join(', ') || 'no Reel with a song found for these ids'}`);
} else if (cmd === 'try-label') {
  // Does Instagram accept our AI label? Makes a container from one public JPEG, waits, never publishes: it expires by itself after a day.
  const { ig } = await ids(), f = args[0] || 'n02-1.jpg';
  const id = (await api('POST', `${ig}/media`, { image_url: /^https:/.test(f) ? f : `${RAW}/${f}`, caption: 'test', is_ai_generated: true })).id; await igWait(id);
  log(`AI label accepted (container ready, not published)`);
  const bad = await api('POST', `${ig}/media`, { image_url: `${RAW}/n02-1.jpg`, caption: 'test', is_ai_generated: 'perhaps' }).then(() => 'a wrong value is accepted too, so the test proves little', (e) => `a wrong value is refused: ${e.message}`); log(bad);
} else if (cmd === 'token') {
  // What can this token do? Prints permissions and expiry, never the token, and no comment text or names.
  if (!TOKEN) { log('No token set.'); process.exit(1); }
  const need = ['instagram_basic', 'instagram_content_publish', 'instagram_manage_comments', 'instagram_manage_insights', 'pages_show_list', 'pages_read_engagement'];
  const d = (await api('GET', 'debug_token', { input_token: TOKEN })).data;
  const missing = need.filter((p) => !(d.scopes || []).includes(p));
  log(`type ${d.type} · valid ${d.is_valid} · app ${d.application} · expires ${d.expires_at ? new Date(d.expires_at * 1000).toISOString() : 'never'} · data access until ${d.data_access_expires_at ? new Date(d.data_access_expires_at * 1000).toISOString() : 'n/a'}`);
  log(`permissions: ${(d.scopes || []).join(', ')}`);
  log((d.scopes || []).includes('instagram_manage_contents') ? 'deleting posts: allowed' : 'deleting posts: not allowed yet (instagram_manage_contents)');
  log(missing.length ? `MISSING: ${missing.join(', ')}` : 'all needed permissions are there');
  const x = await ids();
  log(`Page "${x.name}" · Instagram @${x.username}`);
  const ins = await api('GET', `${x.ig}/insights`, { metric: 'reach', period: 'day' }).then(() => 'works', (e) => `fails: ${e.message}`);
  log(`insights: ${ins}`);
  if (missing.length || d.type !== 'PAGE' || x.username !== 'doksanland' || d.expires_at || ins !== 'works') process.exitCode = 1;
} else if (cmd === 'takedown') {
  // Deletes a post whose owner said no. Only posts that tools/permissions.mjs marked (takedown.state "due"), nothing else can be deleted here. Needs instagram_manage_contents.
  let changed = false;
  for (const i of c.items.filter((x) => x.takedown?.state === 'due' && (x.takedown.tries || 0) < 3)) {
    if (!TOKEN) { log(`[no token] would delete ${i.id}`); continue; }
    try {
      for (const [k, p] of Object.entries(i.published || {}).filter(([k, p]) => k.startsWith('instagram') && !p.deleted)) { await api('DELETE', p.id); p.deleted = new Date().toISOString(); log(`deleted ${i.id} (${k})`); }
      i.takedown.state = 'done'; i.status = 'retired';
    } catch (e) { i.takedown.tries = (i.takedown.tries || 0) + 1; i.takedown.error = e.message; log(`NOT deleted ${i.id}: ${e.message}`); }
    changed = true; save(c);
  }
  // A copy that went out by mistake: only after Bertuğ's yes in the chat (item.copy = { state: 'due', yes }), only the younger one, only when there is exactly one, and the recorded post must still be there.
  for (const i of c.items.filter((x) => x.copy?.state === 'due' && x.copy.yes && (x.copy.tries || 0) < 3)) {
    if (!TOKEN) { log(`[no token] would delete the copy of ${i.id}`); continue; }
    try {
      const two = copies(await lastPosts(), c.items).filter((x) => x.i === i);
      if (two.length !== 1) throw new Error(`${two.length} copies found, expected 1`);
      await api('DELETE', two[0].id);
      const left = await lastPosts();
      if (left.some((m) => m.id === two[0].id)) log('Instagram still lists the copy, it can take a minute');
      if (!left.some((m) => m.id === two[0].keep)) log(`WARNING: the first post of ${i.id} is not in the list`);
      Object.assign(i.copy, { state: 'done', id: two[0].id, kept: two[0].keep, at: new Date().toISOString() }); log(`deleted the copy of ${i.id} (${two[0].id}), kept ${two[0].keep}`);
    } catch (e) { i.copy.tries = (i.copy.tries || 0) + 1; i.copy.error = e.message; log(`copy of ${i.id} NOT deleted: ${e.message}`); }
    changed = true; save(c);
  }
  if (!changed) log('nothing to delete');
} else if (cmd === 'run') {
  const only = args[0] === '--now' ? args[1] : null;
  if (LIVE && !TOKEN) { log('PUBLISH_ENABLED is true but META_PAGE_TOKEN is missing.'); process.exit(1); }
  let changed = false, failures = 0; const left = new Set();
  // Meta's hourly limit: the next run, five minutes later, tries again. The run turns red (and GitHub writes a mail) only when the post is more than an hour late
  const waits = (e, due) => /\(#4\)|request limit/.test(e.message) && Date.now() - due < 36e5;
  for (const { i, due } of queue) {
    if (only ? i.id !== only : (due - now > AHEAD_MS)) continue;
    if (i.status === 'draft') continue;
    const b = blockers(i).filter((x) => !x.startsWith('status publishing'));
    if (b.length) { log(`skip ${i.id}: ${b.join('; ')}`); continue; }
    if (!only && now - due > LATE_MS) {
      if (LIVE && i.status !== 'missed') { i.status = 'missed'; i.notes = `${i.notes || ''} [publisher: more than 12 h late, not posted]`.trim(); changed = true; }
      log(`missed ${i.id} (due ${due.toISOString()})`); continue;
    }
    // the exact minute of the calendar, plus a few seconds: a person does not post on the dot
    if (LIVE && !only && due > new Date()) { const w = due - new Date() + Math.random() * 40e3; log(`${i.id}: waiting ${Math.round(w / 1e3)} s`); await sleep(w); }
    for (const t of targets(i)) {
      if (done(i, t)) continue;
      const key = `${t.net}_${t.kind}`;
      if (!LIVE) { log(`[dry run] would publish ${i.id} → ${key} (${t.file})`); continue; }
      if (t.net === 'instagram') {
        try {
          const n = newest(i);
          if (n && (n.published?.[key] || !['approved', 'publishing'].includes(n.status) || (!only && n.moved))) {
            log(`leave ${i.id}: the newest calendar says ${n.published?.[key] ? 'already published' : `${n.status}, ${n.date} ${n.time}`}`); left.add(i.id); break;
          }
          const id = await onInstagram(i, t, due);
          if (id) { i.published = { ...(i.published || {}), [key]: { id, at: new Date().toISOString(), found: true } }; changed = true; save(c); log(`${i.id} is already on Instagram (${id}): written down, not posted again`); continue; }
        } catch (e) { if (!waits(e, due)) failures++; left.add(i.id); log(`wait ${i.id}: could not check for a double post, next run tries again (${e.message})`); break; }
      }
      i.status = 'publishing'; i.attempts = i.attempts || {};
      i.attempts[key] = (i.attempts[key] || 0) + 1;
      try {
        const id = t.net === 'instagram' ? await publishInstagram(i, t) : await publishFacebook(i, t);
        i.published = { ...(i.published || {}), [key]: { id, at: new Date().toISOString() } };
        log(`published ${i.id} → ${key} (${id})`);
        if (key === 'instagram_reel' && i.audio?.id) { save(c); i.published[key].sound = await heard(id); log(`sound of ${i.id}: ${i.published[key].sound}`); }
      } catch (e) {
        if (!waits(e, due)) failures++;
        i.publish_errors = [...(i.publish_errors || []), { key, at: new Date().toISOString(), error: e.message }].slice(-5);
        log(`ERROR ${i.id} → ${key}: ${e.message}`);
        if (/\(#4\)|request limit/.test(e.message)) i.attempts[key]--;   // Meta's hourly limit is no fault of the post: try again until it opens (29 Dec 2026, N65)
        if (i.attempts[key] >= MAX_TRIES) i.status = 'failed';
      }
      changed = true; save(c); // record after every target, so a crash never double-posts
    }
    if (LIVE && !left.has(i.id) && targets(i).every((t) => done(i, t))) { i.status = 'published'; changed = true; }
  }
  if (changed) save(c);
  if (failures) process.exitCode = 1;
} else if (cmd === 'problems') {
  // What would stop an approved item, two posts too close together, and things that went wrong. Free, every 5 minutes, shown in the control room.
  const P = c.items.filter((i) => i.status === 'approved').map((i) => ({ i, t: +parisToDate(i.date, i.time) })).sort((a, b) => a.t - b.t), out = [];
  for (const { i } of P) for (const b of blockers(i)) if (!/^waits for|^mode/.test(b)) out.push({ id: i.id, text: b });
  for (const { i } of P) if (i.after && !c.items.some((x) => x.id === i.after)) out.push({ id: i.id, text: `its post ${i.after} does not exist` });
  const F = P.filter(({ i }) => i.format !== 'story'); F.forEach((x, k) => { if (k && x.t - F[k - 1].t < 60 * 6e4) out.push({ id: x.i.id, text: `less than an hour after ${F[k - 1].i.id}` }); });
  for (const i of c.items) if (['failed', 'missed'].includes(i.status) && now - parisToDate(i.date, i.time) < 3 * 864e5) out.push({ id: i.id, text: 'did not go out' });
  for (const i of songs()) { const r = i.published.instagram_reel; if (r.sound !== 'MUSIC' && !i.silent_ok && !r.deleted && now - Date.parse(r.at) < 3 * 864e5) out.push({ id: i.id, text: 'is live without its song', fix: 'No other Reel with a song goes out until this is solved. Write to Claude in the main chat.' }); }
  for (const i of c.items) if (i.takedown?.state === 'due') out.push({ id: i.id, text: `must be deleted now: ${i.takedown.reason}`, fix: 'The publisher tries it three times. If it stays here, delete it by hand on Instagram.' });
  if (TOKEN) try { for (const x of copies(await lastPosts(), c.items)) out.push({ id: x.i.id, text: 'is on the page twice', fix: 'Write to Claude in the main chat: he finds out why, and deletes the copy after your yes.' }); } catch (e) { log(`could not look for copies: ${e.message}`); }
  try { out.push(...(await import('../jobs.mjs')).late()); } catch (e) { out.push({ id: 'Job list', text: 'cannot be read: ' + e.message }); }
  const a = path.join(ROOT, 'out', 'control'); fs.mkdirSync(a, { recursive: true }); fs.writeFileSync(path.join(a, 'problems.json'), JSON.stringify(out));
  log(out.length ? out.map((x) => `PROBLEM ${x.id}: ${x.text}`).join('\n') : `no problems in ${P.length} approved items`);
} else if (cmd === 'stats') {
  // --light: every 5 minutes, few calls, not committed: only posts of the last 48 hours are asked again, the rest comes from the last full count
  const LIGHT = process.argv.includes('--light');
  // Numbers only (no names, no comment text: this repo is public). Followers once a day, likes and comments per post.
  const x = await ids();
  const me = await api('GET', x.ig, { fields: 'followers_count,media_count' });
  const m = await api('GET', `${x.ig}/media`, { fields: 'id,permalink,media_type,timestamp,like_count,comments_count', limit: '50' });
  const f = path.join(ROOT, 'clients', CLIENT, 'stats.json');
  const old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { history: [] };
  const day = now.toLocaleDateString('sv-SE', { timeZone: TZ });
  const history = [...old.history.filter((h) => h.day !== day), { ...old.history.find((h) => h.day === day), day, followers: me.followers_count, posts: me.media_count }];
  const byId = Object.fromEntries((c.items || []).flatMap((i) => Object.values(i.published || {}).map((p) => [p.id, i.id])));
  // reach, views, shares and saves need instagram_manage_insights; a post too new or a missing permission just leaves them out
  // Reels also say how long people stay: `watch` = average seconds watched, `skip` = per cent who swiped away in the first 3 seconds. Asked apart, so a refusal there never costs us reach and shares.
  const ask = async (id, metric) => {
    const r = await api('GET', `${id}/insights`, { metric }).catch((e) => (log(`no insights for ${byId[id] || id}: ${e.message}`), { data: [] }));
    return Object.fromEntries(r.data.map((q) => [q.name, q.values?.[0]?.value ?? q.total_value?.value ?? 0]));
  };
  const insight = async (id, reel) => {
    const { saved, ...o } = await ask(id, 'reach,views,shares,saved'); if (saved != null) o.saves = saved;
    if (reel) { const w = await ask(id, 'ig_reels_avg_watch_time,reels_skip_rate'); if (w.ig_reels_avg_watch_time != null) o.watch = Math.round(w.ig_reels_avg_watch_time / 100) / 10; if (w.reels_skip_rate != null) o.skip = Math.round(w.reels_skip_rate * 10) / 10; }
    return o;
  };
  const T1 = now.getTime(), had = Object.fromEntries((old.posts || []).filter((p) => p.reach != null).map(({ permalink, reach, views, shares, saves, watch, skip }) => [permalink, { reach, views, shares, saves, watch, skip }])), posts = [];
  for (const p of m.data) posts.push({ item: byId[p.id] || null, permalink: p.permalink, type: p.media_type, at: p.timestamp, likes: p.like_count, comments: p.comments_count, ...(LIGHT && T1 - Date.parse(p.timestamp) > 48 * 36e5 && had[p.permalink] || await insight(p.id, p.media_type === 'VIDEO')) });
  // The account's own dashboard, like the one in the app. Meta gives daily curves only for reach, so today and yesterday are asked each time and kept.
  const acc = async (from, to, extra = {}) => { const o = {};
    const r = await api('GET', `${x.ig}/insights`, { metric: 'views,reach,accounts_engaged,total_interactions,profile_views,shares,saves', metric_type: 'total_value', period: 'day', since: String(Math.floor(from / 1e3)), until: String(Math.floor(to / 1e3)), ...extra }).catch((e) => (log(`no account numbers: ${e.message}`), { data: [] }));
    for (const q of r.data) { const b = q.total_value?.breakdowns?.[0]?.results; o[q.name] = b ? Object.fromEntries(b.map((z) => [z.dimension_values[0], z.value])) : q.total_value?.value ?? 0; } return o; };
  const T0 = now.getTime(), D = 864e5, mid = Math.floor((T0 + 3 * 36e5) / D) * D - 3 * 36e5; // midnight in Türkiye
  const put = (d, v) => { const h = history.find((q) => q.day === d); if (h && Object.keys(v).length) Object.assign(h, { views: v.views, reach: v.reach, interactions: v.total_interactions, visits: v.profile_views }); };
  put(day, await acc(mid, T0)); if (!LIGHT) put(new Date(mid - 21 * 36e5).toISOString().slice(0, 10), await acc(mid - D, mid));
  const account = { d7: await acc(T0 - 7 * D, T0), d30: LIGHT && old.account?.d30 || await acc(T0 - 30 * D, T0), who: LIGHT && old.account?.who || await acc(T0 - 30 * D, T0, { metric: 'views,reach', breakdown: 'follow_type' }) };
  // Who are they? Totals per age, gender, city and country. Instagram gives them from 100 followers (or 100 people who reacted), asked on full counts only.
  let people = old.people || {};
  if (!LIGHT) { people = { day }; for (const [name, metric] of [['followers', 'follower_demographics'], ['active', 'engaged_audience_demographics']]) for (const b of ['age', 'gender', 'city', 'country']) try {
    const r = await api('GET', `${x.ig}/insights`, { metric, period: 'lifetime', timeframe: 'this_month', metric_type: 'total_value', breakdown: b });
    const L = (r.data[0]?.total_value?.breakdowns?.[0]?.results || []).map((z) => [z.dimension_values[0], z.value]).sort((p, q) => q[1] - p[1]).slice(0, 8);
    if (L.length) (people[name] ||= {})[b] = L;
  } catch (e) { log(`${metric}, ${b}: ${e.message}`); break; } }
  // Stories live 24 hours, so their numbers are kept once seen
  const stories = { ...(old.stories || {}) };
  for (const st of (await api('GET', `${x.ig}/stories`, { fields: 'id,timestamp' }).catch(() => ({ data: [] }))).data) {
    const r = await api('GET', `${st.id}/insights`, { metric: 'reach,views,shares,replies' }).catch((e) => (log(`story: ${e.message}`), { data: [] }));
    if (byId[st.id] && r.data.length) stories[byId[st.id]] = { at: st.timestamp, ...Object.fromEntries(r.data.map((q) => [q.name, q.values?.[0]?.value ?? q.total_value?.value ?? 0])) };
  }
  // The big pages we compare with, once a day: public totals only
  let peers = old.peers;
  if (!LIGHT && (!peers || peers.day !== day)) { peers = { day, before: old.peers?.list ? Object.fromEntries(old.peers.list.map((p) => [p.page, p.followers])) : {}, list: [] };
    for (const h of ['halkekmag', 'onediocom', 'aylakanimasyon', 'unfilteredcorporate', 'listelistcom', 'catsofistanbul']) try {
      const b = (await api('GET', x.ig, { fields: `business_discovery.username(${h}){followers_count,media.limit(25){timestamp,like_count}}` })).business_discovery, L = b.media.data.map((q) => q.like_count ?? 0).sort((p, q) => p - q);
      const W = b.media.data.map((q) => Date.parse(q.timestamp)).sort((p, q) => q - p).slice(0, 15), span = (W[0] - W.at(-1)) / D; // pinned old posts fall out
      peers.list.push({ page: h, followers: b.followers_count, likes: L[L.length >> 1], per_day: +(W.length / Math.max(span, 1)).toFixed(1) });
    } catch (e) { log(`${h}: ${e.message}`); } }
  const to = LIGHT ? path.join(ROOT, 'out', 'control', 'stats.json') : f; fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, JSON.stringify({ at: now.toISOString(), followers: me.followers_count, posts_count: me.media_count, account, history, people, posts, stories, peers }, null, 1) + '\n');
  log(`stats: ${me.followers_count} followers, ${me.media_count} posts`);
} else {
  log('Commands: plan | media | check | token | stats | run [--now <id>]');
}
