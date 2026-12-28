// Test only: which fields does Meta hand over for a post that Bertuğ shared by direct message? Reads his own conversation (the one of desk oneri), prints the names of the fields, the kind of value and the host of a link. Never a text, a name or a full link.
const T = process.env.META_PAGE_TOKEN, R = process.env.GITHUB_REPOSITORY, H = { Authorization: `Bearer ${process.env.GH_TOKEN}` }, G = 'https://graph.facebook.com/v25.0';
const meta = async (u, fields) => (await fetch(`${G}/${u}?fields=${encodeURIComponent(fields)}`, { headers: { Authorization: `OAuth ${T}` } })).json();
const shape = (o) => Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'type' ? v : shape(v)])) : typeof o === 'string' ? (/^https:/.test(o) ? `link ${new URL(o).host}` : `text ${o.length}`) : typeof o;
const rel = (await (await fetch(`https://api.github.com/repos/${R}/releases?per_page=30`, { headers: H })).json()).find((x) => x.draft && x.name === 'inbox');
const box = await (await fetch(rel.assets.find((a) => a.name === 'suggestions.json').url, { headers: { ...H, Accept: 'application/octet-stream' } })).json();
const l = (await meta(box.threads.oneri, 'messages.limit(20){id,created_time,from}')).messages?.data || [];
await Promise.all(l.map(async (m) => {
  const out = [];
  for (const f of ['shares', 'shares{id,name,description,type,url}', 'shares{link}', 'attachments', 'attachments{id,mime_type,name,file_url,image_data,video_data,generic_template}', 'is_unsupported']) { const j = await meta(m.id, f); delete j.id; out.push(`   ${f}: ${j.error ? `ERROR ${j.error.code} ${String(j.error.message).slice(0, 120)}` : JSON.stringify(shape(j))}`); }
  console.log([m.created_time, ...out].join('\n'));
}));
