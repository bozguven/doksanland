# Share rule: other people's photos and videos

Read on 27 Dec 2026 after Bertuğ's question ("even bbc even le monde… do they do the same?"). Facts with sources; the rules stay in brief.md and permission-mail.md. We are not lawyers.

## How others get them

- **Agencies.** Our volleyball news (N72) was no video: Volleyball World's list, retold everywhere. Euronews Türkçe showed an Associated Press photo with AP's copyright line, TGRT Haber ran the text of İHA. They have contracts; we have none.
- **BBC:** always seeks the owner's consent, even where an exception could be argued; public interest can be an exception (its guidance on user-generated and social media content, read in a mirror copy).
- **Turkish newsrooms** (NewsLabTurkey, 2021): Gazete Duvar pays AA, ANKA and Reuters; Evrensel asks the owner and does not use what it cannot clear.
- **Rolling news** sometimes runs first and sorts it out later (Tow Center study). Websites embed the post; an Instagram page cannot embed.
- **Le Monde:** its video team searched social media and sometimes wrote to the people who filmed (EPJT magazine). Nothing found on how it clears rights.

## What applies to us

- **News exception (FSEK 37):** parts of a work, for news of the day, no more than the information needs. Entertainment and promotion fall outside, so it is weak for a humor page.
- **Quotation (FSEK 35):** a closed list, not a general "fair use". In law a credit is not a permission: that is the risk Bertuğ takes, knowingly for videos since 27 Dec and for everything since 28 Dec 2026.
- **Money:** up to three times the fee (FSEK 68). Real case: a news site paid 3,000 TL for six agency photos (Yargıtay 11. HD, 24 June 2026, unfair competition).
- **Instagram:** its terms allow closing an account that infringes repeatedly; we found no published number. Separately, a page whose last 30 days are mostly other people's work is not recommended to strangers.
  A real line of ours can make a clip count as original; it does not replace the permission.

## The rule: post first, delete if the owner objects (Bertuğ, 27 Dec 2026 for videos, 28 Dec 2026 for everything)

He was told the risk for videos on 27 December: reports can come before we delete, and Instagram can close accounts that repeat it. On 28 December he widened it: "stop worrying about sharing things and getting permissions and start sharing everything". Nobody is asked first any more, by mail or by message.

**What:** any public photo or video that makes the post better: from Instagram, X, a news story, an office, a museum, an artist, a brand, a film's own page. Our line adds something of ours; a plain credit under it is enough.
**Still never** (few, and each for a reason):
- news and stock agencies (AA, DHA, İHA, Reuters, AP, AFP, Getty) and paparazzi: they send bills for every use. The tool refuses them. The same event nearly always has a photo by the place, the person or a visitor.
  **Not meant: a scene of a series or film.** The channel owns it, we name the channel, also when an agency sells the same still (Bertuğ, 29 Dec 2026: "You will use this scene. Everyone does so you will use it")
- music videos and concert films of a label or a television channel (Instagram mutes or removes them) · ad clips.
  **Not meant: somebody singing or playing live, filmed by themselves, the place or a guest.** Those go out with the real sound (Bertuğ, 29 Dec 2026)
- private accounts and what a friend sent · recognisable children · accidents, violence, somebody humiliated · off-limits topics
- an owner who said no before, or whose bio says "no repost" · a cut or covered watermark

**Also the five owners we asked before 28 December** (Bertuğ, 29 Dec 2026: "do this for everyone everypost even tho we asked overrule and start using, if we receive a no then you delete it"): their work is used like everybody's, nobody waits for the answer. Put `permissions: ["<id>"]` on the post, so that a no in `permissions.json` stops or deletes it. A no is a no, at once.

**Photos:**
1. **Whose is it?** The photographer, or the page or office that published it as its own. Unknown after one round: another photo of the same thing.
2. **The file:** `gh api -X POST repos/bozguven/doksanland/actions/workflows/viral.yml/dispatches -f ref=main -f 'inputs[key]=<name>' -f 'inputs[handle]=<owner>' -f 'inputs[link]=<the Instagram post, or picture addresses with commas>'`. It puts `share-<name>-1.jpg` … and a contact sheet `clip-<name>.jpg` into the private inbox.
3. **Register** in `photos.json`: `"source": "shared"`, `"owner": "@…"` or the name, `"page"` (the owner's post or the article that names the owner), `"file": "share-<name>-1.jpg"`, `"license": "none (share rule)"`, `"shows"`, `"people"`, `"checked"`; a famous person: `"person"`, and on the item `hook` and two `sources`.
   **A still out of a video** that the workflow already fetched: `"file": "share-<name>-1.jpg"` and `"still": {"clip": "clip-<name>.mp4", "at": 25.33, "crop": "720:900:0:120"}`. The render job cuts it by itself; nothing has to be uploaded.
4. Caption: `Fotoğraf: <owner>`, written exactly as in `owner`. On a story, which has no caption, small at the bottom (`by`).
5. Gate, editor, autopilot as for every post.

**No file?** The run is green and says `NO FILE: <why>` in the log. That is an answer, not a fault: a green run alone does not mean that the file is there. Red means that something is broken (desk Teknik).

**Videos:**
0. **TV, series, films, matches: yes** (Bertuğ, 28 Dec 2026: "get rid of the 2 lets share these - everyone does"). He was told that Instagram often removes them by itself and that a removal counts against the page. So we give them the best chance:
   from the official account of the channel, producer or club · one moment, 10 to 12 seconds, never a whole scene, a goal reel or an ending · our line on it, which makes it a joke of ours · no song under it, better our own music from Instagram's library · channel and title in the caption.
   Instagram removes one: `node tools/permissions.mjs object <post id> "<channel>"`, never upload it again, one line to Bertuğ.
1. **Who filmed it?** The owner's own post, not the page that shared it. Unknown after one round of searching: share it all the same (Bertuğ, 29 Dec 2026, decision card: "Yes, share clips like this").
   Then `owner` is the page where we found it, `maker_searched` in clips.json says when and where we looked, and the caption says it openly: `Video: @page sayfasından. İlk çekeni bulamadık, seninse yaz, adını ekleyelim.` The maker writes: add the name, or delete at once on a no. Every other limit on this page stays.
2. **The file:** `gh api -X POST repos/bozguven/doksanland/actions/workflows/viral.yml/dispatches -f ref=main -f 'inputs[key]=<name>' -f 'inputs[handle]=<owner>' -f 'inputs[link]=<the owner's post>'`
   (Meta's official API, professional accounts only). It puts `clip-<name>.mp4` and a contact sheet into the private inbox. Tested on 27 Dec 2026: most pages give the file (heterosavar 13 of 14 videos, uberkuloz 48 of 49), some never (nuri.cetin 0 of 50); `key=probe` with handles counts it. 
   **Always this workflow, for every desk** (Bertuğ, 28 Dec 2026: "this is perfect, we must use this all the time"). "Do not scrape Instagram" in a prompt means lists and bulk; one picked video through this workflow is allowed. Try it before you write that a video can't be had, and before you ask Bertuğ for a file.
   **The backup (Bertuğ, 28 Dec 2026: "find a way to get the video without needing me", then "Yes"):** only when the API can't see the account ("Invalid user id": not a professional one), the same workflow fetches that one public video with yt-dlp (open source, public domain licence). One video that a desk or a chooser picked, never in bulk, never with a login, cookies or a password, and only when the uploader is the owner we named.
   He was told that Instagram's terms do not allow automatic downloads. The API sees the account but gives no file (sound copyrighted or downloads off)? Then the backup is not used: Repost button or our own version.
   **Bio and post text:** the workflow saves them as `clip-<name>.txt` in the inbox. No bio in it (a personal account)? Put the post on the list at the top of `follow-list.md` the same minute: the daily follow round (09:26 Paris, needs his Mac) looks at the profile. So pick such a video at least two days before its date.
3. **Register** in `clips.json`: `"source": "viral"`, `"owner": "@…"`, `"page"`, `"file": "clip-<name>.mp4"`, `"why"` (where it is everywhere), `"license": "none (viral rule)"`, `"shows"`, `"people"`, `"checked"`, `"sound"` and `"sound_what"`; a famous person: `"person"`, and on the item `hook` and two `sources`.
4. **Reel** as always (desk Video), 12 to 25 seconds, never under 10; **15 to 35 when people came for the sound: joke first, then the line leaves and the music goes on** (Bertuğ, 29 Dec 2026). Never the whole video. **Sound: listen first. People came for the sound (somebody sings, plays, speaks, a crowd)? The real sound stays, also when it is a song** (Bertuğ, 29 Dec 2026; `.claude/skills/ses`, "Real sound first"): `"sound": "real"` in clips.json, `own_sound`, no library music. Library music only on clips with an added song or nothing to hear. Caption: `Video: @owner`.
5. **Rights gate, editor, autopilot** as for every post. No extra yes from Bertuğ.

`tools/viral.mjs` checks this in autopilot and again in the publisher: owner named, no agency, owner never said no, and at most two posts in three of two weeks (Bertuğ, 28 Dec 2026; Instagram stops recommending pages that mostly show other people's work).

**How much, and does it work?** The aim across all desks is `shared` in `room.json` (40% at the start); analitik follows it every Monday (`learned.md`, table "Whose work") and it moves with the numbers. A clip or still of TV, series, film or a match gets `"kind": "screen"` in clips.json or photos.json, so it is counted on its own.

**Somebody objects**, to a photo or a video (comment, mail, or Bertuğ passes on a message or a notice from Instagram): `node tools/permissions.mjs object <post id> "<owner>"`, push at once, thank them, never argue. The publisher deletes within minutes; clip and owner are closed for good.
**Brake:** two such deletions within 30 days pause all shared work until Bertuğ says go on (`viral_go: "<date>"` at the top of clips.json). Only he can say it.
