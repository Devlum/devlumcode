# Devlum Code: cómo se mantiene el fork

Requisito de Lucas: **cualquier actualización de OpenCode upstream debe poder fusionarse fácilmente.**

## Reglas

1. Todo el código de Devlum vive en `packages/devlum` (`@devlum/code`) y en `docs/devlum/`. Nada de Devlum se escribe dentro de otros paquetes.
2. Un archivo de upstream solo se toca en un **punto de enganche**: 1–3 líneas, marcadas con el comentario `devlum-patch`, que llaman a `@devlum/code`.
3. Se prefiere configuración, variables de entorno y datos de la organización (config remota) antes que editar código. Ejemplo: sin modelos gratis se logra con `OPENCODE_DISABLE_FREE_MODELS=1`, fijado desde `packages/devlum/src/env.ts`, sin tocar el plugin.
4. No se reformatea ni se renombra ningún archivo de upstream. La marca visible (textos, binario, instalador) se cambia en un único commit mecánico aparte (`script/devlum-rebrand`, pendiente) que se vuelve a ejecutar tras cada sync, en vez de arrastrar ediciones a mano.
5. `grep -rn devlum-patch packages` debe listar exactamente los parches de la tabla.

## Lista de parches sobre upstream

| Archivo | Líneas | Para qué |
|---|---|---|
| `packages/cli/src/index.ts` | +1 | importa `@devlum/code/env` (variables por defecto) |
| `packages/core/src/console-access.ts` | +1 import, 1 cambiada | `defaultServer` apunta a Devlum |
| `packages/core/src/plugin/provider.ts` | +1 import, +2 al final | en modo gestionado solo queda el plugin de conexión Devlum |
| `packages/core/src/credential/sql.ts` | +1 import, 1 cambiada | la columna de credenciales se guarda sellada con cifrado poscuántico |
| `packages/core/package.json`, `packages/cli/package.json` | +1 c/u | dependencia `@devlum/code` |
| `package.json` (raíz) | −1 | sin script `prepare: husky` (no hay hooks de git) |
| `.github/workflows`, `.github/actions`, plantillas, `CODEOWNERS`, `.husky/` | borrados | sin Actions, plantillas ni hooks de upstream: Devlum crea los suyos. Se conservan `.github/TEAM_MEMBERS`, `release/`, `nix-hashes/` y `assets/` porque el build y los tests los leen |
| `bun.lock` | regenerado | no se resuelve a mano: `bun install` |

## Procedimiento de sincronización

```sh
git remote add upstream https://github.com/anomalyco/opencode   # una vez
script/devlum-sync.sh            # fetch + merge de upstream/dev en una rama sync/<fecha>
```

El script hace el merge en una rama aparte, regenera `bun.lock`, corre `tsc` de core y los tests de `packages/devlum` y credenciales, y lista cualquier archivo con conflicto. Si hay conflicto, siempre es en un punto marcado `devlum-patch`: se conserva el código nuevo de upstream y se vuelve a aplicar la línea de Devlum. Se hace merge (no rebase) para no reescribir el historial del fork.

Los Actions, plantillas y hooks (`.github/workflows`, `.github/actions`, `.husky/`, etc.) se borraron a propósito (pedido de Lucas: solo el código; CI y hooks propios se crearán aparte). Upstream las sigue editando, lo que daría conflictos de modificar/borrar en cada sync: el script los resuelve solo, borrando de nuevo todo lo que upstream cambie o agregue bajo esas rutas (variable `REMOVED`). Si Devlum crea sus propios workflows, que vivan en `.github/workflows/devlum-*.yml` y se cambie `REMOVED` para borrar solo los workflows de upstream.

## Prueba de merge (10-12-2026)

Ver resultado al final de `docs/devlum/spike.md`.

## Cifrado poscuántico

- **En tránsito:** TLS 1.3 con intercambio híbrido X25519+ML-KEM-768 hacia `api.devlum.ai`, que está detrás de Cloudflare (lo ofrece por defecto). Falta verificar que el runtime del cliente (Bun/BoringSSL) lo negocie; si no, se fija en el binario.
- **Credenciales en reposo:** `packages/devlum/src/pq-seal.ts` sella el valor de cada credencial (tokens de acceso y refresh) con el sobre híbrido ML-KEM-768 + X25519 → HKDF-SHA256 → AES-256-GCM, mismo esquema que Testlab en devlum-ai. La llave del equipo se crea al primer uso en `~/.local/share/devlum-code/seal-key.json` (0600). El enganche es una sola línea, la columna `value` del almacén.
- **Políticas, telemetría y auditoría hacia core:** sellar el cuerpo con la llave pública de core además de TLS. Falta que core publique su llave (ver spec en devlum-ai).
- Limitación: el cliente usa `@noble/post-quantum` (JS puro) porque el runtime local no tiene `crypto.encapsulate`. El formato de llaves es en bruto, no SPKI DER como el de Testlab; falta una prueba de interoperabilidad con `libs/contracts/src/pq-seal.ts` (requiere Node 24.7).
