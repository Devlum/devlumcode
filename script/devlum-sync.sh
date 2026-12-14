#!/bin/sh
# Merge upstream OpenCode into a throwaway branch and report conflicts. See docs/devlum/fork.md.
set -e
# Paths Devlum removed on purpose (upstream CI, templates and git hooks). They stay removed after every sync.
# .github/TEAM_MEMBERS, release/, nix-hashes/ and assets/ stay: the build and tests read them.
REMOVED=".github/workflows .github/actions .github/ISSUE_TEMPLATE .github/pull_request_template.md .github/CODEOWNERS .husky"
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream https://github.com/anomalyco/opencode
git fetch upstream dev
branch="sync/$(date +%Y%m%d)"
git checkout -b "$branch"
git merge --no-commit --no-ff upstream/dev || true
# Drop whatever upstream changed or added under the removed paths (modify/delete conflicts included).
# Devlum's own workflows (.github/workflows/devlum-*.yml) are kept: they are saved first and restored after.
keep=$(mktemp -d)
cp .github/workflows/devlum-*.yml "$keep"/ 2>/dev/null || true
for path in $REMOVED; do
  git rm -rq --cached --ignore-unmatch -- "$path" >/dev/null
  rm -rf -- "$path"
done
if ls "$keep"/devlum-*.yml >/dev/null 2>&1; then
  mkdir -p .github/workflows && cp "$keep"/devlum-*.yml .github/workflows/ && git add .github/workflows/devlum-*.yml
fi
rm -rf "$keep"
conflicts=$(git diff --name-only --diff-filter=U)
if [ -n "$conflicts" ]; then
  echo "Conflicts (each must be inside a devlum-patch hook):"; echo "$conflicts"; exit 1
fi
git commit --no-edit
bun install --ignore-scripts
(cd packages/core && bunx tsc --noEmit -p . && bun test test/credential.test.ts)
(cd packages/devlum && bun test)
echo "Sync OK on $branch. Check: grep -rn devlum-patch packages"
