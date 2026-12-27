// Strong picture models through Vercel's AI Gateway, inside its free monthly credit. Runs on GitHub (ai-image-pro.yml), never prints the key.
// Makes what is asked for in clients/doksanland/ai.json under "pro" and is not on the branch ai-images yet: <id>-<model short name>.jpg
// An entry may carry `size` ("3072x1280") and `aspect` ("21:9") for a wide picture that is cut into the slides of one carousel (flux and kling can, mai can't).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const KEY = process.env.AI_GATEWAY_API_KEY, OUT = process.argv[2] || 'new', MAX = 8;   // at most 8 pictures a run
const FREE = { mai: 'microsoft/mai-image-2.7', kling: 'klingai/kling-image-4.0', seedream: 'bytedance/seedream-5.0-pro', flux: 'bfl/flux-2-max', grok: 'spacexai/grok-imagine-image', recraft: 'recraft/recraft-v4.1' };   // only models that the free credit covers
const have = new Set((fs.existsSync('have.txt') ? fs.readFileSync('have.txt', 'utf8') : '').split('\n'));
const list = (JSON.parse(fs.readFileSync('clients/doksanland/ai.json', 'utf8')).pro || []).flatMap((i) => i.models.map((m) => ({ ...i, m }))).filter((x) => /^[a-z0-9-]+$/.test(x.id) && FREE[x.m] && !have.has(`${x.id}-${x.m}.jpg`)).slice(0, MAX);
console.log(`${list.length} pictures to make`);
if (!list.length) process.exit(0);
if (!KEY) { console.log('The secret AI_GATEWAY_API_KEY is not set yet: nothing made.'); process.exit(0); }
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
for (const x of list) {
  const call = async (extra) => { const r = await fetch('https://ai-gateway.vercel.sh/v1/images/generations', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: FREE[x.m], prompt: x.prompt, n: 1, response_format: 'b64_json', ...extra }) }); return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) }; };
  let r;
  for (const extra of x.size || x.aspect ? [x.size && { size: x.size }, x.aspect && { aspect_ratio: x.aspect }].filter(Boolean) : [{ size: '1024x1280' }, { aspect_ratio: '4:5' }, { size: '1024x1536' }, {}]) { r = await call(extra); if (r.ok || ![400, 422].includes(r.status)) break; }
  if (r.status === 429) { await new Promise((f) => setTimeout(f, 65e3)); r = await call({}); }
  const d = r.j.data?.[0], b = d?.b64_json ? Buffer.from(d.b64_json, 'base64') : d?.url ? Buffer.from(await (await fetch(d.url)).arrayBuffer()) : null;
  if (!r.ok || !b) { bad++; console.log(`FAILED ${x.id} ${x.m}: ${r.status} ${String(r.j.error?.message || r.j.error || 'no picture').slice(0, 300)}`); continue; }
  const t = `${OUT}/raw`, f = `${OUT}/${x.id}-${x.m}.jpg`; fs.writeFileSync(t, b);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', t, '-frames:v', '1', '-q:v', '2', f]); fs.unlinkSync(t);
  console.log(`made ${x.id}-${x.m}.jpg ${execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f]).toString().trim()} cost ${r.j.providerMetadata?.gateway?.cost ?? 'not given'}`);
}
if (bad && bad === list.length) process.exitCode = 1;
