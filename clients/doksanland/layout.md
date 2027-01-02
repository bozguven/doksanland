# Layout of the repository

Moved out of CLAUDE.md on 2 January 2027 (economy.md). New file, tool or workflow: one line here.

```
clients/doksanland/
  brief.md          source of truth; brief-desks.md its second part (Stories, Parody, Famous people, Art, AI people), read by section
  campaign.json     the calendar: id, date, time (Europe/Istanbul), desk, format (post|carousel|reel|story),
                    mode, title, caption_tr, visuals, credit, needs, status, approval, published ids
  ai.json           every AI picture we asked for, with the words we gave
  photos.json       every photo we may use: source, licence, photographer
  clips.json        every video clip we may use: source, licence, author
  visuals.json      every image: the photo, the line on it, the layout
  styles.json       our eighteen looks, eleven letterings and the limits for variety (tools/looks.mjs; desk Tasarım, new look every Sunday)
  learned.md        our numbers by desk, format, music, hour (tools/learn.mjs, after every count)
  permissions.json  every request to use somebody's work, and its answer (tools/permissions.mjs, rules in permission-mail.md)
  viral-video.md    the share rule for other people's photos and videos: steps, limits, what the law and Instagram say
  suggestions.json  what became of our two choosers' picks, in our own words (tools/suggest.mjs); the picks themselves are private, in the draft release `inbox`
  konuk-notes.md    the second chooser's own taste, only for the desk konuk
  services.json     everything we run on, its plan and its limit; usage.json: what we used (tools/usage.mjs, no AI). Page Usage of the control room
  news-log.json     our yes or no to every big story, with the reason (tools/news.mjs)
  tech.json         the daily health check (tools/tech.mjs, tech.yml, free); shifts.md: copy of the shift prompts
  jobs.json         every promised job that is not a post, and when each shift last ran (tools/jobs.mjs)
  growth.md         the growth plan: friends, profile, ads, other platforms
  room.json         shift times and account status shown in the control room
  lessons.md        the shared notebook: what to do differently next time; lessons-archive.md the full words, for grep only
  economy.md        how we save Claude tokens: models, frequency, reading rules, numbers
.claude/agents/     genel-yayin-yonetmeni (editor) · gundem · trend · magazin (famous people) · sanat (art) · mizah · yasam · yapay (AI pictures) · nostalji · repost · oneri (Bertuğ's own picks, by direct message) · konuk (picks of a friend he trusts) · hikaye (stories)
                    · fotograf (photo editor) · tasarim (design) · video · haklar-guvenlik (rights gate) · analitik · teknik (health check, one improvement a day)
.claude/commands/   gunluk (daily newsroom run)
.claude/skills/     voice-tr · ses (sound) · hyperframes · hyperframes-cli · social
templates/photo.html real photo + one line, in one of eleven letterings (`type`)
templates/looks.html magazine cover, split, notice, road sign, note, numbers, plan, locked phone, receipt, one sentence, catalogue, hand-drawn line, museum, family message (fields at the top of the file)
templates/chat.html an open group chat in WhatsApp's colours, never its logo or name
templates/card.html chart jokes only: cover | text | list | tazo | chart, post 1080x1350 / story 1080x1920
render.mjs          node render.mjs doksanland [ids]  (CHROME_PATH=/usr/bin/google-chrome if Chromium can't download)
tools/shift.mjs     the start of every shift in one call; `item <id>` shows one post in full
tools/campaign.mjs  today | list | mix | stop (out, and a finished post takes its place) | move (editor in chief only) | pending | approve | status | board | pack
tools/viral.mjs     the checks for other people's photos and videos (rule: viral-video.md); viral.yml fetches them into the private inbox (API, then the backup yt-dlp)
tools/decide.mjs    the editor in chief's yes, later or no for every post, with the reason; `days` shows open places
tools/hours.mjs     how many posts in which part of the day: plan, reality, and the weekly change from our numbers (no AI)
tools/merge-data.py joins two versions of the calendar after a git conflict, post by post
tools/control.mjs   builds out/control/live.json, the one document the control room page shows (last step of every shift)
control-room/       the page itself (index.html) and its pictures
tools/video/        clip_reel.py (main format: one real clip, one line), photo_reel.py,
                    hf_reel.py (beat-synced Reels from a JSON recipe), wide_trailer.py, clip.py, beatcut.py
tools/publish/      meta.mjs (Instagram via Meta Graph API: post, carousel, reel, story), upload-media.sh
.github/workflows/  render.yml: renders on GitHub to the branch previews · photo-search.yml: licensed photo search ·
                    publish.yml: publishes approved items that are due (triggered every 5 min by cron-job.org) ·
                    community.yml: reads comments into the private draft release `inbox`, sends the replies written there ·
                    clip-look.yml: contact sheets of new clips · face-search.yml: free photos of famous people (branch face-look) · art-search.yml: free old artworks of museums (branch art-look) · stats.yml · peers.yml: how the big pages post ·
                    audio.yml: search Instagram's music · try-audio.yml: does Instagram accept Reel + song · trends.yml: rising Reels, phrases and sounds once an hour, no AI (draft release `inbox`) · radar.yml: news radar, public feeds every 5 minutes, no AI (branch radar)
out/doksanland/     renders (not in git); approved media go to the orphan branch publish-media
```

