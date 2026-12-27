// Requests to use something that is not ours, and what follows from the answer. File: clients/doksanland/permissions.json, rules: clients/doksanland/permission-mail.md
//   node tools/permissions.mjs                                    all requests, and which need a step today
//   node tools/permissions.mjs add <id> "<owner>" "<work>"        before a new mail: refuses it when we may not write (3 a day, once per owner in 30 days, or they said no)
//   node tools/permissions.mjs <id> sent
//   node tools/permissions.mjs <id> yes "<what exactly, where, until when>"   the editor in chief gets a job at once
//   node tools/permissions.mjs <id> no|silent                     every post that uses it is stopped; what is already out is deleted by the publisher
//   node tools/permissions.mjs object <post id> "<owner>"         an owner objects to any post of ours: same as no, for that post and its story
import fs from 'node:fs';
import { paris } from './jobs.mjs';
import { clipsOf } from './viral.mjs';
const D = 'clients/doksanland/', rd = (f) => JSON.parse(fs.readFileSync(D + f, 'utf8')), wr = (f, x, n = 1) => fs.writeFileSync(D + f, JSON.stringify(x, null, n) + '\n');
const j = rd('permissions.json'), today = paris().slice(0, 10), [a1, a2, a3, a4] = process.argv.slice(2), age = (d) => Math.floor((Date.parse(today) - Date.parse(d)) / 864e5);
function pull(test, why) {
  const c = rd('campaign.json'), hit = new Set(c.items.filter(test).map((i) => i.id));
  for (const i of c.items) if (i.after && hit.has(i.after)) hit.add(i.id);
  for (const i of c.items.filter((x) => hit.has(x.id))) {
    if (Object.keys(i.published || {}).length) { i.takedown ||= { reason: why, at: new Date().toISOString(), state: 'due' }; console.log(`${i.id}: is out, the publisher deletes it within 5 minutes`); }
    else if (!['retired', 'missed'].includes(i.status)) { i.status = 'draft'; i.approval = null; delete i.gate; i.needs = [...new Set([...(i.needs || []), why])]; console.log(`${i.id}: stopped before it went out`); }
  }
  if (hit.size) wr('campaign.json', c, 2); else console.log('no post uses it');
  return [...hit];
}
function job(id, name, desk, how) { const b = rd('jobs.json'); if (!b.jobs.some((x) => x.id === id && x.state === 'planned')) b.jobs.push({ id, name, desk, at: paris(), how, state: 'planned' }); wr('jobs.json', b); }
if (a1 === 'add') {
  if (!a2 || !a3 || !a4) throw new Error('add <id> "<owner>" "<work>"');
  if (j.asks.some((x) => x.id === a2)) throw new Error('this request exists already');
  const same = j.asks.filter((x) => x.owner.toLowerCase() === a3.toLowerCase());
  if (same.some((x) => x.status === 'no')) throw new Error(`${a3} said no before: do not write again`);
  if (same.some((x) => x.sent && age(x.sent) < 30)) throw new Error(`${a3} got a mail less than 30 days ago: wait for the answer`);
  if (j.asks.filter((x) => (x.sent || x.drafted) === today).length >= 3) throw new Error('three mails today already: tomorrow');
  j.asks.push({ id: a2, work: a4, owner: a3, status: 'draft', drafted: today, sent: null, answered: null, scope: null }); wr('permissions.json', j);
} else if (a1 === 'object') {
  const c = rd('campaign.json'); if (!c.items.some((x) => x.id === a2)) throw new Error('unknown post: ' + a2);
  if (!a3) throw new Error('who objects? the company or page, no private names');
  { const V = Object.fromEntries(rd('visuals.json').map((v) => [v.id, v])), K = rd('clips.json'), ks = clipsOf(c.items.find((x) => x.id === a2), V, K.clips);
    if (ks.length) { for (const k of ks) K.clips[k].removed = today; wr('clips.json', K); console.log(`${ks.join(', ')}: never rendered or used again, and nothing else of this owner`); } }
  const h = pull((i) => i.id === a2, `${a3} does not want this`); if (h.length) job(`refill-${a2}`, `Fill the place of ${a2}: its owner objected`, 'yonetmen', 'Next post of the stock or a new one. Never the same picture again.');
} else if (a1) {
  const a = j.asks.find((x) => x.id === a1); if (!a) throw new Error('unknown request: ' + a1);
  if (a2 === 'reminded') { a.reminded = today; wr('permissions.json', j); process.exit(0); }
  if (!['sent', 'yes', 'no', 'silent'].includes(a2)) throw new Error('status: sent | reminded | yes | no | silent');
  if (a2 !== 'sent' && !a.sent) throw new Error('an answer to a mail that was never sent? Check the thread first');
  if (a2 === 'yes' && !(a3 || a.scope)) throw new Error('a yes needs its scope: what exactly, where, until when');
  a.status = a2; if (a2 === 'sent') a.sent ||= today; else a.answered = today; if (a3) a.scope = a3; wr('permissions.json', j);
  if (a2 === 'yes') job(`place-${a.id}`, `${a.owner} said yes: post it`, 'yonetmen', `Allowed: ${a.scope}. Next open place, today if the subject is of today. Photo entry with permission: "${a.id}", then the gate as always.`);
  if (a2 === 'no' || a2 === 'silent') {
    const P = rd('photos.json').photos || {}, C = rd('clips.json').clips || {}, V = Object.fromEntries(rd('visuals.json').map((v) => [v.id, v]));
    const uses = (i) => (i.permissions || []).includes(a.id) || (i.visuals || []).some((q) => { const v = V[String(q).replace(/^video:/, '')] || V[q]; return P[v?.photo]?.permission === a.id || C[v?.clip]?.permission === a.id; });
    const h = pull(uses, `${a.owner} did not allow it`); if (h.length) job(`refill-${a.id}`, `Fill the place of ${h.join(', ')}: ${a.owner} said no`, 'yonetmen', 'Our own version, or the next post of the stock.');
  }
}
for (const a of j.asks) {
  const days = a.sent ? age(a.sent) : 0;
  const step = a.status === 'draft' ? 'send the mail now' : a.status === 'sent' ? (days >= 21 ? 'no answer in 21 days: set silent' : days >= 7 && !a.reminded ? `no answer in ${days} days: send one reminder, then set "reminded"` : 'check the thread for an answer') : a.status === 'yes' ? `allowed: ${a.scope}. Look for a change of mind in the thread` : 'not used';
  console.log(`${a.status.padEnd(6)} ${a.id}: ${a.work} (${a.owner}) → ${step}`);
}
