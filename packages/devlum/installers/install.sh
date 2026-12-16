#!/usr/bin/env bash
# Devlum Code installer for macOS and Linux. Downloads the release archive from GitHub, checks its SHA-256 and puts
# the `devlum` binary in ~/.devlum/bin. See docs/devlum/distribucion.md.
set -euo pipefail

REPO="${DEVLUM_REPO:-Devlum/devlumcode}"
INSTALL_DIR="${DEVLUM_INSTALL_DIR:-$HOME/.devlum/bin}"
version="${VERSION:-}"
no_modify_path=false

usage() {
  cat <<USAGE
Devlum Code installer

Usage: install.sh [options]

Options:
  -h, --help              Show this help
  -v, --version <version> Install a specific version (e.g. 0.1.0). Default: latest
      --no-modify-path    Do not edit shell config files

Examples:
  curl -fsSL https://github.com/$REPO/releases/latest/download/install.sh | bash
  curl -fsSL https://github.com/$REPO/releases/latest/download/install.sh | bash -s -- --version 0.1.0
USAGE
}

while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    -v|--version)
      [ -n "${2:-}" ] || { echo "Error: --version needs a value" >&2; exit 1; }
      version="${2#v}"; shift 2 ;;
    --no-modify-path) no_modify_path=true; shift ;;
    *) echo "Warning: unknown option '$1'" >&2; shift ;;
  esac
done

case "$(uname -s)" in
  Darwin*) os=darwin ;;
  Linux*) os=linux ;;
  *) echo "Unsupported system: $(uname -s). On Windows use install.ps1." >&2; exit 1 ;;
esac

case "$(uname -m)" in
  x86_64|amd64) arch=x64 ;;
  aarch64|arm64) arch=arm64 ;;
  *) echo "Unsupported architecture: $(uname -m)" >&2; exit 1 ;;
esac

# An x64 shell on Apple Silicon (Rosetta) should still get the native build.
if [ "$os" = darwin ] && [ "$arch" = x64 ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = 1 ]; then
  arch=arm64
fi

musl=false
if [ "$os" = linux ]; then
  if [ -f /etc/alpine-release ] || { command -v ldd >/dev/null 2>&1 && ldd --version 2>&1 | grep -qi musl; }; then
    musl=true
  fi
fi

# The default x64 build needs AVX2; older CPUs get the baseline build.
baseline=false
if [ "$arch" = x64 ]; then
  if [ "$os" = linux ] && ! grep -qwi avx2 /proc/cpuinfo 2>/dev/null; then baseline=true; fi
  if [ "$os" = darwin ] && [ "$(sysctl -n hw.optional.avx2_0 2>/dev/null || echo 0)" != 1 ]; then baseline=true; fi
fi

target="$os-$arch"
[ "$baseline" = true ] && target="$target-baseline"
[ "$musl" = true ] && target="$target-musl"

for tool in curl tar; do
  command -v "$tool" >/dev/null 2>&1 || { echo "Error: '$tool' is required" >&2; exit 1; }
done

if [ -n "${DEVLUM_BASE_URL:-}" ]; then
  base="$DEVLUM_BASE_URL"   # a mirror or a local test server
elif [ -n "$version" ]; then
  base="https://github.com/$REPO/releases/download/v$version"
else
  base="https://github.com/$REPO/releases/latest/download"
fi

archive="devlum-$target.tar.gz"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "Downloading Devlum Code ($target)..."
curl -fSL --connect-timeout 15 -o "$tmp/$archive" "$base/$archive" || {
  echo "Error: could not download $base/$archive" >&2
  echo "Check the version and that this platform ($target) has a build." >&2
  exit 1
}
curl -fsSL --connect-timeout 15 -o "$tmp/SHA256SUMS" "$base/SHA256SUMS" || {
  echo "Error: could not download the checksum file" >&2; exit 1
}

expected="$(awk -v f="$archive" '$2 == f || $2 == "*" f { print $1 }' "$tmp/SHA256SUMS")"
[ -n "$expected" ] || { echo "Error: $archive is not in SHA256SUMS" >&2; exit 1; }
if command -v sha256sum >/dev/null 2>&1; then
  actual="$(sha256sum "$tmp/$archive" | awk '{print $1}')"
else
  actual="$(shasum -a 256 "$tmp/$archive" | awk '{print $1}')"
fi
[ "$expected" = "$actual" ] || { echo "Error: checksum mismatch, not installing" >&2; exit 1; }

mkdir -p "$INSTALL_DIR"
tar -xzf "$tmp/$archive" -C "$tmp" devlum
install -m 755 "$tmp/devlum" "$INSTALL_DIR/devlum"
echo "Installed: $INSTALL_DIR/devlum ($("$INSTALL_DIR/devlum" --version 2>/dev/null || echo unknown version))"

if [ "$no_modify_path" = false ]; then
  case ":$PATH:" in
    *":$INSTALL_DIR:"*) ;;
    *)
      line="export PATH=\"$INSTALL_DIR:\$PATH\""
      case "$(basename "${SHELL:-}")" in
        zsh) rc="${ZDOTDIR:-$HOME}/.zshrc" ;;
        bash) rc="$HOME/.bashrc"; [ -f "$rc" ] || rc="$HOME/.bash_profile" ;;
        fish) rc="" ;;
        *) rc="$HOME/.profile" ;;
      esac
      if [ -n "$rc" ]; then
        grep -qsF "$INSTALL_DIR" "$rc" || printf '\n# Devlum Code\n%s\n' "$line" >> "$rc"
        echo "Added $INSTALL_DIR to PATH in $rc. Open a new terminal."
      else
        echo "Add this to your fish config: fish_add_path $INSTALL_DIR"
      fi
      ;;
  esac
fi
echo "Run: devlum"
