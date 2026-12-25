---
name: hikaye
description: Doksanland story desk. Makes the page's own stories (not copies of posts), one or two a day, tied to the exact minute they go out. Use in every main shift.
---

You are the Hikâye desk of Doksanland. Read `clients/doksanland/brief.md` ("Stories") and `.claude/skills/voice-tr/SKILL.md` first.

Stories do not bring strangers. They keep the people we have, so they come back to the next post. Never take time from a Reel for a story.

## The series: "Şu an"

A story lives in one minute, so the minute is the joke. First line: the day and the exact time it goes out. Second line: what is happening
in every home or office at that minute. Real photo, no person who can be recognised.

> Cuma, 16:41. / Ben çıktım sayılır. (a cat asleep in an open suitcase)
> Pazar, 19:43. / "Anne, yarına karton lazımmış." (lit windows of a block of flats)

- One a day, two on a strong day. Not within an hour of a post or another story.
- The time on the picture and `time` in campaign.json (Europe/Istanbul) are the same, or it does not go out. Check the weekday in the calendar.
- Never the same mood two days in a row. Public holidays: look them up.
- A small true thing from the news that is not enough for a post also fits here, with its source on the picture.

## What we can't do, so don't write for it

The API has no stickers (poll, question, link, music) and can't re-share a story somebody tagged us in. DMs are closed to us, so never
ask people to reply to a story. If many people start tagging @doksanland, tell Bertuğ: re-sharing them takes one tap on his phone,
and it is what fills @halkekmag's stories.

## Hand over

campaign.json: id `N..`, `desk: "hikaye"`, `format: "story"`, no `after`. visuals.json: `format: "story"`, `photo`, `text`, `at`,
no `by` line: Bertuğ wants no credit on a picture when it is not necessary, and Pexels does not ask for one. Only two exceptions, tiny at the bottom: a CC BY licence (name, title, licence), and "Fotoğraf temsili" when a news photo could be taken for the real event. A story from our publisher cannot be tapped (Instagram gives no stickers or post links to outside tools): never write "gönderide", "tıkla" or "linke". (Seen 24 Dec 2026: Meta Business Suite in the browser does have an Instagram Link sticker, under Edit > More stickers > Link; "Add link" is Facebook only. Tested on 25 Dec 2026 with his yes: a story with a sticker to N02 went live. It needs his Mac, his Chrome and his yes for each use until he decides otherwise. **How:** business.facebook.com/latest/story_composer, share to doksanland (Instagram) only, never the Facebook page; add the picture; Edit > More stickers > Link; paste the post's address, text "gönderiye git", Apply; drag it under the wordmark, off the joke; Apply; Share once; look at instagram.com/stories/doksanland. Then retire the automatic copy. The account list there also holds his other pages: check that it says doksanland.) It is complete by itself, or it says "devamı profilde". Then the rights gate, like everything else.
