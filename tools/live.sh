#!/usr/bin/env bash
# Puts out/control/live.json on the branch "live": the control room page and the iPhone widget read it from there. Runs on GitHub only.
set -e
node tools/control.mjs
rm -rf /tmp/live && mkdir /tmp/live && cp out/control/live.json /tmp/live/ && cd /tmp/live
git init -q -b live && git add live.json
git -c user.name=doksanland-live -c user.email=live@users.noreply.github.com commit -qm "live"
git push -qf "https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}" live
