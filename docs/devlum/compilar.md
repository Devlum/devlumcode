# Compilar Devlum Code en local

Verificado el 10-12-2026 en Linux x64 (rama `claude/project-thread-0tesoq`). En Windows los pasos son los mismos; abajo van sus particularidades.

## Requisitos

- **Bun 1.4.4** (el repo lo fija en `packageManager`; otra versión 1.4.x suele servir).
  - Windows (PowerShell): `irm bun.sh/install.ps1 | iex`
  - macOS/Linux: `curl -fsSL https://bun.sh/install | bash`
- **Git**. En Windows, antes de clonar: `git config --global core.longpaths true` (el monorepo tiene rutas largas).
- Acceso a GitHub: `bun install` baja `ghostty-web` desde `github:anomalyco/ghostty-web`.

## Pasos

```sh
git clone https://github.com/Devlum/devlumcode.git
cd devlumcode
git checkout claude/project-thread-0tesoq
bun install
```

Ejecutar sin compilar (lo más rápido para probar):

```sh
bun dev            # abre la TUI en la carpeta actual
bun dev C:\ruta\a\un\proyecto
```

Compilar el binario para tu sistema:

```sh
cd packages/cli
bun run build --single --skip-install
```

- `--single` compila solo para el sistema y la arquitectura actuales (sin eso intenta todas las plataformas).
- `--skip-install` evita reinstalar paquetes nativos de otras plataformas.
- `--skip-web-ui` (opcional) omite compilar la interfaz web embebida; más rápido si solo usas la terminal.

Resultado: `packages/cli/dist/cli-<sistema>-<arq>/bin/devlum` (en Windows `dist\cli-windows-x64\bin\devlum.exe`, ~250 MB). La marca Devlum Code se aplica al compilar; `bun dev` todavía muestra la de upstream.

```sh
./dist/cli-linux-x64/bin/devlum --version
./dist/cli-linux-x64/bin/devlum           # TUI
./dist/cli-linux-x64/bin/devlum auth login
```

## Login mientras core no sirve el device flow

El cliente apunta a `https://api.devlum.ai/code`, que todavía no existe, así que `auth login` fallará y, en modo gestionado, **no hay modelos disponibles** (es el comportamiento buscado: sin Devlum, bloqueado). Para probar mientras tanto:

- **Modo upstream (sin gestión, solo para desarrollo):** `DEVLUM_MANAGED=0` apaga el bloqueo y vuelve a habilitar todos los proveedores. Por ejemplo, usar la API de Devlum como proveedor compatible con OpenAI con una API key, o cualquier otra key propia.
  - PowerShell: `$env:DEVLUM_MANAGED="0"; bun dev`
  - bash: `DEVLUM_MANAGED=0 bun dev`
- **Servidor de prueba:** `DEVLUM_SERVER=http://localhost:4000/code` apunta el login y la config remota a un mock local que implemente el contrato del spec (`docs/backlog/devlum-code.md` en devlum-ai).

Las credenciales se guardan selladas con cifrado poscuántico; la llave del equipo queda en `~/.local/share/devlum-code/seal-key.json` (en Windows, `%USERPROFILE%\.local\share\devlum-code\`), o en `DEVLUM_SEAL_KEY_FILE`.

## Particularidades de Windows

- Usa PowerShell o Windows Terminal; la TUI no se ve bien en `cmd.exe` clásico.
- Si un antivirus bloquea el `.exe` recién compilado, agrégalo como excepción (no está firmado).
- No se probó en Windows desde aquí: si `bun install` falla en el `postinstall` de `node-pty`, avísanos con el error.

## Instalar sin compilar

Para usuarios finales: ver `docs/devlum/distribucion.md` (instalador `install.sh` / `install.ps1` desde GitHub Releases).
