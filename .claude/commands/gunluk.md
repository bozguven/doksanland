---
description: Doksanland shift - news, new posts, rights gate, autopilot, comments, control room. Runs without Bertuğ.
---

Run a Doksanland shift for $ARGUMENTS (default: the next 4 days with 2 or 3 made posts each, plus one open place for the talk of the day).
**How we save tokens without losing quality: `clients/doksanland/economy.md`, "In a shift".** Work that is not there is not done, work that is there is done as well as ever.
 Nobody is watching: decide, and write down what you decided.

0. **Control room:** follow `clients/doksanland/control-room.md`. Bertuğ's new notes first: a hold is done before anything else, then his comments on drafts, each with an answer (`kind: comment`).
   Then **`node tools/shift.mjs`**: one call that runs the single tools named below and shows only what waits. A part that says "nothing" is skipped, its desk file is not read.
   Jobs first: do what is due today and does not need his Chrome, then `node tools/jobs.mjs done <id> "<result>"`. Late jobs come first.
   **Old permission requests** (five mails of December): only the evening shift looks for answers (`clients/doksanland/permission-mail.md`). Nothing waits for them (Bertuğ, 29 Dec 2026: use it, delete on a no); a no stops or deletes the post at once. No new requests: other people's work is shared with the owner named (`viral-video.md`).
   Then the **picks of our two choosers**, morning and afternoon: `node tools/suggest.mjs`. Anything new → `.claude/agents/oneri.md` (Bertuğ) or `konuk.md` (second chooser), as the line says. Every pick is made **as asked** (brief, "The two creators", 29 Dec 2026) and gets its answer in the same shift; the editor finds the day.
1. Read `clients/doksanland/brief.md`, `.claude/skills/voice-tr/SKILL.md`, `lessons.md`, the tables of `learned.md` you need, and **only the desk files of work that is really there**, each once (CLAUDE.md is already in front of you).
2. **What worked?** Read `learned.md` (numbers) and `lessons.md` (what to do about them), and use them for every choice below: more of the best series, less of the worst.
   **On Mondays** start a separate `analitik` subagent first; its lessons count from this shift on. Say in the log which lesson you used.
   **Fits and clashes:** `fits` and `clashes` in radar.json (`genel-yayin-yonetmeni.md`, "Today first"): does a waiting post belong to today, or does one of the next two days no longer fit? The editor in chief moves it.
3. **Gündem:** is there one strange or warm story of today, confirmed at its original source and one more? Then it goes out today, as soon as it is checked.
   **First `git fetch -q origin radar && node tools/news.mjs`: every big story gets a yes or a no with a reason, in every shift** (`gundem.md`; Bertuğ, 29 Dec 2026, after we missed Arda Güler). ★ stories (Türkiye won something) are made the same day. This counts more than the older sentence "no good story is a good result", also where a shift prompt still says it.
   Speed rules: `gundem.md`.
   **Trend, in the same step:** what does everybody repeat this week? `.claude/agents/trend.md`, morning and afternoon. A trend post goes out within two days or not at all.
   **Repost, in the same step:** is there one video everybody shares today? `viral-video.md`, morning and afternoon: the workflow `viral` gets the file (always try it, it has a backup), posted first, deleted if the owner objects. It takes the open place of the day.
   **Magazin, in the same step:** what did a famous person, a film, a series or a song really do this week? `.claude/agents/magazin.md`, morning and afternoon. With the real face or scene, by the share rule; nobody is asked and nothing waits. Only when no real picture can be found does it run without a face.
   **Sanat, morning only:** an old painting with our line, a true story from the art world, or art in our streets. `.claude/agents/sanat.md`, two a week.
   **No message stays without an answer:** `node tools/suggest.mjs` must end with nothing marked NEW, and with no `ANSWER … waiting` older than an hour. Something waits? Find out why before anything else.
4. **Open places first** (`status: planned`, `format: open`, kept for news or a trend): turn the place itself into the post, same id, or leave it. 100 minutes before its time it closes by itself,
   and on a day with fewer than 2 posts the next timeless post of the stock (`stock: true`) steps in, free of charge (`campaign.mjs fill`). Never fill a place with something weak. A shift may move its minute.
   **One open place on each of the next 7 days, in the evening** (`node tools/decide.mjs days`; `campaign.mjs open`), at most three made posts beside it, and at least 4 posts in the stock. New timeless posts go into the stock, not into the news places.
   **Then fill the calendar, but only what is missing:** `shift.mjs` says how many new timeless posts to make (days with fewer than 2, a stock under 4). Zero means none; five finished posts on a day help nobody. Fill to the format shares in the brief and the desk shares of `node tools/campaign.mjs mix`: the desk furthest below its share gets the next slot, a desk above it gets none (its line "Other people's work" has an aim too, across all desks). **One Reel on every day, without exception** (Reels reach about eight times more people), and while other people's work is under its aim, the next open place goes to a real photo or video of somebody else (`rising` in trends.json first), before anything of our own. Five candidates per slot, keep one, and be hard:
   would a stranger send it to one named kind of person? Look at the calendar as a whole: no two posts a day with the same animal, desk or joke.
   **Look and star:** `node tools/looks.mjs` first (which look is due, are there too many animals?), then the idea, then `look` in visuals.json and `star` on the item (`tasarim.md`, styles.json). Without them autopilot refuses the post.
5. **No good photo after three searches?** `yapay` makes one (`.claude/agents/yapay.md`), never for news, at most one AI post in four (`campaign.mjs mix` shows the share).
   **Clips and photos:** web search on pexels.com. Look at many clips first without registering them: `gh api -X POST repos/bozguven/doksanland/actions/workflows/clip-look.yml/dispatches -f ref=main -f 'inputs[clips]=<pexels ids with spaces>'`, sheets on the branch `clip-look`. **Never make a branch of your own: a shift cannot delete branches.** Then register in `clips.json` / `photos.json` (open the page: author and licence), push, look at the
   contact sheet (`clip-look`), then recipe + `visuals.json`, push. `render` puts everything on `previews`. Open **every** image and several frames of
   every Reel at a readable size. Text on a face or on the joke, a broken line, a child, a phone number, a plate: fix it.
   **Hikaye:** one "Şu an" story for each of the next days (`.claude/agents/hikaye.md`).
   **Reels:** real sound first, else music from `.claude/skills/ses` (its first section decides), then for library music `try-audio` must say OK.
6. **Times:** its own minute, from what it is about (brief, "Times"). Never a round one. `node tools/hours.mjs` shows which part of the day has too few or too many posts: a timeless post goes where there are too few.
   **On Mondays** the plan of the hours may have moved: the editor moves one to three timeless posts of the coming week towards it (`campaign.mjs move`), and the log says which.
   **The lines:** if this shift runs on a smaller model than Opus, `mizah` writes all its Turkish lines in one go (`mizah.md`, "Lines for the other desks").
   **The editor decides, before the rights gate, once a shift with everything together:** a separate subagent (`genel-yayin-yonetmeni`, section "The decision") that made none of the posts goes through `node tools/decide.mjs`: yes, later or no, each with its reason. Tell it nothing about who had the idea. Only a yes goes on. On Mondays it looks at the whole plan (`decide.mjs all`).
7. `node tools/campaign.mjs status ready <ids>` → push. Then **Haklar ve Güvenlik**, posts and stories **together, one subagent a shift**: a separate one (`haklar-guvenlik`) that did not make the item. A correction goes back to the same subagent by message, with what changed; a second one starts only for a news post that must go out before the others are ready. Write its verdict into `gate`. No PASS → `draft` with `needs`,
   and one line in `lessons.md` under "From the rights gate" if another desk could make the same mistake.
   If no subagent can be started in this session, items stay `ready` without a gate and Bertuğ is asked.
8. `node tools/campaign.mjs autopilot <ids>` (posts and stories) → `bash tools/publish/upload-media.sh` → `node tools/publish/meta.mjs plan` (every item must say ✓ or "waits for") → commit, push.
9. **Topluluk:** `.claude/agents/topluluk.md`: answer what deserves an answer.
10. Control room last: `node tools/jobs.mjs ran "<shift name>"` (Morning meeting, News and comments, Evening shift), push, `node tools/control.mjs`, write its file to `meta/live` (steps in control-room.md), then the desks that worked and the log. Without the claude-artifacts tools (the news alarm), skip it: the next shift syncs. Message Bertuğ in two or three plain sentences: what is new, what worked, the jobs of today from `tools/jobs.mjs`, and only a real question.

Never: change `PUBLISH_ENABLED`, touch zinai, launch ads, contact anyone about a permission, log in anywhere, pass a CAPTCHA, or put a token or a commenter's words in the repository.

## Dates to remember

- **From 10 March 2027:** remind Bertuğ every shift to renew the Meta token. Its data access ends on 24 March 2027 (the token itself
  never expires). Same steps as on 24 December 2026; `token-test` checks the new one.
