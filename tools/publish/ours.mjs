// Small text checks for the messages of our two choosers. `ours` (is it about our work?) is not a filter any more since 26 Dec 2026.
// Used by suggest.mjs (reader, on GitHub) and tools/suggest.mjs (the list for the desk). Works with and without Turkish letters, big or small.
import { createHash } from 'node:crypto';
const flat = (t) => String(t || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
// begins with one of the three words: always a message of its own, never joined to a share before it
export const marked = (t) => /^\s*(fikir|oneri|yorum)/.test(flat(t));
// or speaks about our work anywhere in the text. Whole words only: "yorum" also ends every second Turkish verb (geliyorum)
export const ours = (t) => marked(t) || /(^|[^a-z])(fikir|fikr|oneri|yorum|post(?=$|[^a-z]|u|un|lar|ta|tan)(?!a)|gonderi|gorsel|caption|espri|saka(?![lt])|mizah|komik|kreatif|creative|doksanland)/.test(flat(t));
// an idea that is only good today
export const urgent = (t) => /(^|[^a-z])(bugun|gundem|trend|acil|hemen simdi|son dakika)/.test(flat(t));
// our answer to a chooser: short, no links, nothing unconfirmed, nothing about approvals
export const goodReply = (t) => { const s = String(t || '').trim(); return s.length >= 5 && s.length <= 400 && !/https?:|www\.|DOĞRULANACAK|@\w/i.test(s); };
// No hats on letters (Bertuğ, 26 Dec 2026: "in turkish we dont use that anymore"): zekâ -> zeka. Runs on everything that leaves: captions, pictures, replies, messages
export const plain = (t) => String(t ?? '').normalize('NFC').replace(/[âîûÂÎÛ]/g, (c) => ({ 'â': 'a', 'î': 'i', 'û': 'u', 'Â': 'A', 'Î': 'İ', 'Û': 'U' })[c]);
// A user name as a fingerprint: we recognise the account without writing its name into this public repository
export const print = (name) => createHash('sha256').update(`doksanland:${name}`).digest('hex');
