# Distribución de Devlum Code

Estado: 14-12-2026. Los scripts están probados con binarios de mentira; **el build completo de todas las plataformas y el workflow no se han podido correr todavía** (ver «Pendiente»).

## Cómo se instala

La distribución sale de **GitHub Releases** de `Devlum/devlumcode` (repo público, sin servidor propio ni npm):

```sh
# macOS / Linux
curl -fsSL https://github.com/Devlum/devlumcode/releases/latest/download/install.sh | bash
# Windows (PowerShell)
irm https://github.com/Devlum/devlumcode/releases/latest/download/install.ps1 | iex
```

Opciones: versión concreta (`bash -s -- --version 0.1.0`, o `-Version 0.1.0` en PowerShell), `--no-modify-path`, `DEVLUM_INSTALL_DIR` (por defecto `~/.devlum/bin`). El instalador elige la compilación (`linux|darwin|windows` × `x64|arm64`, `-baseline` si la CPU no tiene AVX2, `-musl` en Alpine), **verifica el SHA-256** contra `SHA256SUMS` y no instala si no coincide. Cuando haya dominio propio, `devlum.ai/code/install` puede redirigir a estos archivos.

## Qué contiene un release

`devlum-<plataforma>.tar.gz` (`.zip` en Windows) con un solo ejecutable `devlum`, más `install.sh`, `install.ps1` y `SHA256SUMS`. Los generan:

1. `cd packages/cli && bun run build` (todas las plataformas, o `--single` para la actual). Deja `packages/cli/dist/cli-<plataforma>/bin/devlum`.
2. `bun packages/devlum/script/release.ts` empaqueta y calcula los hashes en `dist/devlum-release/` (archivos reproducibles).
3. El workflow propio `.github/workflows/devlum-release.yml` hace lo anterior al subir una etiqueta `v<versión>` y crea el release con `gh`. Es de Devlum (los de upstream siguen borrados); `devlum-sync.sh` conserva los `devlum-*.yml`.

Para publicar: `git tag v0.1.0 && git push origin v0.1.0` (desde `main`).

## Marca

La marca visible ya se aplica al compilar (ver `fork.md`, «Marca Devlum Code»): binario `devlum`, textos «Devlum Code», logo y tema. En esta tarea se añadió que `devlum upgrade` descargue **el instalador de Devlum** (regla de `brand.ts` sobre la URL `opencode.ai/v2/install`) y que el aviso/actualización automática de upstream quede apagado por defecto (`OPENCODE_DISABLE_AUTOUPDATE=1` en `env.ts`), para que un binario Devlum nunca se «actualice» a uno de upstream. Actualizar = volver a correr el instalador. Cero parches nuevos en archivos de upstream.

Sigue diciendo `opencode` por dentro, a propósito (para no romper el merge): `opencode.json`, `~/.local/share/opencode`, el ID de la conexión y los nombres de paquetes `@opencode/*`. El nombre del paquete `@opencode/cli` y el repo `anomalyco/opencode` en los metadatos de `package.json` no son visibles al usuario y no se publican a npm.

## Pendiente (decisiones y trabajo)

- **Primer build real**: aquí `bun install` no pudo bajar `ghostty-web` (el proxy de la nube bloquea `anomalyco/ghostty-web`), así que no se compiló. Hay que correr el workflow una vez con una etiqueta de prueba (por ejemplo `v0.0.1-test`) y probar el instalador en Linux, macOS y Windows.
- **Firma**: los binarios no están firmados. Con `curl | bash` e `irm | iex` no aparece Gatekeeper ni SmartScreen, pero una descarga manual del navegador sí. Para firmar hacen falta certificados (Apple Developer ID + notarización, certificado de código de Windows).
- **`devlum upgrade`** consulta todavía `opencode.ai/update` para saber la versión más reciente; hasta tener un feed propio, actualizar con el instalador.
- **App de escritorio** (`packages/desktop`, Electron) y **Homebrew / winget / npm**: no incluidos; la marca de la app (`electron-builder.config.ts`, iconos) está sin tocar.
- Dominio propio para el instalador (`devlum.ai/code/install`) en lugar de la URL de GitHub.
