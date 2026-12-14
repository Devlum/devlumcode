#!/usr/bin/env bash
# Builds every Devlum Code binary and packs the release assets into ./release:
#   devlum-<os>-<arch>[-baseline][-musl].tar.gz (.zip on Windows), install.sh, install.ps1, SHA256SUMS.
# Usage: script/devlum-release.sh 1.2.3   (run on Linux; Bun cross-compiles every target)
set -euo pipefail
version="${1:?usage: script/devlum-release.sh <version>}"
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/release"
rm -rf "$out" && mkdir -p "$out"

# A version without 0.0.0- builds the "latest" channel, so every release shares the same local data.
(cd "$root/packages/cli" && OPENCODE_VERSION="$version" bun run build)

for dir in "$root"/packages/cli/dist/cli-*/; do
  target="$(basename "$dir")"
  target="devlum-${target#cli-}"
  if [ -f "$dir/bin/devlum.exe" ]; then
    (cd "$dir/bin" && zip -q "$out/$target.zip" devlum.exe)
  else
    tar -czf "$out/$target.tar.gz" -C "$dir/bin" devlum
  fi
done
cp "$root/packages/devlum/install/install.sh" "$root/packages/devlum/install/install.ps1" "$out/"
(cd "$out" && sha256sum -- * > SHA256SUMS)
ls -lh "$out"
