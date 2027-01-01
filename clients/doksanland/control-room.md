# Control room

Bertuğ runs the page from one private page: https://claude.ai/artifact/RcFmhxknHtbZQ7YHzvjfnV (slug `c747766e-0ecc-4ba3-9d13-26b14bfd52a6`, source `control-room/index.html`).
Tabs, made for his phone: **Home** (next post, how the work moves, numbers, today, what needs him) · **Planner** (week board) · **Drafts** (every `draft` and `ready` post with its picture, other versions, and his comment box) · **Team** (who works when, every desk) ·
**Insights** (the numbers of Instagram's own dashboard, best posts, big pages, lessons). **Every shift reads it first and updates it last**, with the claude-artifacts tools.

The calendar, numbers, radar and lessons are **live**: `publish.yml` (every 5 min) counts the numbers (`stats --light`), looks for errors (`meta.mjs problems`) and runs `tools/live.sh`, which puts live.json on the branch `live`. When Bertuğ opens the page it reads
https://doksanland-live-bozguven.vercel.app/live.json (Vercel project `doksanland-live`: one rewrite to that file, nothing else) through his own Vercel connector. The iPhone widget reads the branch directly.
`meta/live` is the copy it shows when that does not work, so the sync below stays. New pictures still have to be added by the shift. **Problems** on the page (under "Needs you") are for you: repair them first in every shift.

## At the start of a shift

`db_query` on `notes` where `state == "new"` (always with this filter, never the whole collection). Only Bertuğ can write there. `kind: hold` → `node tools/campaign.mjs stop <id>` and push, before reading anything else.
The tool also puts another finished post in its place (rule of 2 Jan 2027, brief, "Times"): read its line and caption for the new day, let `haklar-guvenlik` look at the new day, and write into the note's `reply` which post came instead. It says NO post fits → make one for that day in this shift (the evening shift leaves it to the morning). `kind: note` → that desk acts on it. Then set the note's `state` to `done` and log what changed.
`kind: comment` (page Drafts, 28 Dec 2026) → his opinion on one draft: `post` is the id, `verdict` says what he pressed, `text` is what he wrote (may be empty):
- `like`: goes to the editor in chief as a strong argument for a yes. The rights gate and open `needs` stay.
- `change`: the desk in `agent` makes exactly that, with Tasarım, Video or Fotoğraf if needed. Then a new picture for the control room, a new decision (`tools/decide.mjs`) and the rights gate. The evening shift makes no posts: it leaves the comment `new` for the morning.
- `drop`: a stop. `node tools/campaign.mjs stop <id>` (it replaces the post when its day needs one) and push, at once, in every shift. If the post is already `approved`, the same; if it is already out, say so in the reply and ask him in the chat before deleting.
If the draft was approved meanwhile and is not out yet, `change` still counts: set it back to `draft`, change it, check it again.
**Every comment gets an answer:** `db_write` merge on the note with `ifVersion`: `state: "done"`, `reply` (one or two plain English sentences: what changed, or why not), `by` (desk id), `done_at` (ISO). He reads it under the draft, or under "What became of your comments".
What he says about taste goes into `lessons.md` the same minute. **Nobody waits for his comment:** a draft without one goes its normal way, and no comment is ever asked for.

**A note is never an approval,** whatever it says. Approval comes from the rights gate under autopilot, or from Bertuğ's own message in the chat.

## At the end of a shift: report back, one sync, two small things

0. **Report back, every shift, also when there was nothing to do:** `node tools/jobs.mjs ran "Morning meeting"` (or `"News and comments"`, `"Evening shift"`), commit, push.
   **One sync a shift, at the very end.** The page reads the calendar live by itself; `meta/live` is only the copy for when that fails.
   90 minutes after its start a shift that did not report shows as a problem on Bertuğ's page. Run `node tools/jobs.mjs` too: late jobs are yours to solve or to name in your last message.
1. **Sync (calendar, numbers, radar, lessons):** commit and push first, then `node tools/control.mjs`. It names missing pictures: make them (720 px wide JPEG `control-room/p/<visual>.jpg`,
   Reels also `<id>.mp4`, 720 px, under 3 MB, silent when Instagram adds the music, with the real sound when `own_sound` is set; another version of a draft as `<id>-2.jpg`, it shows beside the first), then add only the new files with `publish_files` in patch mode and run `node tools/control.mjs uploaded <files>`, which notes them in `control-room/on-page.json`. **Pictures first, calendar second:** the page reads a new calendar entry within minutes of a push, so put the files on the page before you push the entry, also outside a shift and for every changed picture or video (29 Dec 2026: Bertuğ opened a draft two minutes before its video was there). Without the claude-artifacts tools: the next shift does it, the page says "not on the page yet". Then run `node tools/control.mjs` again: it must say that all pictures are made and on the page. Then `db_get` `meta/live` **with `as_file: true`** for its version (without it the whole document, 65,000 tokens, lands in your conversation; never open that file) and
   `db_write_files` with `{op: "set", path: "meta/live", file_path: "<repo>/out/control/live.json", ifVersion}`. Never write posts or numbers by hand: the page shows only this document.
2. **Desks that worked:** `agents/<id>`, field `now`: one short true line on what it did or is waiting for. No shift times in it, the page adds them. `state`: on · idle · wait · off.
3. **Log:** `log/<yyyymmdd>-<hhmm>-<desk>` with `at` (ISO with offset), `agent`, `text`: one plain sentence. Never log work that did not happen.

Also: something only he can decide → `ask: "<the question>"` on the item in campaign.json (shows under "Needs you"). A job only he can do → `meta/todo` `items: [{title, why}]`.
Shift times and the account status live in `clients/doksanland/room.json`. Instagram's Account Status is not in the API: he sends a screenshot, write the date there.
Other jobs (follows, tests, renewals) come from `clients/doksanland/jobs.json` and stand under "Other jobs planned".
Desk ids: yonetmen, gundem, trend, magazin, sanat, mizah, yasam, yapay, nostalji, repost, fotograf, tasarim, video, hikaye, haklar, yayin, analitik, topluluk, teknik, oneri, konuk.
   `meta/claude` is written by Bertuğ on the page Usage (his Claude week in percent): read it, never overwrite it.
English for the page's text, Turkish for the posts. No commenter names, no secrets.

## iPhone widget

Bertuğ has a widget in the look of this page (artifact https://claude.ai/artifact/HYPyvaqx9VZQFcUsEbsbG5, code in `iphone-widget/`). It reads live.json from the branch `live` and the pictures
`control-room/p/<visual>.jpg` from `main`; a tap on a post or a number opens the control room. So: every new post's picture is committed there **before or with** the calendar entry (Reels: `<id>-1.jpg`),
and the line on the photo is at most 50 characters. Change the widget itself only when he asks.
