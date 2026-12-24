---
description: Daily Doksanland newsroom run - check the news, draft the next open slots with real photos, render them, and show Bertuğ what to approve.
---

Run the Doksanland newsroom for $ARGUMENTS (default: every open slot, 13:00 and 20:30 Istanbul, in the next 2 days).

0. **Control room:** follow `clients/doksanland/control-room.md`: read Bertuğ's new notes first, update desks, log, posts and numbers last.
1. Read `CLAUDE.md`, `clients/doksanland/brief.md`, `.claude/skills/voice-tr/SKILL.md`, `campaign.json`, and the desk files in `.claude/agents/`.
   Work through the desks yourself, one after another, or with subagents when the session allows it.
2. **Gündem first, every time.** Then the desk the mix needs most (see the shares in the brief; Nostalji at most 2 in 10).
   Three candidates per slot, pick one, write one line on why it won.
3. **Fotoğraf:** add search phrases to `clients/doksanland/photo-requests.txt`, push, and read the results in the log of the `photo-search`
   workflow (or run `node tools/photos.mjs` where the network allows). Register the photo in `photos.json`.
4. **Tasarım / Video:** entries in `visuals.json` (and a recipe for a Reel), push. The `render` workflow puts the images on the branch
   `previews`. Fetch it, open **every** image, fix what is wrong, push again.
5. **Haklar ve Güvenlik** on each item. PASS → status `ready`. FAIL → `draft` with the reason in `needs`.
6. Commit and push `campaign.json`. Send Bertuğ the images and, per item: id · time · desk · the line · caption · photo credit · source · what he decides.
7. Never approve anything yourself. After his yes in the conversation: `node tools/campaign.mjs approve <ids>` →
   `bash tools/publish/upload-media.sh` → commit and push. The publisher posts at the time in the calendar.

## Dates to remember

- **From 10 March 2027:** remind Bertuğ every shift to renew the Meta token. Its data access ends on 24 March 2027 (the token itself
  never expires). Same steps as on 24 December 2026; `token-test` checks the new one.
