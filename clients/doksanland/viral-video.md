# Viral videos: how the big pages get them, and what we do

Read on 27 Dec 2026 after Bertuğ's question ("even bbc even le monde… do they do the same?"). Facts with sources; the rules stay in brief.md and permission-mail.md. We are not lawyers.

## How others get them

- **Agencies.** Our volleyball news (N72) was no video: Volleyball World's list, retold everywhere. Euronews Türkçe showed an Associated Press photo with AP's copyright line, TGRT Haber ran the text of İHA. They have contracts; we have none.
- **BBC:** always seeks the owner's consent, even where an exception could be argued; public interest can be an exception (its guidance on user-generated and social media content, read in a mirror copy).
- **Turkish newsrooms** (NewsLabTurkey, 2021): Gazete Duvar pays AA, ANKA and Reuters; Evrensel asks the owner and does not use what it cannot clear.
- **Rolling news** sometimes runs first and sorts it out later (Tow Center study). Websites embed the post; an Instagram page cannot embed.
- **Le Monde:** its video team searched social media and sometimes wrote to the people who filmed (EPJT magazine). Nothing found on how it clears rights.

## What applies to us

- **News exception (FSEK 37):** parts of a work, for news of the day, no more than the information needs. Entertainment and promotion fall outside, so it is weak for a humor page.
- **Quotation (FSEK 35):** a closed list, not a general "fair use". A credit is not a permission.
- **Money:** up to three times the fee (FSEK 68). Real case: a news site paid 3,000 TL for six agency photos (Yargıtay 11. HD, 24 June 2026, unfair competition).
- **Instagram:** its terms allow closing an account that infringes repeatedly; we found no published number. Separately, a page whose last 30 days are mostly other people's work is not recommended to strangers.
  A real line of ours can make a clip count as original; it does not replace the permission.

## The rule: post first, delete if the owner objects (Bertuğ, 27 Dec 2026)

He chose this on a decision card that named the risk: copyright reports can come before we delete, and Instagram can close accounts that repeat it. It replaces "ask first" for viral videos only.
Photos, faces on photos, drawings, film stills and logos keep their own rules (brief, permission-mail.md). His earlier "let's wait" on the dance clip (openmike-dance, birfilm-chuck) stands.

**Which videos:** one that is everywhere now, on the public account of an adult or a page. Our line must add something: cover it, and if the Reel says the same, it is not a post.
**Never, also under this rule:** private accounts and what a friend sent · children · accidents, violence, somebody humiliated · off-limits topics · TV, film, series, music videos and league or match footage (big owners have them removed by machine) ·
news agency video · a bio that says "no repost" · a cut or covered watermark · an owner who said no before.

1. **Who filmed it?** The owner's own post, not the page that shared it. Unknown after one round: only our own version.
2. **The file:** `gh api -X POST repos/bozguven/doksanland/actions/workflows/viral.yml/dispatches -f ref=main -f 'inputs[key]=<name>' -f 'inputs[handle]=<owner>' -f 'inputs[link]=<the owner's post>'`
   (Meta's official API, professional accounts only). It puts `clip-<name>.mp4` and a contact sheet into the private inbox. Tested on 27 Dec 2026: most pages give the file (heterosavar 13 of 14 videos, uberkuloz 48 of 49), some never (nuri.cetin 0 of 50); `key=probe` with handles counts it. No file there: Repost button or our own version. We do not download it another way.
3. **Register** in `clips.json`: `"source": "viral"`, `"owner": "@…"`, `"page"`, `"file": "clip-<name>.mp4"`, `"why"` (where it is everywhere), `"license": "none (viral rule)"`, `"shows"`, `"people"`, `"checked"`; a famous person: `"person"`, and on the item `hook` and two `sources`.
4. **Reel** as always (desk Video), 7 to 12 seconds, not the whole video. Sound: Instagram's library, or `own_sound` when the sound is the joke and holds no song. Caption: `Video: @owner`.
5. **Rights gate, editor, autopilot** as for every post. No extra yes from Bertuğ per video.

`tools/viral.mjs` checks this in autopilot and again in the publisher: owner named, owner never said no, at most one post in four of two weeks (Instagram hides pages that mostly show other people's work).

**Somebody objects** (comment, mail, or Bertuğ passes on a message or a notice from Instagram): `node tools/permissions.mjs object <post id> "<owner>"`, push at once, thank them, never argue. The publisher deletes within minutes; clip and owner are closed for good.
**Brake:** two such deletions within 30 days pause all viral videos until Bertuğ says go on (`viral_go: "<date>"` at the top of clips.json). Only he can say it.
