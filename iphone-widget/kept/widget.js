// Doksanland on the Home Screen: followers on the way to the goal, the last post, what goes out next.
// Reads two public files of the page's own repository. It changes nothing.
const RAW = "https://raw.githubusercontent.com/bozguven/doksanland/main/", ROOM = "https://claude.ai/artifact/RcFmhxknHtbZQ7YHzvjfnV";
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
const sun = { light: "#FFD23F", dark: "#4A3B08" }, bar = { light: "#161311", dark: "#FFD23F" }, track = { light: "#1613112E", dark: "#FFD23F33" }, alarm = { light: "#B3261E", dark: "#FF8A80" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
const second = (s, font = 13, o = {}) => t(s, font, "regular", { color: gray, ...o });

const num = (ctx, v) => (v >= 10000 ? formatNum(ctx, v, { notation: "compact", maximumFractionDigits: 1 }) : formatNum(ctx, v, {}));
const brief1 = (ctx, v) => formatNum(ctx, v, { notation: "compact", maximumFractionDigits: 1 });   // 1.2K
const formatNum = (ctx, v, o) => new Intl.NumberFormat(ctx.locale, o).format(v);
const goalOf = ctx => { const g = settingsOf(ctx).goal, n = ctx.state.followers || 0; return n < g ? g : STEPS.find(x => x > n) || (Math.floor(n / 1e6) + 1) * 1e6; };
const clock = (ctx, at) => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours === 12, timeZone: ctx.timeZone }).format(new Date(at));
const dayWord = (ctx, at) => { const d = dayOf(at, ctx.timeZone); return d === dayOf(ctx.now, ctx.timeZone) ? "Today" : sayDay(d, ctx.locale, { weekday: "short" }); };

// What a post is right now: it went out, it goes out later, it is due, or something is wrong.
const stateOf = (ctx, p) => p.live ? "live" : /failed|missed/.test(p.status) || (p.at < ctx.now - 30 * MIN && ctx.state.at > p.at + 25 * MIN) ? "wrong" : p.at <= ctx.now ? "due" : p.status === "approved" ? "next" : "open";
const posts = ctx => { const rank = { wrong: 0, live: 1, due: 2, next: 3, open: 3 }; return ctx.state.posts.map(p => ({ ...p, is: stateOf(ctx, p) })).sort((a, b) => rank[a.is] - rank[b.is] || a.at - b.at); };
const nextOf = ctx => posts(ctx).find(p => p.is === "next" || p.is === "due" || p.is === "open");
const meta = (ctx, p) => {
  if (p.is === "live") return p.id + " · Live · " + (p.shares == null ? "" : brief1(ctx, p.shares) + " shares · ") + brief1(ctx, p.likes || 0) + " likes";
  if (p.is === "wrong") return p.id + " · Did not go out · " + dayWord(ctx, p.at) + " " + clock(ctx, p.at);
  if (p.is === "due") return p.id + " · Going out now";
  return p.id + " · " + dayWord(ctx, p.at) + " " + clock(ctx, p.at) + " · " + (p.is === "open" ? "Not checked yet" : p.kind);
};
const when = (ctx, p) => p.is === "live" ? "Live" : p.is === "wrong" ? "Missed" : p.is === "due" ? "Now" : clock(ctx, p.at);
const brief = (ctx, p) => p.is === "live" ? brief1(ctx, p.likes || 0) + " likes" : p.is === "due" ? "Going out now" : p.is === "wrong" ? "Did not go out" : dayWord(ctx, p.at) + " " + clock(ctx, p.at);
const open = (p, ...kids) => Link(p?.link || ROOM, ...kids);

// The motif: the yellow counter. Its thick bar fills up to the goal.
const goalBar = (ctx, w, h = 12) => { const n = ctx.state.followers || 0, s = Math.min(1, n / goalOf(ctx));
  return ZStack({ align: "leading", width: w, height: h, clip: "capsule", label: num(ctx, n) + " of " + num(ctx, goalOf(ctx)) + " followers" }, Rectangle({ fill: track, width: w, height: h }), n ? Rectangle({ fill: bar, width: Math.max(4, s * w), height: h, accentable: true }) : null); };
const left = ctx => ctx.state.followers == null ? "Counting soon" : num(ctx, goalOf(ctx) - ctx.state.followers) + " to go";
const many = ctx => ctx.state.followers == null ? "–" : num(ctx, ctx.state.followers);
const count = (ctx, font, o = {}) => t(many(ctx), font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, ...o });
const ladder = (ctx, w) => HStack({ spacing: 0, width: w }, STEPS.map(x => { const done = (ctx.state.followers || 0) >= x;
  return VStack({ spacing: 6, width: w / 6, label: num(ctx, x) + (done ? ", reached" : ", not yet") }, Circle({ width: 14, height: 14, fill: done ? bar : track }), t(formatNum(ctx, x, { notation: "compact" }), 13, "semibold")); }));

const refresh = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: gray, width: 32, height: 32, frameAlign: "trailing" }));
const header = (ctx, title) => Header({ height: 32, spacing: 8, padding: { trailing: ctx.family === "small" ? 0 : 32 } },
  ctx.state.at && ctx.now - ctx.state.at > 70 * MIN ? second(Math.floor((ctx.now - ctx.state.at) / (60 * MIN)) + " h old", 15, LEFT) : t(title, ctx.family === "small" ? 15 : 17, "semibold", { minScale: 0.8, ...LEFT }));
const list = (ctx, title, row) => { const L = posts(ctx), again = ctx.family === "small" ? null : refresh;
  return ZStack({ align: "topTrailing", ...FULL }, L.length ? List({ id: "posts", spacing: 0 }, header(ctx, title), L.map(row))
    : VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "leading" }, ctx.family === "small" ? null : Icon("calendar", { font: 28, style: "duotone", color: ink, fill: "#FFD23F" }), t(ctx.loadError ? "No data now" : "No posts yet", 15, "semibold"), ctx.family === "small" ? null : second("The next shift plans them")), again); };
const photo = (p, d) => Image(p.img, { mode: "fill", media: true, width: d, height: d, cornerRadius: 10, label: p.title });
// A row of the tall sizes: the post's own photo, its line, its state.
const photoRow = (ctx, h) => p => open(p, HStack({ spacing: 12, height: h, maxWidth: "infinity", frameAlign: "leading" },
  photo(p, 44),
  VStack({ align: "leading", spacing: 4, lineGap: 1, maxWidth: "infinity", frameAlign: "leading" }, t(p.title, 13, "semibold", { lineLimit: 2, ...LEFT }), second(meta(ctx, p), 13, { color: p.is === "wrong" ? alarm : gray, ...LEFT }))));

const root = { fullBleed: true, padding: 0, spacing: 0, align: "leading", containerBackground: { linear: [page, page] }, tint: bar, color: ink, lineGap: 3, ...FULL };
const get = async (path, name) => { const r = await fetch(RAW + path); if (!r.ok) throw new Error("HTTP " + r.status + " for " + name); return r.json(); };

widget = {
  layout: 2,
  settings: { goal: { title: "Goal", type: "number", min: 100, max: 1000000, step: 100, default: 10000 } },
  initialState: { followers: null, posts: [], at: 0 },
  refreshMinutes: 30,
  async load(ctx) {
    const [plan, stats] = await Promise.all([get("clients/doksanland/campaign.json", "the calendar"), get("clients/doksanland/stats.json", "the numbers")]);
    const nums = Object.fromEntries((stats.posts || []).map(p => [p.item, p])), kinds = { reel: "Reel", carousel: "Carousel", post: "Photo" };
    const all = (plan.items || []).filter(i => i && i.format !== "story" && i.status !== "retired" && /^\d{4}-/.test(i.date || "")).map(i => {
      const v = String(i.visuals?.[0] || ""), n = nums[i.id] || {}, live = i.status === "published";
      return { id: i.id, at: Date.parse(i.date + "T" + i.time + ":00+03:00"), title: String(i.title || i.id).replace(/\s*\([^)]*\)$/, "").slice(0, 80), kind: kinds[i.format] || "Post", status: i.status, live,
        img: RAW + "control-room/p/" + (v.startsWith("video:") ? v.replace(/^video:reel-/, "") + "-1" : v) + ".jpg",
        likes: live ? n.likes ?? 0 : null, shares: live ? n.shares ?? null : null, link: live && /^https:\/\/www\.instagram\.com\//.test(n.permalink || "") ? n.permalink : null };
    }).sort((a, b) => a.at - b.at);
    const live = all.filter(p => p.live).slice(-1), wrong = all.filter(p => /failed|missed/.test(p.status) && p.at > ctx.now - 3 * DAY).slice(-2);
    const ahead = all.filter(p => !p.live && !/failed|missed/.test(p.status) && p.at > ctx.now - DAY).slice(0, 8 - live.length - wrong.length);
    Object.assign(ctx.state, { followers: Number.isFinite(stats.followers) ? stats.followers : ctx.state.followers, posts: [...wrong, ...live, ...ahead], at: ctx.now });
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) {
    const near = ctx.state.posts.filter(p => !p.live && p.at > ctx.now).slice(0, 3).flatMap(p => [p.at - 15 * MIN, p.at + 1000, p.at + 45 * MIN]);
    return [...near.filter(at => at > ctx.now).map(at => ({ at, state: {} })), ...midnights(ctx.now, 2)].sort((a, b) => a.at - b.at);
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
    const W = ctx.width, H = ctx.height, f = ctx.family;
    const band = (o, ...kids) => VStack({ align: "leading", spacing: 8, background: sun, frameAlign: "topLeading", ...o }, kids);
    // small: the counter, and 1 post a page, known by its own photo.
    if (f === "small") return VStack(root, band({ width: W, height: 72, spacing: 0, padding: { top: 12, horizontal: 20 } }, count(ctx, 28, { height: 34 }), HStack({ spacing: 8, height: 16, width: W - 40 }, second("followers", 13, { fixedSize: true }), goalBar(ctx, W - 40 - 68, 10))),
      VStack({ padding: { top: 2, horizontal: 20, bottom: 20 }, ...FULL }, list(ctx, "Posts", x => open(x, HStack({ spacing: 10, height: H - 126, maxWidth: "infinity", frameAlign: "leading" }, photo(x, 36),
        VStack({ align: "leading", spacing: 4, maxWidth: "infinity", frameAlign: "leading" }, t(x.is === "live" ? brief1(ctx, x.likes || 0) + " likes" : when(ctx, x), 13, "semibold", { color: x.is === "wrong" ? alarm : ink, minScale: 0.8 }), second(x.id + " " + (x.is === "live" ? "Live" : dayWord(ctx, x.at)), 13, { minScale: 0.85 })))))));
    // medium: the counter as a sign at the left, 1 post a page with its photo and its whole line.
    if (f === "medium") { const w = 112;
      return HStack(root, band({ width: w, height: H, spacing: 6, padding: { vertical: 20, leading: 20, trailing: 12 } }, second("Followers", 15), count(ctx, 34, { minScale: 0.6 }), goalBar(ctx, w - 32), Spacer(), second(left(ctx), 13, { minScale: 0.85 })),
        VStack({ padding: { top: 16, leading: 16, trailing: 20, bottom: 20 }, ...FULL }, list(ctx, "Posts", x => open(x, HStack({ spacing: 12, height: H - 68, maxWidth: "infinity", frameAlign: "leading" }, photo(x, 72),
          VStack({ align: "leading", spacing: 4, lineGap: 1, ...LEFT }, t(x.title, 13, "semibold", { lineLimit: 4, ...LEFT }), second(brief(ctx, x), 13, { color: x.is === "wrong" ? alarm : gray, ...LEFT }))))))); }
    if (f === "extraWide") { const w = 350, bw = w - 40;
      return HStack(root, VStack({ align: "leading", spacing: 0, width: w, height: H, padding: 20, background: sun, frameAlign: "topLeading" }, second("Doksanland followers", 15), count(ctx, 48), goalBar(ctx, bw, 20), second(left(ctx), 15, { padding: { top: 8 } }), Spacer(),
        second("Goals", 13, { padding: { bottom: 8 } }), ladder(ctx, bw)), VStack({ padding: { top: 16, horizontal: 20, bottom: 20 }, ...FULL }, list(ctx, "Posts", photoRow(ctx, (H - 68) / 4)))); }
    const xl = f === "extraLarge", bh = xl ? 158 : 94, rows = xl ? 6 : 4;
    return VStack(root, band({ width: W, height: bh, padding: { top: 16, horizontal: 20 } }, HStack({ align: "baseline", spacing: 6, width: W - 40 }, count(ctx, 34), second("followers", 15), Spacer(), second(left(ctx), 13)), goalBar(ctx, W - 40, 14),
      xl ? VStack({ padding: { top: 10 } }, ladder(ctx, W - 40)) : null), VStack({ padding: { top: 6, horizontal: 20, bottom: 14 }, ...FULL }, list(ctx, "Doksanland posts", photoRow(ctx, (H - bh - 52) / rows))));
  },
};
