#!/bin/sh
# Merge upstream OpenCode into a throwaway branch and report conflicts. See docs/devlum/fork.md.
set -e
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream https://github.com/anomalyco/opencode
git fetch upstream dev
branch="sync/$(date +%Y%m%d)"
git checkout -b "$branch"
if ! git merge --no-edit upstream/dev; then
  echo "Conflicts (each must be inside a devlum-patch hook):"; git diff --name-only --diff-filter=U; exit 1
fi
bun install --ignore-scripts
(cd packages/core && bunx tsc --noEmit -p . && bun test test/credential.test.ts)
(cd packages/devlum && bun test)
echo "Sync OK on $branch. Check: grep -rn devlum-patch packages"
