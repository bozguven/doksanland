// Renders the visuals in clients/<client>/visuals.json to out/<client>/ (PNG, plus JPG for Instagram).
//   node render.mjs [client] [visual-id ...]
// An entry with "look" uses templates/looks.html (the other looks, clients/doksanland/styles.json).
// An entry with "photo" uses templates/photo.html (real photo); an entry with "kind" uses templates/card.html (charts, lists).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { plain } from './tools/publish/ours.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const client = process.argv[2] || 'doksanland';
const only = new Set(process.argv.slice(3));
const read = (f) => JSON.parse(readFileSync(resolve(here, 'clients', client, f), 'utf8'));
const photos = read('photos.json').photos;
const clips = read('clips.json').clips;
const visuals = read('visuals.json').filter((v) => only.size === 0 || only.has(v.id));
const outDir = resolve(here, 'out', client);
mkdirSync(outDir, { recursive: true });

// a file of the private draft release "inbox", or null
let files;
function inbox(name) {
  const gh = (...x) => execFileSync('gh', ['api', ...x], { maxBuffer: 5e8 }), R = 'repos/bozguven/doksanland/releases';
  if (!files) {
    const box = JSON.parse(gh(`${R}?per_page=30`)).find((x) => x.draft && x.name === 'inbox'); files = [];
    for (let k = 1; box && k < 20; k++) { const l = JSON.parse(gh(`${R}/${box.id}/assets?per_page=100&page=${k}`)); files.push(...l); if (l.length < 100) break; }
  }
  const id = files.find((x) => x.name === name)?.id;
  return id ? gh('-H', 'Accept: application/octet-stream', `${R}/assets/${id}`) : null;
}

export function photoUrl(key) {
  const p = photos[key];
  if (!p) throw new Error(`photo "${key}" is not in photos.json: every photo needs a source and a licence`);
  if (!p.license) throw new Error(`photo "${key}" has no licence`);
  if (p.removed) throw new Error(`photo "${key}": the owner does not want it`);
  // somebody else's photo (share rule, viral-video.md): waits in the private draft release "inbox"
  if (p.source === 'shared' && p.file) {
    const f = resolve(here, 'out/share', p.file);
    if (!existsSync(f)) {
      mkdirSync(dirname(f), { recursive: true });
      const got = inbox(p.file);
      if (got) writeFileSync(f, got);
      else if (p.still) {   // a still out of a clip that waits in the inbox: { "clip": "clip-x.mp4", "at": 25.33, "crop": "720:900:0:120" }
        const c = resolve(here, 'out/share', p.still.clip);
        if (!existsSync(c)) { const clip = inbox(p.still.clip); if (!clip) throw new Error(`${p.still.clip} is not in the inbox: run the workflow viral first`); writeFileSync(c, clip); }
        execFileSync('ffmpeg', ['-y', '-v', 'error', ...(p.still.at ? ['-ss', String(p.still.at)] : []), '-i', c, '-frames:v', '1', ...(p.still.crop ? ['-vf', `crop=${p.still.crop}`] : []), '-q:v', '1', f]);
        if (!existsSync(f)) throw new Error(`no picture at ${p.still.at} s of ${p.still.clip}`);
      } else throw new Error(`${p.file} is not in the inbox: run the workflow viral first`);
    }
    return pathToFileURL(f).href;
  }
  if (p.file) return pathToFileURL(resolve(here, p.file)).href;
  // our own AI pictures: from the copy of the branch ai-images in out/ai (GitHub refuses to serve them to its own machines now and then)
  const own = resolve(here, 'out/ai', (p.url || '').split('/').pop());
  if (p.source === 'ai' && existsSync(own)) return pathToFileURL(own).href;
  const seen = resolve(here, 'out/look', `p${p.id}.jpg`); if (process.env.DRAFT && existsSync(seen)) return pathToFileURL(seen).href;   // DRAFT=1: small copies from the branch clip-look, only to look at a layout
  return process.env.PHOTO_PLACEHOLDER || p.url;
}

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let failed = 0;
// Photo quality (Bertuğ, 2 Jan 2027): how many times each photo is stretched on the card. Over SMALL it shows as blocks on a phone.
const SMALL = 1.25, stretched = {};
for (const v of visuals) {
  const height = v.format === 'story' ? 1920 : 1350;
  const page = await browser.newPage({ viewport: { width: 1080, height }, deviceScaleFactor: 1 });
  try {
    if (v.clip && !clips[v.clip]?.license) throw new Error(`clip "${v.clip}" has no licence in clips.json`);
    for (const k of Object.keys(v)) if (typeof v[k] === 'string') v[k] = plain(v[k]); // no hats on letters
    for (const k of ['marks', 'cells']) for (const x of v[k] || []) for (const q of ['t', 'name']) if (x[q]) x[q] = plain(x[q]);
    const card = v.photo ? { ...v, photo_url: photoUrl(v.photo), ...(v.photo2 && { photo2_url: photoUrl(v.photo2) }) } : v.cells ? { ...v, cells: v.cells.map((x) => ({ ...x, photo_url: photoUrl(x.photo) })) } : v.clip ? { ...v, layer: 'text' } : v;
    await page.addInitScript((c) => { window.CARD = c; }, card);
    await page.goto(pathToFileURL(resolve(here, 'templates', v.look ? 'looks.html' : v.chat ? 'chat.html' : v.photo || v.clip ? 'photo.html' : 'card.html')).href);
    await page.waitForSelector('body[data-ready]', { timeout: 45000, state: 'attached' });
    const ok = await page.evaluate(() => document.body.dataset.ready); if (ok !== '1') throw new Error(ok === 'too long' ? 'the text runs off the paper: shorten it' : 'photo did not load');
    const times = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('img')].filter((i) => i.naturalWidth && i.offsetWidth && getComputedStyle(i).objectFit === 'cover').map((i) => {
      const cut = /inset\(([^)]*)\)/.exec(getComputedStyle(i).objectViewBox || ''), [t, r = t, b = t, l = r] = (cut ? cut[1].split(' ') : [0]).map((x) => parseFloat(x) / 100);
      return Math.max(i.offsetWidth / (i.naturalWidth * (1 - l - r)), i.offsetHeight / (i.naturalHeight * (1 - t - b))) * (i.getBoundingClientRect().width / i.offsetWidth); })));
    if (times > SMALL) { stretched[v.id] = +times.toFixed(2); console.warn(`SMALL PHOTO ${v.id}: stretched ${times.toFixed(2)} times. Find a bigger file (brief, "Picture quality")`); }
    const el = page.locator('.card');
    await el.screenshot({ path: resolve(outDir, `${v.id}.png`), omitBackground: !!v.clip || v.layer === 'text' || !!v.transparent });
    if (!v.layer && !v.clip) await el.screenshot({ path: resolve(outDir, `${v.id}.jpg`), type: 'jpeg', quality: 93 });
    console.log('rendered', v.id);
  } catch (e) { failed++; console.error('FAILED', v.id, e.message); }
  await page.close();
}
await browser.close();
writeFileSync(resolve(outDir, 'quality.json'), JSON.stringify(stretched));
if (failed) process.exitCode = 1;
