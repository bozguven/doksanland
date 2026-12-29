// Meta gives our app a limited number of calls an hour. Posts come first (29 Dec 2026: a day of searches used it up and N65 went out late).
// import './budget.mjs' in every tool that only READS: when Meta says that BUDGET per cent (default 50) of the hour are used, further calls stop with "budget", so the rest stays for the publisher.
const real = globalThis.fetch, MAX = +(process.env.BUDGET || 50); let used = 0, said = false;
export const usage = () => used;
globalThis.fetch = async (u, o) => {
  const meta = /graph\.(facebook|instagram)\.com/.test(String(u?.url || u));
  if (meta && used >= MAX) { if (!said) { said = true; console.log(`budget: ${used}% of Meta's hour is used, the rest is kept for our posts`); } throw new Error(`budget: ${used}% of Meta's hour is used, kept for our posts`); }
  const r = await real(u, o);
  if (meta) try { const h = JSON.parse(r.headers.get('x-app-usage') || '{}'); used = Math.max(0, h.call_count || 0, h.total_time || 0, h.total_cputime || 0); } catch { /* no header: go on */ }
  return r;
};
// Meta's hourly limit is no fault of the tool: wait for the next run, no red run and no mail from GitHub
export const limited = (e) => /^budget:|\(#4\)|request limit/.test(String(e?.message || e));
