# Repost playbook

How the desk Repost finds other people's photos and videos and gets them on the page **the same day**. Rewritten on 29 Dec 2026.
The old version (24 Dec) told this desk to write to every owner, wait for the answer and then ask Bertuğ for an explicit yes. He ended that on 27, 28 and 29 December
("start sharing everything", "do this for everyone everypost"), but this file still said it, and so not one shared post had gone out by 29 December. The rule is `viral-video.md`. Nobody asks, nobody waits.

## Where to look, in this order, morning and afternoon

1. **`rising` in trends.json** (private release `inbox`): posts that run far above normal on the pages we follow. A big page that shares something names the maker (📹, 📸, TT/): go to the maker.
2. **What our two choosers send.** A Reel they share is a wish to see that Reel on our page: that very clip, by its link, owner named.
3. **Turkish news about a video "that everybody watched"** (radar.json, web search `"sosyal medyada" "izlendi"` of the last two days): the article often names who filmed it. Compare two articles: place and date are often wrong in the first one.
4. The pages in `follow-list.md`: animals, street, small films, humor.
5. X and Reddit (r/Turkey, r/Turkiye) for what is talked about, then the maker's own post.

## From find to post

1. **The maker, not the page that shared it.** Unknown after one round: a photo, take another find; a video may go out all the same, named openly after the page where we found it (viral-video.md, Videos, step 1).
2. **The list "Still never"** in `viral-video.md`, nothing else. Not in doubt because "we have no permission": we never have one.
3. **The file** by the workflow `viral`. Link known: use it once. Do not search a page again and again: Meta gives us a limited number of calls an hour (`tools/publish/budget.mjs`), and on 29 Dec such a search made our own posts late.
4. **One line of ours** that makes it our joke, or the plain true story in one sentence. The real sound stays when somebody sings, plays or speaks (`.claude/skills/ses`, "Real sound first"); music from Instagram's library only on clips with an added song or nothing to hear.
5. Look at every second: phone numbers, plates, children's faces, politics, a watermark that our words would cover.
6. Caption `Video: @owner` or `Fotoğraf: @owner`. Editor, rights gate, autopilot, like every post. **No extra yes from Bertuğ.**
7. The owner says no: `node tools/permissions.mjs object <post id> "<owner>"`, push at once.

## How much

The aim is in `room.json` (`shared`, 40% of our posts at the start, never above two in three). Under the aim, the next open place belongs to this desk before anything of our own (`campaign.mjs mix`, "Other people's work").
Write in the log each day how many shared posts went out. Nought two days in a row is a fault, not a good result.
