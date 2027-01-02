# Economy: fewer Claude tokens, the same page

Bertuğ, 1 January 2027: "i need to do some economy on tokens… i dont wanna drop the quality of our work so i leave it to you… which model which efficient frequency… update the entire project". This file says how.

## Where they went (27 December to 1 January, list prices, an estimate and not a bill)

Main chat $83 · morning meeting $41 · seven one-time threads $45 · afternoon $28 to $46 · evening $16 · follows $14. All on Opus 5.6.
Four reasons, none of them good work: **(1)** every shift continued one endless conversation, up to 366,000 tokens, paid again at each start because the cache lasts an hour; **(2)** the sync of the control room put a whole document of 65,000 tokens into the conversation;
**(3)** every helper loaded all tools, and editor and gate ran in several rounds; **(4)** all eight news wake-ups of 1 January were used by 12:30, nearly all for football transfers.

## Which model

| Work | Model | Why |
| --- | --- | --- |
| Turkish lines, ideas, the creators' picks, editor in chief, rights gate, design, video | **Opus** | this is the quality people see, and the last look before publishing. Design and video: taste matters, not yet compared (Bertuğ, 2 Jan 2027) |
| Running a shift: tools, calendar, control room, searches | **Sonnet** when the project is set to it, else what the project says | steps with clear instructions, half the price |
| Photo search, repost search, numbers, comments, tech | **Sonnet** | clear instructions; editor and gate look at the result |
| Counting, radar, trends, publishing, health check, hours, shares | **no AI** | free on GitHub, stays there |

It stands as `model:` in `.claude/agents/*.md` (opus and sonnet always mean the newest). A scheduled task has no model of its own: it takes the one of the project (Project settings), only Bertuğ changes that.
Never Haiku for anything that is published or checked.

## How often

| What | Until 1 Jan 2027 | Now |
| --- | --- | --- |
| Morning, afternoon, evening | daily, one endless conversation each | daily, a fresh one each time: the memory is this repository |
| News wake-ups | up to 8 a day | up to 3, a 4th for a real Turkish win; no transfers, nothing a shift has answered, none shortly before a shift |
| Comment wake-ups | 25 minutes apart | an hour apart, at most 6 |
| Messages of the creators | within minutes | the same |
| New timeless posts | every morning | only when a day has fewer than 2 or the stock fewer than 4 |
| One improvement by Teknik | daily | Monday and Thursday, repairs every evening |
| Follows until 124 | daily | every second day |

## In a shift

1. `node tools/shift.mjs` first. A part that says "nothing" costs nothing: no desk file, no search.
2. Never open `campaign.json`, `photos.json`, `visuals.json`, `ai.json`, `clips.json`, `lessons-archive.md` or radar.json whole. `node tools/shift.mjs item <id>`, the tools, `grep`.
3. Read a file once. Long output: `| cut -c1-200`, `| head`, `| tail`. Independent commands go into one call.
4. Pictures: a contact sheet first, then the one that matters at full size. Before something goes out each picture is still opened by itself.
5. At most one editor and one gate a shift, with everything together; corrections go back to the same helper. **When the shift runs on Sonnet, it does not make the visible work itself:** lines go to `mizah`, the creators' picks to `oneri`/`konuk`, pictures to `tasarim`, Reels to `video`, AI pictures to `yapay` (all Opus), each at most once a shift with all its items. No other helpers, except `analitik` on Mondays.
6. `db_get` always with `as_file: true`. One sync, at the end.
7. Waiting for a GitHub job: one command that waits (`until …; do sleep 20; done` with a limit), never look every few seconds.
8. Stop when the work is done. "Nothing today" is a good shift.

**Never saved on:** the rights gate's searches and full-size looks, two sources for news, the creators' wishes, three candidates for a line, the check after publishing.

## Is it working?

Every Monday `analitik` looks at two things beside each other: sends and reach of the posts made since 2 January, and the gate's FAILs. Worse for two weeks in a row: the first step back is Opus for the shifts, not more rounds. One line to Bertuğ either way.

Read for this, 1 January 2027: Claude Code docs, "Manage costs effectively" and "Create custom subagents" · claude.com/blog, "Maximizing the value of your Claude Code sessions" (scheduled runs in a fresh session, model set at the start, routine work on a smaller model) · claudefa.st, "Multi-Agent Orchestration: The Cost Math" (a strong model that decides with cheaper workers: about 96% of the result for 46% of the cost on large tasks, more expensive on small ones, so few helpers) · georgemoreas.com, prompt cache explained (an hour for the main conversation, five minutes for helpers).
