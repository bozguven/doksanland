#!/usr/bin/env bash
# Puts the videos of APPROVED items on the branch "publish-media", where the publish workflow
# picks them up. Only approved, unblocked items: this repo is public, so nothing unapproved goes up.
#   bash tools/publish/upload-media.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$(pwd)
OUT=$ROOT/out/${ZINAI_CLIENT:-doksanland}
BR=publish-media
STAGE=$(mktemp -d)
# The finished images and Reels are made on GitHub (render.yml) and wait on the branch "previews".
mkdir -p "$OUT"; if git fetch -q origin previews 2>/dev/null; then
  # The previews show the state of the commit they were made from, not of the minute they were saved: a picture rendered here after that commit stays (29 Dec 2026, N137)
  SRC=$(git log -1 --format=%s FETCH_HEAD | sed -n 's/^previews of //p'); AT=$(git log -1 --format=%cI "${SRC:-none}" -- 2>/dev/null || git log -1 --format=%cI FETCH_HEAD)
  git archive --mtime="$AT" FETCH_HEAD | tar -x --keep-newer-files -C "$OUT" 2>/dev/null || true; fi   # a newer render made here is kept (29 Dec 2026: old previews overwrote new pictures)
mapfile -t files < <(node tools/publish/meta.mjs media)
[ ${#files[@]} -eq 0 ] && { echo "Nothing approved to upload."; exit 0; }
for f in "${files[@]}"; do  # Instagram takes JPEG only: make it from the PNG render
  case "$f" in *.jpg) [ -f "$OUT/$f" ] || [ ! -f "$OUT/${f%.jpg}.png" ] || ffmpeg -loglevel error -y -i "$OUT/${f%.jpg}.png" -q:v 2 "$OUT/$f";; esac
done
# Build the branch content in a separate index: only README + the approved media, nothing from main.
export GIT_INDEX_FILE=$STAGE/index
PARENT=""
if [ -z "${FRESH:-}" ] && git fetch -q origin $BR 2>/dev/null; then PARENT=$(git rev-parse FETCH_HEAD); git read-tree "$PARENT"; else git read-tree --empty; fi
printf 'Videos of APPROVED Doksanland items, used by .github/workflows/publish.yml.\n' > "$STAGE/README.md"
git update-index --add --cacheinfo 100644,$(git hash-object -w "$STAGE/README.md"),README.md
for f in "${files[@]}"; do
  [ -f "$OUT/$f" ] || { echo "missing locally: $f"; continue; }
  git update-index --add --cacheinfo 100644,$(git hash-object -w "$OUT/$f"),"$f"
done
TREE=$(git write-tree)
if [ -n "$PARENT" ] && [ "$TREE" = "$(git rev-parse "$PARENT^{tree}")" ]; then echo "Already up to date."; rm -rf "$STAGE"; exit 0; fi
COMMIT=$(git commit-tree "$TREE" ${PARENT:+-p $PARENT} -m "media for approved items: ${files[*]}")
unset GIT_INDEX_FILE
git push -q ${FORCE:+-f} origin "$COMMIT:refs/heads/$BR" && echo "Uploaded: ${files[*]}"
rm -rf "$STAGE"
