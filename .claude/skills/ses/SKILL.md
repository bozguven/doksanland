---
name: ses
description: Doksanland's sound. Which music goes under which kind of Reel, how to find it in Instagram's own library and how to put the line on the right note. Use for EVERY Reel, before the recipe is written.
---

# Ses: small life, grand music

Our sound is a real orchestra playing something famous and serious under something tiny and silly. The music never winks. The joke is that it takes the
tea, the penguins and the cat completely seriously. People should know it is us with their eyes closed.

## Real sound first (Bertuğ, 29 Dec 2026)

"we must've used the real music cause that's what people wanna hear when Dua Lipa is singing there… you must change this habit, where the sound is important you have to leave the sound."

**Ask before anything else: did people come for the sound?** Somebody sings, plays, speaks or laughs, a crowd shouts, an animal makes its noise, the line is spoken: then the clip's own sound stays, also when it is a song. No library music over it, not even quietly.
- `clips.json`: `"sound": "real"` and `"sound_what"` in a few words. `added` = somebody laid a song over the clip; `none` = nothing worth hearing. Only for those two we choose music from the table below. The approval and the publisher refuse a shared clip without this field, and a `real` one with library music.
- `campaign.json`: `"own_sound": true`, no `audio`. Recipe: `clip_audio: 1`; with `shots`: `"sound": {"start": …}`, one unbroken piece of the sound under all shots, and the main shot in time with the lips. Never chop a song into bits.
- Cut for the ear: start just before the voice comes in, end on the end of a phrase. No text over the mouth.
- **Joke first, then the music (Bertuğ, 29 Dec 2026: "do our joke about balcony but then show the audience some more of the music").** Such a Reel runs 15 to 35 seconds, or as long as the clip is when it is shorter:
  1. Seconds 0 to 5 or 8: the best picture and our line. The sound runs from the first frame.
  2. Then the line leaves for good and the singing goes on, best with the chorus. Change the picture every 2 to 4 seconds (the singer, the audience, the place), the voice in time with the lips.
  3. End on the end of a phrase or on the best face, never in the middle of a word.
  Easiest way: pick a stretch of the clip where the joke pictures and the singing face follow each other anyway; then every shot is in time by itself (N51, `videos/recipes/n51.json`).
  Check the first frame of every shot with a blur: a number that is readable for one frame is readable.
  More seconds are more frames to check: look at every shot for glasses, children, plates and phone numbers. Clips of TV, series, films and matches stay at 10 to 12 seconds (viral-video.md). All other Reels: 12 to 25 (`.claude/agents/video.md`, "Length").
- Instagram may mute a known song in somebody's video. Then the post stays or goes by Bertuğ's word; it is no reason to put other music over it beforehand.
- The table below is for silent clips, photos and clips with an added song. A music video or a concert film of a label stays off the page (viral-video.md).

## What the numbers say (Dec 2026)

- Comedy videos against the same account's usual views (Blossom, 4,060 videos on TikTok and Instagram, medians, a link and not a proof):
  trending sound 14.5x · **slow or emotional music 12.3x** · upbeat music 4.1x · talking 2.6x · the scene's own noise 1.5x · **generic stock music 1.5x**.
- So: never a "funny" stock tune, never music we synthesise ourselves (Bertuğ on 24 Dec 2026: "really bad", and he was right), never a Reel without sound.

## Where it comes from

For music that we add: only **Instagram's Audio API** (Meta's own, songs cleared for apps like ours). The song is attached when the Reel goes out; it is never inside our file.
`gh api -X POST repos/bozguven/doksanland/actions/workflows/audio.yml/dispatches -f ref=main -f 'inputs[queries]=mozart|swan lake'`, then read the run's log.
Empty query = what is trending in that library. `id:<audio id>` = loudness every 0.2 s.
It is Instagram's cleared library, not the chart. Chart songs are not in it.
**Not allowed:** `original_sound` results that are somebody's upload of a known song (a remix, a cover, a film line); a song downloaded from anywhere;
Spotify, YouTube.

## Which music for which Reel

| The Reel | Mood | Start with (audio id) |
| --- | --- | --- |
| Two people, a small battle: guests, tea, the bill, "son lokma" | fate knocks | Beethoven 5, 10 s cut (1679656679152719): motif at 0.0 and 2.4 s |
| A group on the way: lunch, commute, the queue | march | March of the Toy Soldiers (1951570361813593) |
| Small ones, late ones, confused ones | tiptoe | Dance of the Swans (1404312610977270) |
| Somebody grand who isn't: a cat, a guest's glass, a boss | court | Eine kleine Nachtmusik (1430515457327745), Waltz of the Flowers (2124222354497919) |
| Attack, chaos, everybody at once | gallop | Trepak (1767024680073772), William Tell (452136139871082, quiet start), Can Can (830902541258912, quiet start) |
| Rain, snow, longing, Sunday evening | slow | Vivaldi Winter 2 (599254820508511), Satie Gymnopédie (271420880465004, very quiet), Clair de Lune (1214305965663814, very quiet) |
| A plan, a crime, sneaking to the fridge | sneaking | Mountain King (647628397410806, starts after 3.4 s), Barber of Seville (671461094197409, quiet) |
| A big entrance, a victory over nothing | ballroom | Blue Danube (4650417888346814), Vivaldi Allegro (247227693060059) |
| Real sound matters: singing, playing, speaking, a crowd, an animal | none | `own_sound: true` in campaign.json, `clip_audio` in the recipe |

When a trending song in the library fits the joke by itself, take it: that is the only thing that beats this table.

## How

1. Choose the music **before** the recipe. It always starts at its first second, so only its first 10 seconds exist for us.
2. Measure: `starts_at` under 0.5 s and louder than about -30 dB in the first 3 s. A quiet start is a silent Reel.
3. Two lines: the second line comes **on** the musical answer (`id:` shows where). One line: from the first frame.
4. `campaign.json`: `"audio": {"id": "...", "title": "...", "artist": "...", "alt": "<second choice id, same rules: it goes out unseen if the first is refused>", "source": "Instagram Audio API"}`. Recipe without `tune`
   and `sound`. The publisher refuses a Reel with neither `audio` nor `own_sound`.
5. `gh api -X POST .../workflows/try-audio.yml/dispatches -f ref=main -f 'inputs[ids]=N20'`: the last line of the log must say `RESULT: OK` (a green run alone proves nothing). `Media upload has failed` on every song: the Reel is not on `previews` yet, wait for `render`. It never publishes. Works for drafts too, as soon as `render` has put the Reel on `previews`: so test before the rights gate, not after.
   **OK only means that the song exists. It does not mean that anybody hears it** (N13 and N22 went out silent on 25 Dec 2026). After every Reel the publisher asks Instagram for `media_audio_type` and writes it into `published.instagram_reel.sound`: `MUSIC` is right. Anything else stops all Reels with a song by itself until the one with `audio.proof` went out as `MUSIC`. Never set `proof` on two Reels at once. Songs only arrive when Instagram fetches the video from publish-media (`video_url`), never with a direct upload. Proven with N41 on 25 Dec 2026: `MUSIC`, and the song's name stands under ours on the live Reel.
6. Not the same piece twice within 10 Reels. The Music table in `clients/doksanland/learned.md` shows which pieces get sent: with "fair" trust or better it beats the table above.
7. No boosting a Reel with music as an ad without a new check (the songs are cleared for posts).
8. We measure but can't hear. The control room (Planner, "Music of the coming Reels") links every song to `https://www.instagram.com/reels/audio/<id>/`; for a piece not in this table, say so in the shift's last message.
   His ear wins: write what he says here.

## His ear so far

- 29 Dec 2026, about the Dua Lipa pub Reel (N144) and the balcony singer (N51), both with library music: wrong, the real singing belongs there.
- 28 Dec 2026, about "Le Moulin De Bristol" (Yann Falquet, N123, a pigeon that goes round and round): "Checked the music it is good".
- 25 Dec 2026, about the morning shift: "the music is good for 3 reels". He did not name them; most likely the three new pieces: Sugar Plum Fairy (N22), Dance of the Reed Flutes (N25), The Swan (N26).
- Plucked, synthesised tune: "really bad". Gone for good.
