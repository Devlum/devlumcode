#!/usr/bin/env bash
# Devlum Code installer for macOS and Linux.
#   curl -fsSL https://github.com/Devlum/devlumcode/releases/latest/download/install.sh | bash
#   ... | bash -s -- --version 0.1.0
# Installs `devlum` in ~/.devlum/bin (DEVLUM_INSTALL_DIR to change it) and adds it to PATH.
set -euo pipefail
repo="${DEVLUM_RELEASES:-https://github.com/Devlum/devlumcode/releases}"
dir="${DEVLUM_INSTALL_DIR:-$HOME/.devlum/bin}"
version=""
modify_path=true
while [ $# -gt 0 ]; do
  case "$1" in
    -v|--version) version="${2#v}"; shift 2 ;;
    --no-modify-path) modify_path=false; shift ;;
    -h|--help) sed -n '2,5p' "$0" 2>/dev/null || true; exit 0 ;;
    *) echo "Opción desconocida: $1" >&2; exit 1 ;;
  esac
done

case "$(uname -s)" in
  Darwin) os=darwin ;;
  Linux) os=linux ;;
  *) echo "Sistema no soportado: $(uname -s). En Windows usa install.ps1." >&2; exit 1 ;;
esac
case "$(uname -m)" in
  x86_64|amd64) arch=x64 ;;
  arm64|aarch64) arch=arm64 ;;
  *) echo "Arquitectura no soportada: $(uname -m)" >&2; exit 1 ;;
esac
# Rosetta reports x64 on Apple Silicon: prefer the native build.
if [ "$os" = darwin ] && [ "$arch" = x64 ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = 1 ]; then arch=arm64; fi
target="$os-$arch"
if [ "$arch" = x64 ]; then
  avx2=false
  if [ "$os" = linux ] && grep -qwi avx2 /proc/cpuinfo 2>/dev/null; then avx2=true; fi
  if [ "$os" = darwin ] && sysctl -n hw.optional.avx2_0 2>/dev/null | grep -q 1; then avx2=true; fi
  [ "$avx2" = true ] || target="$target-baseline"
fi
if [ "$os" = linux ] && { [ -f /etc/alpine-release ] || ldd --version 2>&1 | grep -qi musl; }; then target="$target-musl"; fi

base="$repo/latest/download"
[ -n "$version" ] && base="$repo/download/v$version"
asset="devlum-$target.tar.gz"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
echo "Descargando Devlum Code ($target)…"
curl -fsSL "$base/$asset" -o "$tmp/$asset"
curl -fsSL "$base/SHA256SUMS" -o "$tmp/SHA256SUMS"
expected="$( (grep " $asset\$" "$tmp/SHA256SUMS" || true) | cut -d' ' -f1)"
actual="$( (command -v sha256sum >/dev/null && sha256sum "$tmp/$asset" || shasum -a 256 "$tmp/$asset") | cut -d' ' -f1)"
if [ -z "$expected" ] || [ "$expected" != "$actual" ]; then echo "La descarga no coincide con SHA256SUMS; no se instaló." >&2; exit 1; fi
mkdir -p "$dir"
tar -xzf "$tmp/$asset" -C "$dir"
chmod 755 "$dir/devlum"

if [ "$modify_path" = true ] && ! echo ":$PATH:" | grep -q ":$dir:"; then
  line="export PATH=\"$dir:\$PATH\""
  case "$(basename "${SHELL:-bash}")" in
    zsh) rc="$HOME/.zshrc" ;;
    fish) rc="$HOME/.config/fish/config.fish"; line="fish_add_path $dir" ;;
    *) rc="$HOME/.bashrc" ;;
  esac
  mkdir -p "$(dirname "$rc")"
  grep -qsF "$line" "$rc" || printf '\n# Devlum Code\n%s\n' "$line" >> "$rc"
  echo "Agregado a PATH en $rc (abre una terminal nueva)."
fi
echo "Listo: $dir/devlum. Ejecuta «devlum» en la carpeta de tu proyecto e inicia sesión con Devlum AI."
