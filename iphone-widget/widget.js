// Doksanland on the Home Screen, in the look of its control room: the next post on the yellow card, number tiles, how the work moves, the posts.
// Reads one public file that GitHub writes anew every 5 minutes. It changes nothing. Every tap opens the control room.
const RAW = "https://raw.githubusercontent.com/bozguven/doksanland/", ROOM = "https://claude.ai/artifact/RcFmhxknHtbZQ7YHzvjfnV";
const STEPS = [10000, 50000, 100000, 250000, 500000, 1000000];
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const DAY = 86400000, MIN = 60000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };
const page = { light: "#FFFFFF", dark: "#161311" }, ink = { light: "#161311", dark: "#F6F1EA" }, gray = { light: "#161311B3", dark: "#F6F1EAB3" };
const well = { light: "#F4EFE7", dark: "#26211C" }, rule = { light: "#16131126", dark: "#F6F1EA33" }, good = { light: "#1E7B34", dark: "#6FD08A" };
const sun = { light: "#FFD23F", dark: "#4A3B08" }, bar = { light: "#161311", dark: "#FFD23F" }, track = { light: "#1613112E", dark: "#FFD23F33" }, alarm = { light: "#B3261E", dark: "#FF8A80" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
const second = (s, font = 13, o = {}) => t(s, font, "regular", { color: gray, ...o });

const formatNum = (ctx, v, o) => new Intl.NumberFormat(ctx.locale, o).format(v);
const num = (ctx, v) => v == null ? "–" : formatNum(ctx, v, v >= 10000 ? { notation: "compact", maximumFractionDigits: 1 } : {});
const goalOf = ctx => { const g = settingsOf(ctx).goal, n = ctx.state.followers || 0; return n < g ? g : STEPS.find(x => x > n) || (Math.floor(n / 1e6) + 1) * 1e6; };
const clock = (ctx, at) => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours === 12, timeZone: ctx.timeZone }).format(new Date(at));
const dayWord = (ctx, at) => { const d = dayOf(at, ctx.timeZone); return d === dayOf(ctx.now, ctx.timeZone) ? "Today" : sayDay(d, ctx.locale, { weekday: "short" }); };
const left = ctx => ctx.state.followers == null ? "Counting soon" : num(ctx, goalOf(ctx) - ctx.state.followers) + " to go";

// What a post is right now: it went out, it goes out later, it is due, or something is wrong.
const stateOf = (ctx, p) => p.live ? "live" : /failed|missed/.test(p.status) || (p.at < ctx.now - 30 * MIN && ctx.state.at > p.at + 25 * MIN) ? "wrong" : p.at <= ctx.now ? "due" : p.status === "approved" ? "next" : "open";
const posts = ctx => { const rank = { wrong: 0, due: 1, next: 2, open: 2, live: 3 }; return ctx.state.posts.map(p => ({ ...p, is: stateOf(ctx, p) })).sort((a, b) => rank[a.is] - rank[b.is] || (a.is === "live" ? b.at - a.at : a.at - b.at)); };
const nextOf = ctx => posts(ctx).find(p => p.is === "due" || p.is === "next");
const inWords = (ctx, p) => { const m = Math.round((p.at - ctx.now) / MIN); return p.is === "due" || m < 1 ? "going out now" : m < 60 ? "in " + m + " min" : m < 1440 ? "in " + Math.round(m / 60) + " h" : "in " + Math.round(m / 1440) + (m < 2160 ? " day" : " days"); };
const meta = (ctx, p) => p.is === "live" ? "Live" + (p.kind === "Story" ? " · Story" : (p.shares == null ? "" : " · " + num(ctx, p.shares) + " sends") + " · " + num(ctx, p.likes || 0) + " likes")
  : p.is === "wrong" ? "Did not go out · " + dayWord(ctx, p.at) + " " + clock(ctx, p.at) : p.is === "due" ? "Going out now · " + p.kind
  : dayWord(ctx, p.at) + " " + clock(ctx, p.at) + " · " + (p.is === "open" ? "Not checked yet" : p.kind);
const room = (...kids) => Link(ROOM, ...kids);
const photo = (p, w, h, r) => Image(p.img, { mode: "fill", media: true, width: w, height: h, cornerRadius: r, label: p.title });

// The yellow card of the control room. pager: 1 post a page, the next one first, its photo at the right.
const pager = (ctx, h, pw, font) => { const L = posts(ctx), small = ctx.family === "small", head = Header({ height: 32, spacing: 8 }, t(old(ctx) || "Posts", small ? 15 : 17, "semibold", { minScale: 0.8, ...LEFT }));
  const empty = VStack({ align: "leading", spacing: 4, ...FULL, frameAlign: "leading" }, t(ctx.loadError ? "No data now" : "No posts yet", 15, "semibold"), small ? null : second("The next shift plans them", 13));
  return VStack({ spacing: 0, ...FULL }, L.length ? List({ id: "posts", spacing: 0 }, head, L.map(p => room(HStack({ spacing: 10, height: h, maxWidth: "infinity", frameAlign: "leading" },
    small ? photo(p, pw, h, 10) : null, VStack({ align: "leading", spacing: small ? 4 : 2, lineGap: 1, height: h, ...LEFT, frameAlign: small ? "leading" : "topLeading" },
      small ? t(p.is === "live" ? "Live" : p.is === "wrong" ? "Missed" : p.is === "due" ? "Now" : clock(ctx, p.at), 15, "semibold", { minScale: 0.8, color: p.is === "wrong" ? alarm : ink }) : t(p.title, font, "bold", { lineLimit: 3, ...LEFT }),
      small ? second(p.id + " " + (p.is === "live" ? "out" : dayWord(ctx, p.at)), 13, { minScale: 0.8 }) : Spacer({ minLength: 0 }), small ? null : second(when(ctx, p), font, { color: p.is === "wrong" ? alarm : gray, minScale: 0.8, ...LEFT })), small ? null : photo(p, pw, h, 10))))) : empty); };
const old = ctx => ctx.state.at && ctx.now - ctx.state.at > 70 * MIN ? Math.floor((ctx.now - ctx.state.at) / (60 * MIN)) + " h old" : "";
const when = (ctx, p) => p.is === "next" && p.id === nextOf(ctx)?.id ? "Next, " + dayWord(ctx, p.at) + " " + clock(ctx, p.at) : p.is === "live" && p.kind !== "Story" ? "Live, " + num(ctx, p.likes || 0) + (p.likes === 1 ? " like" : " likes") : p.is === "live" ? "Live" : p.is === "wrong" ? "Did not go out" : p.is === "due" ? "Going out now" : dayWord(ctx, p.at) + " " + clock(ctx, p.at);
const yellow = (w, h, ...kids) => VStack({ align: "leading", spacing: 0, width: w, height: h, background: sun, cornerRadius: 16, padding: { top: 8, bottom: 12, horizontal: 12 }, frameAlign: "topLeading" }, kids);
// The tall sizes show the next post alone on the card. Their list has the others.
const card = (ctx, w, h, pw) => { const p = nextOf(ctx);
  return room(HStack({ spacing: 0, width: w, height: h, background: sun, cornerRadius: 16 },
    VStack({ align: "leading", spacing: 4, padding: { vertical: 12, leading: 14, trailing: 8 }, maxWidth: "infinity", height: h, frameAlign: "topLeading", lineGap: 1 },
      second(p ? "Next, " + inWords(ctx, p) : "Next post", 15), t(p ? p.title : ctx.loadError && !ctx.state.at ? "No data now" : "Nothing planned", p && p.title.length > 30 ? 17 : 20, "bold", { lineLimit: 3, accentable: true, ...LEFT }), Spacer(),
      second(p ? dayWord(ctx, p.at) + " " + clock(ctx, p.at) + ", " + p.kind.toLowerCase() : "The morning shift plans it", 15, { color: ink })),
    p ? photo(p, pw, h, 0) : null)); };
// The number tiles of the control room. The followers' tile fills its bar up to the goal.
const goalBar = (ctx, w) => { const n = ctx.state.followers || 0; return ZStack({ align: "leading", width: w, height: 6, clip: "capsule", label: num(ctx, n) + " of " + num(ctx, goalOf(ctx)) + " followers" }, Rectangle({ fill: track, width: w, height: 6 }), n ? Rectangle({ fill: bar, width: Math.max(3, Math.min(1, n / goalOf(ctx)) * w), height: 6 }) : null); };
const tile = (ctx, w, h, v, name, o = {}) => VStack({ align: "leading", spacing: 6, width: w, height: h, padding: { horizontal: 10 }, background: well, cornerRadius: 14, frameAlign: "leading" },
  t(num(ctx, v), o.font || 20, "bold", { contentTransition: "numericText", minScale: 0.6 }), second(name, 15, { minScale: 0.9 }), o.goal ? goalBar(ctx, w - 20) : null);
const tiles = (ctx, W, h) => { const w = (W - 16) / 3, n = ctx.state.nums || {}; return room(HStack({ spacing: 8, width: W, height: h }, tile(ctx, w, h, ctx.state.followers, "Followers"), tile(ctx, w, h, n.views, "Views 7d"), tile(ctx, w, h, n.reach, "Reach 7d"))); };
// How the work moves: how many posts stand in each step.
const NAMES = ["Ideas", "Being made", "In check", "Scheduled", "Live", "Lessons"];
const flow = (ctx, W, h) => { const w = W / 3, cell = i => VStack({ align: "leading", spacing: 6, width: w, height: h / 2, padding: { leading: 12 }, frameAlign: "leading" }, t(num(ctx, (ctx.state.steps || [])[i]), 17, "bold", { contentTransition: "numericText" }), second(NAMES[i], 15));
  return room(VStack({ spacing: 0, width: W, height: h, border: { color: rule, width: 1 }, cornerRadius: 14 }, [0, 3].map(r => HStack({ spacing: 0, width: W, height: h / 2 }, [0, 1, 2].map(c => cell(r + c)))))); };

const refresh = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: gray, width: 32, height: 32, frameAlign: "trailing" }));
const row = (ctx, h) => p => room(HStack({ spacing: 12, height: h, maxWidth: "infinity", frameAlign: "leading" }, photo(p, 36, 36, 8),
  VStack({ align: "leading", spacing: 4, maxWidth: "infinity", frameAlign: "leading" }, t(p.title, 13, "semibold", LEFT), second(meta(ctx, p), 13, { color: p.is === "wrong" ? alarm : p.is === "live" ? good : gray, ...LEFT }))));
const list = (ctx, rh) => { const n = nextOf(ctx)?.id, L = posts(ctx).filter(p => p.id !== n);
  return ZStack({ align: "topTrailing", ...FULL }, L.length ? List({ id: "posts", spacing: 0 }, Header({ height: 32, spacing: 8, padding: { trailing: 32 } }, t(old(ctx) || (n ? "After that" : "Posts"), 17, "semibold", LEFT)), L.map(row(ctx, rh)))
    : VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "leading" }, Icon("calendar", { font: 28, style: "duotone", color: ink, fill: "#FFD23F" }), t(ctx.loadError ? "No data now" : "No posts yet", 15, "semibold"), second("The next shift plans them", 13)), refresh); };

const root = { fullBleed: true, padding: 16, spacing: 8, align: "leading", containerBackground: { linear: [page, page] }, tint: bar, color: ink, lineGap: 3, ...FULL };
const KIND = { reel: "Reel", carousel: "Swipe post", post: "Photo post", story: "Story" };

widget = {
  layout: 2,
  settings: { goal: { title: "Goal", type: "number", min: 100, max: 1000000, step: 100, default: 10000 } },
  initialState: { followers: null, posts: [], at: 0, nums: null, steps: null },
  refreshMinutes: 30,
  async load(ctx) {
    const r = await fetch(RAW + "live/live.json"); if (!r.ok) throw new Error("HTTP " + r.status + " for the live file");
    const d = await r.json(), src = Array.isArray(d.posts) ? d.posts : null; if (!src) throw new Error("No posts in the live file");
    const all = src.filter(p => p && /^\d{4}-/.test(p.date || "") && !(p.format === "story" && src.some(q => q.id + "S" === p.id))).map(p => { const live = p.status === "published", n = p.n || {};
      return { id: p.id, at: Date.parse(p.date + "T" + p.time + ":00+03:00"), title: String(p.line || p.id).replace(/\s+/g, " ").replace(/^\p{L}+, \d\d:\d\d\. (?=.)/u, "").slice(0, 80), kind: KIND[p.format] || "Post", status: p.status, live,
        img: RAW + "main/control-room/p/" + (p.imgs?.[0] || "n01-1") + ".jpg", likes: live ? n.likes ?? 0 : null, shares: live ? n.shares ?? null : null }; }).sort((a, b) => a.at - b.at);
    const is = f => src.filter(f).length, late = p => /failed|missed/.test(p.status);
    const live = all.filter(p => p.live).slice(-2), wrong = all.filter(p => late(p) && p.at > ctx.now - 3 * DAY).slice(-2);
    const ahead = all.filter(p => !p.live && !late(p) && p.at > ctx.now - DAY).slice(0, 8 - live.length - wrong.length), a = d.account?.d7 || {};
    Object.assign(ctx.state, { followers: Number.isFinite(d.followers) ? d.followers : ctx.state.followers, posts: [...wrong, ...live, ...ahead], at: Date.parse(d.at) || ctx.now, nums: { views: a.views ?? null, reach: a.reach ?? null, sends: a.shares ?? null },
      steps: [d.radar?.leads?.length || 0, is(p => p.status === "planned" || (p.status === "draft" && !p.needs)), is(p => p.status === "ready" || (p.status === "draft" && p.needs)), is(p => p.status === "approved"), is(p => p.status === "published"), (d.lessons || []).reduce((n, x) => n + (x.items || []).filter(i => !/^None yet/.test(i)).length, 0)] });
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"], medium: ["refresh"], large: ["refresh"] },
  timeline(ctx) {
    const near = ctx.state.posts.filter(p => !p.live && p.at > ctx.now).slice(0, 3).flatMap(p => [p.at - 60 * MIN, p.at - 15 * MIN, p.at + 1000, p.at + 45 * MIN]);
    const hours = [1, 2, 3, 4, 6, 8].map(h => ctx.now + h * 60 * MIN);
    return [...[...near, ...hours].filter(at => at > ctx.now).map(at => ({ at, state: {} })), ...midnights(ctx.now, 2)].sort((a, b) => a.at - b.at);
  },
  relevantNow(ctx) { return ctx.state.posts.some(p => !p.live && ctx.now >= p.at - 15 * MIN && ctx.now < p.at + 45 * MIN); },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(ctx.state.followers || 0, goalOf(ctx)), max: goalOf(ctx), valueLabel: formatNum(ctx, ctx.state.followers || 0, { notation: "compact" }), label: "Followers", style: "circularCapacity" }),
    rectangular: ctx => { const p = nextOf(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(ctx.state.followers == null ? "Doksanland" : num(ctx, ctx.state.followers) + " followers", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(p ? (p.is === "due" ? "Going out now" : "Next " + dayWord(ctx, p.at) + " " + clock(ctx, p.at)) : "Nothing planned", { font: 15, lineLimit: 1 }), Text(left(ctx), { font: 15, lineLimit: 1, color: "secondary" })); },
    inline: ctx => { const p = nextOf(ctx); return Text(p ? (p.is === "due" ? "Post going out now" : "Next post " + dayWord(ctx, p.at) + " " + clock(ctx, p.at)) : "No post planned"); },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, w = W - 32;
// small: the yellow card is the whole widget: the followers, and 1 post a page, known by its own photo.
    if (f === "small") return VStack({ ...root, padding: 20, spacing: 2, containerBackground: { linear: [sun, sun] } }, HStack({ align: "baseline", spacing: 6, height: 34, maxWidth: "infinity", frameAlign: "leading" }, t(num(ctx, ctx.state.followers), 28, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.6 }), second("followers", 15)), pager(ctx, H - 40 - 36 - 32, 44, 15));
    if (f === "medium") return HStack({ ...root, align: "top" }, yellow(w - 100, H - 32, pager(ctx, H - 32 - 52, 44, 13)), room(VStack({ spacing: 8, width: 92 }, tile(ctx, 92, (H - 40) / 2, ctx.state.followers, "Followers", { font: 28 }), tile(ctx, 92, (H - 40) / 2, ctx.state.nums?.views, "Views 7d", { font: 28 }))));
    // large: the first screen of the control room: the card, the numbers, how the work moves.
    if (f === "large") { const ch = H - 32 - 60 - 108 - 16; return VStack(root, yellow(w, ch, pager(ctx, ch - 52, 84, 17)), tiles(ctx, w, 60), flow(ctx, w, 108)); }
    if (f === "extraWide") { const c = (W - 64) / 2;
      return HStack({ ...root, spacing: 32, align: "top" }, VStack({ spacing: 8, width: c }, card(ctx, c, H - 32 - 60 - 108 - 16, 110), tiles(ctx, c, 60), flow(ctx, c, 108)), VStack({ width: c, height: H - 32 }, list(ctx, (H - 64) / 5))); }
    const ch = 104, top = ch + 60 + 110 + 24;
    return VStack(root, card(ctx, w, ch, 88), tiles(ctx, w, 60), flow(ctx, w, 110), VStack({ padding: { horizontal: 4 }, ...FULL }, list(ctx, (H - 32 - top - 32) / 4)));
  },
};
