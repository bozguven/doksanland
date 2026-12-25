// Requests to use something that is not ours. File: clients/doksanland/permissions.json, rules: clients/doksanland/permission-mail.md
//   node tools/permissions.mjs                          all requests, and which need a step today
//   node tools/permissions.mjs <id> sent|yes|no|silent ["scope: what exactly we may use, where, until when"]
import fs from 'node:fs';
const F = 'clients/doksanland/permissions.json', today = new Date().toISOString().slice(0, 10);
const j = JSON.parse(fs.readFileSync(F, 'utf8')), [id, st, scope] = process.argv.slice(2);
if (id) {
  const a = j.asks.find((x) => x.id === id);
  if (!a) throw new Error('unknown request: ' + id);
  if (!['sent', 'yes', 'no', 'silent'].includes(st)) throw new Error('status: sent | yes | no | silent');
  if (st === 'yes' && !(scope || a.scope)) throw new Error('a yes needs its scope: what exactly, where, until when');
  if (st === 'yes' && !a.sent) throw new Error('a yes to a mail that was never sent? Check the thread first');
  a.status = st; if (st === 'sent') a.sent ||= today; else a.answered = today; if (scope) a.scope = scope;
  fs.writeFileSync(F, JSON.stringify(j, null, 1) + '\n');
}
for (const a of j.asks) {
  const days = a.sent ? Math.floor((Date.parse(today) - Date.parse(a.sent)) / 864e5) : 0;
  const step = a.status === 'draft' ? 'waits for Bertuğ to press Send' : a.status === 'sent' ? (days >= 21 ? 'no answer in 21 days: set silent, do not use it' : days >= 7 ? `no answer in ${days} days: one reminder as a draft` : 'check the thread for an answer') : a.status === 'yes' ? `allowed: ${a.scope}` : 'not used';
  console.log(`${a.status.padEnd(6)} ${a.id}: ${a.work} (${a.owner}) → ${step}`);
}
