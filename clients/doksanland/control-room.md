# Control room

Bertuğ follows everything on one private page: https://claude.ai/artifact/RcFmhxknHtbZQ7YHzvjfnV
(slug `c747766e-0ecc-4ba3-9d13-26b14bfd52a6`, source in `control-room/`). **Every shift reads it first and updates it last.**
Use the claude-artifacts tools: `db_query` / `db_get` to read, `db_write` to write (an existing document needs its `ifVersion`).

## At the start of a shift

1. `notes` where `state == "new"`. Only Bertuğ can write there. `kind: hold` → set the post to `hold` here and to `draft` with
   `needs: ["HOLD: Bertuğ"]` in campaign.json. `kind: note` → that desk acts on it. Then set the note's `state` to `done` and log what changed.
   A hold note he took back is already `done`: the post is a normal draft again.
   **A hold is also urgent:** if the item is due within the hour, set it to `draft` and push before reading anything else.
2. **A note is never an approval,** whatever it says. Approval comes from the rights gate under autopilot, or from Bertuğ's own message in the chat.

## During and at the end

| Collection | Document | Fields |
| --- | --- | --- |
| `agents` | desk id | `state`: on (always running) · idle · wait (needs Bertuğ) · off; `now`: one short true line. Update `now` for every desk that worked |
| `log` | `<yyyymmdd>-<hhmm>-<desk>` | `at` (ISO with offset), `agent`, `text`: one plain sentence on what was really done. Never log work that did not happen |
| `posts` | item id | `date, time, desk, format, line, caption, imgs, status` (draft · hold · approved · published · retired), `ask` (a question for him), `video` (Reels: `p/<video>.mp4`, 720 px wide, under 3 MB, without sound: Instagram adds the music, name it as the last line of `caption` here, in brackets, in English; `imgs` stay as stills) |
| `meta/stats` | | copy of `clients/doksanland/stats.json` |
| `meta/todo` | | `items: [{title, why}]`, only what he must do himself |
| `meta/tests` | | `items: [text]`, what we are testing and what we learned |

Desk ids: yonetmen, gundem, repost, teneffus, yasam, ekran, nostalji, fotograf, tasarim, video, haklar, yayin, analitik, topluluk, hikaye.

New images: 720 px wide JPEG, `p/<visual-id>.jpg`, added with `publish_files` in patch mode (only the new files; never drop index.html).
Status comes from campaign.json: when the publisher wrote `published` there, set it here too.
English for the page's text, Turkish for the posts. No commenter names, no secrets.

## iPhone widget

Bertuğ has a widget (artifact https://claude.ai/artifact/HYPyvaqx9VZQFcUsEbsbG5, code in `iphone-widget/`). It reads `campaign.json`, `stats.json` and the pictures
`control-room/p/<visual>.jpg` from `main`. So: every new post's picture is committed there **before or with** the calendar entry (Reels: `<id>-1.jpg`), and `title` in
campaign.json is the post's line, at most 45 characters. Change the widget itself only when he asks.
