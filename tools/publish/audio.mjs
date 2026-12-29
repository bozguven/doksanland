// Finds sound for our Reels with Meta's official Instagram Audio API (music and sounds cleared for apps like ours). Reads only.
//   node tools/publish/audio.mjs            trending music and trending original sounds
//   node tools/publish/audio.mjs id:1679656679152719     one song: loudness every 0.2 s for the first 11 s, to put a line on the right note
//   node tools/publish/audio.mjs "hüzünlü piyano" "klarnet"     searches
// A song always starts at its first second (the API has no start time), so what counts is how the FIRST 10 seconds sound: measured here with ffmpeg.
// Preview files are only measured in a temporary folder and thrown away; the song itself is attached by Instagram, never put into our file.
import './budget.mjs';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const T = process.env.META_PAGE_TOKEN, G = 'https://graph.facebook.com/v25.0';
if (!T) { console.log('No token set.'); process.exit(1); }
const get = async (p, q) => { const u = new URL(`${G}/${p}`); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  const j = await (await fetch(u, { headers: { Authorization: `OAuth ${T}` } })).json(); if (j.error) throw new Error(j.error.message); return j; };
const ig = (await get('me', { fields: 'instagram_business_account' })).instagram_business_account.id;
const dir = mkdtempSync(join(tmpdir(), 'aud-'));
async function measure(url) {
  if (!url) return {};
  try {
    const f = join(dir, 'a'); writeFileSync(f, Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(20000) })).arrayBuffer()));
    const pcm = execFileSync('ffmpeg', ['-v', 'error', '-t', '10', '-i', f, '-ac', '1', '-ar', '11025', '-f', 's16le', '-'], { maxBuffer: 1e8 });
    const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1), n = 551, e = [];
    for (let i = 0; i + n < x.length; i += n) { let s = 0; for (let k = 0; k < n; k++) s += (x[i + k] / 32768) ** 2; e.push(Math.sqrt(s / n)); }   // one value every 50 ms
    const db = (v) => Math.round(20 * Math.log10(v + 1e-6)), avg = (a) => a.reduce((p, q) => p + q, 0) / (a.length || 1);
    const on = e.map((v, i) => Math.max(0, v - (e[i - 1] ?? 0))), m = avg(on); let best = [0, 0];
    for (let bpm = 60; bpm <= 180; bpm += 2) { const lag = 1200 / bpm; let s = 0; for (let i = 0; i + lag + 1 < on.length; i++) { const a = Math.floor(i + lag), w = i + lag - a; s += (on[i] - m) * ((1 - w) * on[a] + w * on[a + 1] - m); } if (s > best[1]) best = [bpm, s]; }
    let zc = 0; for (let i = 1; i < x.length; i++) if ((x[i] ^ x[i - 1]) < 0) zc++;
    return { starts_at: +(Math.max(0, e.findIndex((v) => v > 0.02)) * 0.05).toFixed(1), db_0_3s: db(avg(e.slice(0, 60))), db_3_10s: db(avg(e.slice(60))), bpm: best[0], busy: +(on.filter((v) => v > m * 4).length / (e.length * 0.05)).toFixed(1), bright: Math.round(zc / (x.length / 11025) / 2) };
  } catch (err) { return { measure: String(err.message).slice(0, 60) }; }
}
const jobs = process.argv.length > 2 ? process.argv.slice(2).map((q) => ['music', q]) : [['music', ''], ['original_sound', '']], out = [];
for (const [type, q] of jobs) {
  if (q.startsWith('id:')) {
    try {
      const a = await get(q.slice(3), { user_id: ig, fields: 'title,display_artist,duration_in_ms,download_url' }), f = join(dir, 'b');
      writeFileSync(f, Buffer.from(await (await fetch(a.download_url)).arrayBuffer()));
      const p = execFileSync('ffmpeg', ['-v', 'error', '-t', '11', '-i', f, '-ac', '1', '-ar', '11025', '-f', 's16le', '-'], { maxBuffer: 1e8 }), x = new Int16Array(p.buffer, p.byteOffset, p.length >> 1), L = [];
      for (let i = 0; i + 2205 <= x.length; i += 2205) { let s = 0; for (let k = 0; k < 2205; k++) s += (x[i + k] / 32768) ** 2; L.push(Math.round(10 * Math.log10(s / 2205 + 1e-9))); }
      console.log(`== ${a.title || q}: dB every 0.2 s`); for (let s = 0; s * 5 < L.length; s++) console.log(`== ${String(s).padStart(2)}s ${L.slice(s * 5, s * 5 + 5).join(' ')}`);
    } catch (e) { console.log('ERROR', q, e.message); }
    continue;
  }
  console.log(`\n== ${type} ${q || 'trending'}`);
  try {
    const r = await get('ig_audio', { audio_type: type, user_id: ig, ...(q ? { search_query: q } : {}) });
    if (!(r.audio || r.data)?.length) console.log('empty answer:', JSON.stringify(r).slice(0, 600));
    for (const a of (r.audio || r.data || []).slice(0, 25)) {
      const m = await measure(a.download_url), x = { id: a.audio_id, type, q, title: a.title, artist: a.display_artist || (a.ig_username && '@' + a.ig_username), sec: Math.round((a.duration_in_ms || 0) / 1000), ...m };
      out.push(x); console.log(JSON.stringify(x));
    }
  } catch (err) { console.log('ERROR', err.message); }
}
rmSync(dir, { recursive: true, force: true }); writeFileSync('audio.json', JSON.stringify(out, null, 1));
