// Does a headline speak about the subject of one of our posts? Used by the news radar. `subjects` of a post in campaign.json: a list of short phrases, for example ["mac mini", "=kar istanbul"].
// Every word of a phrase must be there, in any order. A word also matches its Turkish endings (kaset, kasetler); "=word" means exactly this word.
export const tokens = (s) => String(s || '').toLocaleLowerCase('tr').replace(/['’]\S*/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const about = (subjects, text) => { const t = tokens(text); return (subjects || []).some((p) => { const w = p.toLocaleLowerCase('tr').split(/\s+/).filter(Boolean); return w.length && w.every((k) => k[0] === '=' ? t.includes(k.slice(1)) : t.some((x) => x.startsWith(k))); }); };
