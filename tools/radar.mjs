// News radar. Runs on GitHub every 5 minutes (radar.yml), costs nothing, uses no AI, never posts.
// Reads public RSS feeds, drops what is off-limits, groups the same story across sources, writes radar.json (branch "radar").
// A headline here is a lead, never a source: the news desk opens the original.
// When something is hot it wakes the news desk, at most 4 times a day, through a GitHub release (radar.yml).
import { writeFileSync, appendFileSync, existsSync, readFileSync } from 'node:fs';
const FEEDS = [
  ['trends', 'https://trends.google.com/trending/rss?geo=TR'],
  ['onedio-goygoy', 'https://onedio.com/Publisher/publisher-goygoy.rss'],
  ['onedio-tv', 'https://onedio.com/Publisher/publisher-tv.rss'],
  ['listelist', 'https://listelist.com/feed/'],
  ['webtekno', 'http://feeds.feedburner.com/webteknocom'],
  ['knowyourmeme', 'https://knowyourmeme.com/newsfeed.rss'],
  ['bigumigu', 'https://bigumigu.com/feed/'],
  ['shiftdelete', 'https://shiftdelete.net/feed'],
  ['webrazzi', 'https://webrazzi.com/feed/'],
  ['upi-odd', 'https://rss.upi.com/news/odd_news.rss'],
  ['goodnews', 'https://www.goodnewsnetwork.org/feed/'],
];
const TECH = new Set(['webtekno', 'shiftdelete', 'webrazzi']); // three tech sites with the same phone rumour are one voice
const HOT_SEARCHES = 2000, MAX_WAKES = 4, GAP_MIN = 90;
// The brief's off-limits list plus what never suits us. Beginnings of words; "=word" means exactly that word.
const OFF = ('siyas seçim parti =chp =akp =mhp =dem erdoğan imamoğlu bakan cumhurbaş milletvek meclis belediye trump putin netanyahu israil gazze filistin ukrayna rusya ' +
  'savaş asker şehit terör bomba saldırı silah =öldü =ölü öldür ölüm =vefat vefat hayatını cenaze cinayet intihar tecavüz taciz istismar gözaltı tutuk =dava davası mahkeme hapis =kaza kazası kazada ' +
  'deprem yangın =sel patlama =zam zammı enflasyon dolar =euro altın faiz borsa bitcoin kripto maaş asgari emekli kredi vergi fiyat indirim kampanya ekonomi kriz =tl ' +
  '=din namaz =cami camii kuran diyanet =hac umre kilise =papa =bira birası şarap =rakı viski alkol =seks cinsel porno çıplak kumar bahis iddaa ifşa boşan aldat ' +
  'piyango =loto çekiliş burç =maç maçı şifresiz ' +
  'election president minister =war killed dead death murder shooting arrest lawsuit rape abuse nsfw porn =sex church =pope').split(' ');
const words = (s) => s.toLocaleLowerCase('tr').replace(/['’]\S*/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const off = (s) => words(s).some((w) => OFF.some((o) => o[0] === '=' ? w === o.slice(1) : w.startsWith(o)));
const STOP = new Set('bir için çok daha gibi kadar olan oldu neden nasıl yeni with from this that what your have'.split(' '));
const keys = (s) => new Set(words(s).filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 6)));
const un = (s = '') => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&(apos|rsquo|lsquo);/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tag = (x, t) => un(x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`))?.[1]);
const num = (s) => parseInt((s || '0').replace(/\D/g, ''), 10) || 0;

const now = Date.now(), items = [], health = {};
await Promise.all(FEEDS.map(async ([src, url]) => {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'doksanland-radar (github.com/bozguven/doksanland)' } });
    const list = (await r.text()).match(/<item[\s>][\s\S]*?<\/item>/g) || [];
    let kept = 0;
    for (const x of list) {
      const title = tag(x, 'title'), at = Date.parse(tag(x, 'pubDate')) || now;
      const news = [...x.matchAll(/<ht:news_item_title>([\s\S]*?)<\/ht:news_item_title>/g)].map((m) => un(m[1]));
      if (!title || now - at > 24 * 36e5 || off([title, ...news].join(' '))) continue;
      kept++;
      items.push({ src, title: title.slice(0, 160), about: news[0]?.slice(0, 160), link: tag(x, 'ht:news_item_url') || tag(x, 'link'), at: new Date(at).toISOString(), searches: num(tag(x, 'ht:approx_traffic')) || undefined });
    }
    health[src] = r.ok ? `${kept} of ${list.length}` : `HTTP ${r.status}`;
  } catch (e) { health[src] = `failed: ${e.cause?.code || e.name}`; }
}));
const old = existsSync('radar-old.json') ? JSON.parse(readFileSync('radar-old.json', 'utf8')) : {};
// Topics on X in Türkiye: one public page, read at most every 30 minutes. A topic that Google searches too is two voices.
let x = old.x || { at: 0, topics: [] };
if (now - x.at > 29 * 6e4) try {
  const r = await fetch('https://trends24.in/turkey/', { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'doksanland-radar (github.com/bozguven/doksanland)' } }), h = await r.text();
  const L = h.match(/<ol[^>]*trend-card__list[^>]*>[\s\S]*?<\/ol>/)?.[0] || '', all = [...L.matchAll(/<a[^>]*>([^<]+)<\/a>/g)].map((m) => un(m[1]));
  health.x = r.ok ? `${all.length} topics` : `HTTP ${r.status}`; if (all.length) x = { at: now, topics: all.filter((t) => !off(t.replace(/#/g, ''))) };
} catch (e) { health.x = `failed: ${e.cause?.code || e.name}`; } else health.x = `${x.topics.length} topics, ${Math.round((now - x.at) / 6e4)} min old`;
const flat = (s) => words(s.replace(/#/g, '')).join('');
for (const i of [...items]) if (i.src === 'trends' && x.topics.some((t) => flat(t) === flat(i.title))) items.push({ ...i, src: 'x' });
const groups = [];
for (const i of items) {
  const k = keys(`${i.title} ${i.about || ''}`);
  const g = groups.find((g) => g.some((j) => j.title === i.title || [...k].filter((w) => j.k.has(w)).length >= 3));
  g ? g.push({ ...i, k }) : groups.push([{ ...i, k }]);
}
const leads = groups.map((g) => {
  const { k, ...top } = g[0], sources = [...new Set(g.map((i) => i.src))], searches = Math.max(...g.map((i) => i.searches || 0));
  return { ...top, sources, searches, hot: searches >= HOT_SEARCHES || new Set(sources.map((x) => TECH.has(x) ? 'tech' : x.split('-')[0])).size >= 2, also: g.slice(1, 4).map((i) => `${i.src}: ${i.title}`) };
}).sort((a, b) => b.hot - a.hot || b.sources.length - a.sources.length || b.searches - a.searches || b.at.localeCompare(a.at)).slice(0, 60);

// Wake the news desk? Only for a hot lead it has not been told about, by day in Türkiye, with room between two wakes.
const told = new Set(old.told || []), ist = new Date(now + 3 * 36e5), day = ist.toISOString().slice(0, 10), min = ist.getUTCHours() * 60 + ist.getUTCMinutes();
let wakes = (old.wakes || []).filter((w) => now - Date.parse(w) < 48 * 36e5);
const fresh = leads.filter((l) => l.hot && !told.has(l.title));
const today = wakes.filter((w) => new Date(Date.parse(w) + 3 * 36e5).toISOString().slice(0, 10) === day).length;
const why = !fresh.length ? 'nothing new and hot' : min < 450 || min > 1410 ? 'night in Türkiye' : today >= MAX_WAKES ? `${MAX_WAKES} wakes today already`
  : wakes.length && now - Date.parse(wakes.at(-1)) < GAP_MIN * 6e4 ? 'woken a short while ago' : '';
if (!why) {
  // radar.yml turns this into a release "news-..." and that release starts the Claude task "Doksanland gündem alarmı". No key anywhere.
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'wake=true\n');
  console.log(`Waking the news desk for: ${fresh.map((l) => l.title).join(' | ')}`); wakes.push(new Date(now).toISOString()); for (const l of fresh) told.add(l.title);
} else console.log(`News desk not woken: ${why}`);
writeFileSync('radar.json', JSON.stringify({ at: new Date(now).toISOString(), health, wakes, told: [...told].slice(-200), x, leads }, null, 1));
console.log(JSON.stringify(health)); for (const l of leads.slice(0, 30)) console.log(l.hot ? 'HOT' : '   ', l.searches || '', l.sources.join('+'), '|', l.title, l.about ? `(${l.about})` : '');
