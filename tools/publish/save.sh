#!/bin/bash
# Saves what the publisher wrote down (clients/) on main. A shift may push the calendar in the same minute: then both sides are joined
# post by post (tools/merge-data.py) instead of giving up. On 27 Dec 2026 it gave up, and what was published stayed unwritten.
git diff --quiet clients/ && exit 0
git config user.name "doksanland-publisher"; git config user.email "doksanland-publisher@users.noreply.github.com"
git add clients/ && git commit -qm "publisher: record published items [skip ci]" || exit 1
for n in 1 2 3 4 5; do
  git pull --rebase -q && git push -q && exit 0
  git rebase --abort 2>/dev/null
  if ! git pull -q --no-rebase --no-edit; then
    if git diff --name-only --diff-filter=U | grep -qvE '^clients/doksanland/(campaign|visuals)\.json$' || ! python3 tools/merge-data.py; then git merge --abort; sleep 5; continue; fi
    git add clients/ && git commit -q --no-edit
  fi
  git push -q && exit 0
  sleep 5
done
echo 'could not save'; exit 1
