// The big stories of the last 36 hours (radar.json, `big`) and what we decided about each. Bertuğ, 29 Dec 2026: Arda Güler won two awards and our page said nothing; nobody had even written down a no.
//   git fetch -q origin radar && node tools/news.mjs                      what is big, and what still needs a decision
//   node tools/news.mjs yes "<words of the headline>" "<why>" [post id]   we make it
//   node tools/news.mjs no  "<words of the headline>" "<why>"             we don't, with an honest reason
// `pride` = somebody from Türkiye won something. A no to it needs a reason that Bertuğ would accept.
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const F = 'clients/doksanland/news-log.json', log = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : [];
const w = (s) => new Set(String(s).toLocaleLowerCase('tr').replace(/['’]\S*/g, '').split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 3).map((x) => x.slice(0, 6)));
export const same = (a, b) => { const k = w(a), n = [...w(b)].filter((x) => k.has(x)).length; return n >= Math.min(3, w(b).size, k.size); };
export const bigNews = () => { let r; try { r = JSON.parse(execSync('git show origin/radar:radar.json', { encoding: 'utf8', maxBuffer: 5e7 })); } catch { return []; } return (r.big || []).map((b) => ({ ...b, said: log.find((l) => same(`${b.title} ${b.also}`, l.title)) })); };
if (process.argv[1]?.endsWith('news.mjs')) {
  const [v, words, why, post] = process.argv.slice(2), all = bigNews();
  if (v === 'yes' || v === 'no') {
    if (!words || !why || why.length < 12) throw new Error('news.mjs yes|no "<words of the headline>" "<why, a real reason>" [post id]');
    const b = all.find((x) => [...w(words)].every((k) => w(`${x.title} ${x.also}`).has(k))); if (!b) console.log('not on the list of the radar, noted anyway');
    log.unshift({ at: new Date().toISOString(), title: b?.title || words, verdict: v, why, ...(post ? { post } : {}) }); fs.writeFileSync(F, JSON.stringify(log.slice(0, 120), null, 1) + '\n');
  }
  for (const b of bigNews()) { const s = log.find((l) => same(`${b.title} ${b.also}`, l.title)); console.log(`${s ? s.verdict.toUpperCase().padEnd(6) : 'DECIDE'} ${b.pride ? '★ ' : '  '}${b.voices} voices, ${Math.round((Date.now() - Date.parse(b.first)) / 36e5)} h | ${b.title}${s ? ` → ${s.why}` : ''}`); }
}
