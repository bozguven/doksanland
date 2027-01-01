// News radar. Runs on GitHub every 5 minutes (radar.yml), costs nothing, uses no AI, never posts.
// Reads public RSS feeds, drops what is off-limits, groups the same story across sources, writes radar.json (branch "radar").
// A headline here is a lead, never a source: the news desk opens the original.
// When something is hot it wakes the editor on duty (news and trends together) through a GitHub release (radar.yml). At most 3 times a day (one more for a real win), never shortly before a shift: the shift sees the same list (economy.md, 1 Jan 2027).
// Every wake is written down with its reason (wake_log): the control room shows it.
import { writeFileSync, appendFileSync, existsSync, readFileSync } from 'node:fs'; import { about } from './topics.mjs'; import { same } from './news.mjs';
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
  // What the big Turkish news and sport desks put on top (29 Dec 2026: until then not one of them was here, so Arda Güler's two awards were invisible to us)
  ['gnews', 'https://news.google.com/rss?hl=tr&gl=TR&ceid=TR:tr'], ['gnews-spor', 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=tr&gl=TR&ceid=TR:tr'], ['gnews-magazin', 'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=tr&gl=TR&ceid=TR:tr'],
  ['trt', 'https://www.trthaber.com/manset_articles.rss'], ['trt-spor', 'https://www.trthaber.com/spor_articles.rss'],
  ['hurriyet', 'https://www.hurriyet.com.tr/rss/anasayfa'], ['hurriyet-spor', 'https://www.hurriyet.com.tr/rss/spor'], ['hurriyet-magazin', 'https://www.hurriyet.com.tr/rss/magazin'],
  ['sabah', 'https://www.sabah.com.tr/rss/anasayfa.xml'], ['sabah-spor', 'https://www.sabah.com.tr/rss/spor.xml'], ['sabah-magazin', 'https://www.sabah.com.tr/rss/magazin.xml'],
  ['aspor', 'https://www.aspor.com.tr/rss/anasayfa.xml'], ['fotomac', 'https://www.fotomac.com.tr/rss/anasayfa.xml'], ['haberturk', 'https://www.haberturk.com/rss'], ['haberturk-spor', 'https://www.haberturk.com/rss/spor.xml'],
  ['cnnturk', 'https://www.cnnturk.com/feed/rss/all/news'], ['cnnturk-spor', 'https://www.cnnturk.com/feed/rss/spor/news'], ['milliyet', 'https://www.milliyet.com.tr/rss/rssnew/gundemrss.xml'],
];
// Good news the whole country shares: somebody or something from Türkiye wins, breaks a record, is the first. These words make a headline one we must decide on, and "maç" or "altın" in it is no reason to drop it.
const PRIDE = /ödül|şampiyon|rekor|madalya|dünya (birinci|ikinci|üçüncü|liste)|dünyanın en|(yılın|sezonun|ayın|haftanın) (\S+ )?(gol|oyuncu|futbolcu|sporcu|genç|film|isim|takım|antrenör)|ilk türk|tarihe geç|tarih yaz|oscar|grammy|emmy|eurovision|a milli|filenin sultan|final(e|ist|de)|büyük gurur|gururumuz/iu;
const TECH = new Set(['webtekno', 'shiftdelete', 'webrazzi']); // three tech sites with the same phone rumour are one voice
const HOT_SEARCHES = 20000, HUGE_SEARCHES = 50000, MAX_WAKES = 3, GAP_MIN = 120;
const share = (min) => (min < 13 * 60 ? 1 : min < 18 * 60 ? 2 : MAX_WAKES); // wakes allowed until this minute of the day in Türkiye
// A change of club, a rumour, a coach who comes or goes: stays on the list of big stories and gets its yes or no in the next shift, but wakes nobody (on 1 Jan 2027 eight wakes were used by 12:30, nearly all for transfers)
const CLUB = /transfer|geliş saati|teklif|anlaş|talip|imza|bonservis|ayrıl|başına geç|teknik direktör|başantrenör|golcü|orta saha|kadro|antrenman|basın toplantı/iu;
// Searches that are only a service (weather, results, shops, what day is it) or not in our alphabet: no story, never a reason to wake anybody.
const DULL = /[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F\s]|hava durumu|\bhava\b|weather|namaz|ezan|ne günü|hangi gün|saat kaç|okullar tatil|sonuç|sorgula|giriş|puan durumu|canlı|izle\b|\bkaç\b|bilet|\bstore\b|\bburcu|nöbetçi|eczane|kargo|e-?devlet|\bvs\b|kurtuluşu/iu;
// The brief's off-limits list plus what never suits us. Beginnings of words; "=word" means exactly that word.
const OFF = ('siyas seçim parti =chp =akp =mhp =dem erdoğan imamoğlu bakan cumhurbaş milletvek meclis belediye trump putin netanyahu israil gazze filistin ukrayna rusya ' +
  'savaş asker şehit terör bomba saldırı silah =öldü =ölü öldür ölüm =vefat vefat hayatını cenaze cinayet intihar tecavüz taciz istismar gözaltı tutuk =dava davası mahkeme hapis =kaza kazası kazada ' +
  'deprem yangın =sel =çöktü =çöken =çökme çökmüş yaralı enkaz patlama =zam zammı enflasyon dolar =euro altın faiz borsa bitcoin kripto maaş asgari emekli kredi vergi fiyat indirim kampanya ekonomi kriz =tl ' +
  '=din namaz =cami camii kuran diyanet =hac umre kilise =papa =bira birası şarap =rakı viski alkol =seks cinsel porno çıplak kumar bahis iddaa ifşa boşan aldat ' +
  'piyango =loto çekiliş burç =maç maçı şifresiz ' +
  'election president minister =war killed dead death murder shooting arrest lawsuit rape abuse nsfw porn =sex church =pope').split(' ');
const words = (s) => s.toLocaleLowerCase('tr').replace(/['’]\S*/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// Transfer talk, match schedules and quarrels fill the sport pages every day: no story for us
const GOSSIP = /transfer|ultimatom|ayrıldı|imza|sözleşme|konuk olacak|konuk edecek|muhtemel|iddia|yanıt|teklif|kadro|hakem|pfdk|sakatl|ligden çek|deplasman/iu;
const SOFT = /^(maç|maçı|altın|=maç)/; // a match or a gold medal inside good news is fine
const off = (s) => words(s).some((w) => !(SOFT.test(w) && PRIDE.test(s) && !/gram|ons|çeyrek|fiyat/iu.test(s)) && OFF.some((o) => o[0] === '=' ? w === o.slice(1) : w.startsWith(o)));
const STOP = new Set('bir için çok daha gibi kadar olan oldu neden nasıl yeni with from this that what your have'.split(' '));
const keys = (s) => new Set(words(s).filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 6)));
const un = (s = '') => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&(apos|rsquo|lsquo);/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tag = (x, t) => un(x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`))?.[1]);
const num = (s) => parseInt((s || '0').replace(/\D/g, ''), 10) || 0;

const now = Date.now(), items = [], dropped = [], health = {};
await Promise.all(FEEDS.map(async ([src, url]) => {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'doksanland-radar (github.com/bozguven/doksanland)' } });
    const list = (await r.text()).match(/<item[\s>][\s\S]*?<\/item>/g) || [];
    let kept = 0;
    for (const x of list) {
      const title = tag(x, 'title'), at = Date.parse(tag(x, 'pubDate')) || now;
      const news = [...x.matchAll(/<ht:news_item_title>([\s\S]*?)<\/ht:news_item_title>/g)].map((m) => un(m[1]));
      if (!title || now - at > 24 * 36e5) continue;
      if (off([title, ...news].join(' '))) { dropped.push({ src, title: title.slice(0, 160), about: news[0]?.slice(0, 160), searches: num(tag(x, 'ht:approx_traffic')) }); continue; }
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
  const r = await fetch('https://getdaytrends.com/turkey/', { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'doksanland-radar (github.com/bozguven/doksanland)' } }), h = await r.text();
  const all = [...new Set([...h.matchAll(/<a[^>]*href="\/turkey\/trend\/[^"]*"[^>]*>([^<]+)<\/a>/g)].map((m) => un(m[1])))].slice(0, 40);
  health.x = r.ok ? `${all.length} topics` : `HTTP ${r.status}`; if (all.length) x = { at: now, topics: all.filter((t) => !off(t.replace(/#/g, ''))) };
} catch (e) { health.x = `failed: ${e.cause?.code || e.name}`; } else health.x = `${x.topics.length} topics, ${Math.round((now - x.at) / 6e4)} min old`;
const flat = (s) => words(s.replace(/#/g, '')).join('');
// A name that X talks about and that stands in a headline: X is a second voice for that headline
for (const i of [...items]) if (i.src !== 'trends' && x.topics.some((t) => flat(t).length > 6 && flat(i.title).includes(flat(t)))) items.push({ ...i, src: 'x' });
for (const i of [...items]) if (i.src === 'trends' && x.topics.some((t) => flat(t) === flat(i.title))) items.push({ ...i, src: 'x' });
const groups = [];
for (const i of items) {
  const k = keys(`${i.title} ${i.about || ''}`);
  const g = groups.find((g) => g.some((j) => j.title === i.title || [...k].filter((w) => j.k.has(w)).length >= 3));
  g ? g.push({ ...i, k }) : groups.push([{ ...i, k }]);
}
// Already ours: what stands in the calendar of the last three days or later wakes nobody again.
const ours = (() => { try { return JSON.parse(readFileSync('clients/doksanland/campaign.json', 'utf8')).items.filter((i) => Date.parse(i.date) > now - 3 * 864e5).map((i) => keys(`${i.title} ${i.caption_tr || ''}`)); } catch { return []; } })();
const known = (s, n = 2) => { const k = [...keys(s)]; return ours.some((o) => k.filter((w) => o.has(w)).length >= n); };
const leads = groups.map((g) => {
  const { k, ...top } = g[0], sources = [...new Set(g.map((i) => i.src))], searches = Math.max(...g.map((i) => i.searches || 0));
  const v = new Set(sources.map((x) => TECH.has(x) ? 'tech' : x.split('-')[0])).size, text = `${top.title} ${top.about || ''}`, pride = v >= 3 && PRIDE.test(g.map((i) => i.title).join(' '));
  if (pride || (v >= 4 && !GOSSIP.test(text))) return { ...top, sources, searches, voices: v, pride, big: true, hot: !known(text, 3) && (pride || v >= 5), huge: pride, also: g.slice(1, 4).map((i) => `${i.src}: ${i.title}`) };
  return { ...top, sources, searches, voices: v, hot: !DULL.test(top.title) && !known(`${top.title} ${top.about || ''}`) && (searches >= HOT_SEARCHES || v >= 3 && !(searches && searches < 1000)), huge: searches >= HUGE_SEARCHES, also: g.slice(1, 4).map((i) => `${i.src}: ${i.title}`) };
}).sort((a, b) => !!b.pride - !!a.pride || b.hot - a.hot || b.sources.length - a.sources.length || b.searches - a.searches || b.at.localeCompare(a.at)).slice(0, 60);

// A post of a page like ours that explodes today is a lead too (tools/trends.mjs; only the page and the link are written here, never its text).
if (existsSync('trends-in.json')) try {
  for (const r of JSON.parse(readFileSync('trends-in.json', 'utf8')).rising.filter((r) => r.days < 0.5 && r.times_normal >= 6 && (r.likes || 0) >= 5000).slice(0, 3))
    leads.unshift({ src: 'instagram', title: `A post of @${r.page} runs ${Math.round(r.times_normal)} times above normal`, link: r.link, at: new Date(now - r.days * 864e5).toISOString(), sources: ['instagram'], searches: 0, hot: true, also: [] });
} catch {}

// The trend reader stood still from 28 to 29 Dec 2026 and nobody noticed: older than three hours wakes the desk
if (existsSync('trends-in.json')) try { const t = JSON.parse(readFileSync('trends-in.json', 'utf8')).at; health['trend reader'] = `${Math.round((now - Date.parse(t)) / 6e4)} min old`; if (now - Date.parse(t) > 3 * 36e5) leads.unshift({ src: 'broken', title: `Our trend reader stands still since ${t.slice(0, 16)}: repair trends.yml`, mark: `broken:trends:${t.slice(0, 10)}`, at: new Date(now).toISOString(), sources: ['broken'], searches: 0, hot: true, also: [] }); } catch {}

// Today first: does today's talk fit a post that waits for a later day? Then the editor may pull it forward (campaign.mjs move). `fits`
// And the other way round: a sad or off-limits headline about the subject of a post of the next two days. Then the editor looks whether it still fits. `clashes`
const cal = (() => { try { return JSON.parse(readFileSync('clients/doksanland/campaign.json', 'utf8')).items.filter((i) => i.subjects?.length && i.format !== 'story' && ['approved', 'ready', 'draft'].includes(i.status)); } catch { return []; } })();
const voices = (l) => new Set(l.map((i) => TECH.has(i.src) ? 'tech' : i.src.split('-')[0])).size, trDay = (n = 0) => new Date(now + 3 * 36e5 + n * 864e5).toISOString().slice(0, 10);
const against = (list, i) => { const m = list.filter((l) => about(i.subjects.filter((s) => !/^=?\d+$/.test(s)), `${l.title} ${l.about || ''}`)); return m.length ? { id: i.id, date: i.date, post: i.title, strong: Math.max(...m.map((l) => l.searches || 0)) >= 1000 || voices(m) >= 4, why: [...new Set(m.map((l) => l.title))].slice(0, 3) } : null; };
const talk = [...items, ...x.topics.map((t) => ({ src: 'x', title: t.replace(/#/g, '') }))];
const fits = cal.filter((i) => !i.fixed && i.date > trDay()).map((i) => against(talk, i)).filter(Boolean), clashes = cal.filter((i) => i.date >= trDay() && i.date <= trDay(2)).map((i) => against(dropped, i)).filter(Boolean);
for (const [k, L] of [['fit', fits], ['clash', clashes]]) for (const f of L.filter((f) => f.strong)) leads.unshift({ src: k, title: k === 'fit' ? `Our post ${f.id} (${f.date}) fits today: ${f.why[0]}` : `Look at our post ${f.id} (${f.date}) again: ${f.why[0]}`, mark: `${k}:${f.id}:${trDay()}`, at: new Date(now).toISOString(), sources: [k], searches: 0, hot: true, also: f.why.slice(1) });

// Wake the news desk? Only for a hot lead it has not been told about, by day in Türkiye, with room between two wakes.
const told = new Set(old.told || []), ist = new Date(now + 3 * 36e5), day = ist.toISOString().slice(0, 10), min = ist.getUTCHours() * 60 + ist.getUTCMinutes();
let wake_log = (old.wake_log || []).slice(-20), wakes = (old.wakes || []).filter((w) => now - Date.parse(w) < 48 * 36e5);
// What a shift has already answered with a yes or a no (news-log.json) wakes nobody
const verdicts = (() => { try { return JSON.parse(readFileSync('clients/doksanland/news-log.json', 'utf8')); } catch { return []; } })();
const mark = (l) => l.mark || (l.src === 'instagram' ? l.link : l.title), win = (l) => l.huge && (!l.pride || PRIDE.test(l.title) && !CLUB.test(l.title)), decided = (l) => verdicts.some((v) => same(l.title, v.title)), fresh = leads.filter((l) => l.hot && !told.has(mark(l)) && !decided(l) && (win(l) || !CLUB.test(l.title) || ['fit', 'clash', 'broken'].includes(l.src))), huge = fresh.some(win);
const par = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(now)), mm = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
const next = (() => { try { return Math.min(...JSON.parse(readFileSync('clients/doksanland/room.json', 'utf8')).shifts.map((s) => mm(s.at) - mm(par)).filter((d) => d >= 0)); } catch { return Infinity; } })(); // minutes until the next shift
const today = wakes.filter((w) => new Date(Date.parse(w) + 3 * 36e5).toISOString().slice(0, 10) === day).length;
const why = !fresh.length ? 'nothing new and hot' : min < 450 || min > 1410 ? 'night in Türkiye' : today >= MAX_WAKES + (huge ? 1 : 0) ? `${today} wakes today already` : today >= share(min) && !huge ? 'the wakes until now are used, the rest is kept for later today'
  : next <= (huge ? 45 : 90) ? `a shift starts in ${next} minutes and sees it` : wakes.length && now - Date.parse(wakes.at(-1)) < GAP_MIN * 6e4 / (huge ? 2 : 1) ? 'woken a short while ago' : '';
if (!why) {
  // radar.yml turns this into a release "news-..." and that release starts the Claude task "Doksanland gündem alarmı". No key anywhere.
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'wake=true\n');
  console.log(`Waking the news desk for: ${fresh.map((l) => l.title).join(' | ')}`); wakes.push(new Date(now).toISOString()); for (const l of fresh) told.add(mark(l)); wake_log.push({ at: wakes.at(-1), why: fresh.slice(0, 3).map((l) => l.title.slice(0, 90)) });
} else console.log(`News desk not woken: ${why}`);
// The big stories of the last 36 hours stay on a list until the news desk has said yes or no to each (tools/news.mjs, clients/doksanland/news-log.json). None of them passes unseen again.
const big = (old.big || []).filter((b) => now - Date.parse(b.first) < 36 * 36e5);
for (const l of leads.filter((l) => l.big)) { const k = keys(`${l.title} ${l.also.join(' ')}`), was = big.find((b) => [...keys(`${b.title} ${b.also || ''}`)].filter((w) => k.has(w)).length >= 3);
  if (was) { was.last = new Date(now).toISOString(); was.voices = Math.max(was.voices, l.voices); was.pride ||= l.pride; } else big.push({ title: l.title, also: l.also[0] || '', link: l.link, voices: l.voices, pride: l.pride, first: new Date(now).toISOString(), last: new Date(now).toISOString() }); }
big.sort((a, b) => !!b.pride - !!a.pride || b.voices - a.voices); big.length = Math.min(big.length, 40);
writeFileSync('radar.json', JSON.stringify({ at: new Date(now).toISOString(), health, big, wakes, wake_log, told: [...told].slice(-200), x, fits, clashes, leads }, null, 1));
console.log(JSON.stringify(health)); for (const l of leads.slice(0, 30)) console.log(l.hot ? 'HOT' : '   ', l.searches || '', l.sources.join('+'), '|', l.title, l.about ? `(${l.about})` : '');
