// What we use and what it costs: reads every service that tells us its numbers, writes clients/doksanland/usage.json. No AI, no secrets in the output.
//   node tools/usage.mjs        in tech.yml every evening and after every AI picture run. A service without its key keeps its last numbers, with their time
// Claude's own usage is not here: this repository is public, and no key can read it. It goes straight into the control room (document meta/claude), see teknik.md.
import fs from 'node:fs';
const F = 'clients/doksanland/usage.json', E = process.env, now = new Date(), J = async (u, h = {}) => { const r = await fetch(u, { headers: h }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${r.status} ${String(j.error?.message || j.message || '').slice(0, 90)}`); return j; };
const o = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : {}, S = o.services || {}, month = now.toISOString().slice(0, 7), hist = o.months || {};
const put = async (id, ready, fn) => { if (!ready) return; try { S[id] = { ...await fn(), at: now.toISOString() }; } catch (e) { S[id] = { ...(S[id] || {}), problem: e.message, tried: now.toISOString() }; } };
await put('vercel', E.AI_GATEWAY_API_KEY, async () => {
  const c = await J('https://ai-gateway.vercel.sh/v1/credits', { Authorization: `Bearer ${E.AI_GATEWAY_API_KEY}` }), left = +c.balance, total = +c.total_used;
  const m = hist[month] ||= { start: total }; m.used = +(total - m.start).toFixed(4);
  return { left: +left.toFixed(2), total_used: +total.toFixed(2) };
});
await put('instagram', E.META_PAGE_TOKEN, async () => {
  const G = 'https://graph.facebook.com/v25.0', h = { Authorization: `Bearer ${E.META_PAGE_TOKEN}` }, me = await J(`${G}/me?fields=instagram_business_account`, h), l = (await J(`${G}/${me.instagram_business_account.id}/content_publishing_limit?fields=quota_usage,config`, h)).data[0];
  return { used: l.quota_usage, of: l.config?.quota_total ?? null };
});
await put('github', E.GITHUB_TOKEN, async () => {
  const R = E.GITHUB_REPOSITORY || 'bozguven/doksanland', h = { Authorization: `Bearer ${E.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' }, since = new Date(now - 864e5).toISOString().slice(0, 19) + 'Z';
  const [r, a, p] = await Promise.all([J(`https://api.github.com/repos/${R}`, h), J(`https://api.github.com/repos/${R}/actions/runs?per_page=1&created=>=${since}`, h), J(`https://api.github.com/repos/${R}/actions/workflows/publish.yml/runs?per_page=1&created=>=${since}`, h)]);
  return { runs_24h: a.total_count, publisher_24h: p.total_count, size_mb: Math.round(r.size / 1024), public: !r.private };
});
const ai = (JSON.parse(fs.readFileSync('clients/doksanland/ai.json', 'utf8')).pro || []).reduce((n, x) => n + x.models.length, 0), q = JSON.parse(fs.readFileSync('clients/doksanland/permissions.json', 'utf8')), mails = (q.asks || []).filter((x) => x.sent).length;
fs.writeFileSync(F, JSON.stringify({ _: 'Written by tools/usage.mjs. Shown in the control room, page Usage.', at: now.toISOString(), pictures_asked: ai, mails_sent: mails, services: S, months: hist }, null, 1) + '\n');
for (const [k, v] of Object.entries(S)) console.log(k, JSON.stringify(v));
