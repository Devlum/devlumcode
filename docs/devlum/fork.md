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
| `packages/core/src/config.ts` | +1 import, +2 | carga la política de bloqueo de Devlum antes que cualquier otra política gestionada |
| `packages/cli/script/build.ts` | +1 import, 3 cambiadas | binario `devlum`, nombre del CLI y marca aplicada al compilar |
| `packages/tui/src/logo.ts` | +1 import, +2 al final | logo «devlum code» |
| `packages/tui/src/theme/index.ts` | +1 import, 1 línea | tema por defecto con los colores de Devlum AI |
| `packages/tui/src/component/dialog-theme-list.tsx` | +1 import, 1 línea | el tema por defecto se llama «devlum» en la lista |
| `packages/tui/src/component/logo.tsx` | 2 colores | «devlum» del logo en el azul del tema |
| `packages/tui/src/plugin/builtins.ts` | +1 import, +1 entrada | registra el plugin de cuenta y saldo (archivo nuevo `tui/src/feature-plugins/devlum/account.tsx`) |
| `packages/tui/package.json` | +1 | dependencia `@devlum/code` |
| `package.json` (raíz) | −1 | sin script `prepare: husky` (no hay hooks de git) |
| `.github/workflows` (upstream), `.github/actions`, plantillas, `CODEOWNERS`, `.husky/` | borrados | sin Actions, plantillas ni hooks de upstream: Devlum crea los suyos. Se conservan `.github/TEAM_MEMBERS`, `release/`, `nix-hashes/` y `assets/` porque el build y los tests los leen |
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

## Solo Devlum AI como proveedor

`packages/devlum/src/policies.ts` define una política interna que Config carga **por delante de todas** (MDM, `/etc`, organización, usuario, proyecto), así que nada local puede levantarla y la organización solo puede restringir más:

- `integration.connect`: solo `opencode` (la conexión Devlum AI; el ID interno de upstream se conserva para no tocar código).
- `integration.use`: solo con cuenta Devlum (`opencode#<org>`). Esto anula llaves en variables de entorno (`AWS_*`, `OPENAI_API_KEY`…), proveedores en `opencode.json` y el nivel gratis sin sesión.
- `provider.use`: solo los proveedores `devlum*` que define la config de la organización. El proveedor propio de upstream (`opencode`, su catálogo alojado) queda apagado aunque la conexión exista, así que tras iniciar sesión solo se listan los modelos de Devlum.

Es el mismo motor de políticas de upstream; no hay lógica nueva de bloqueo.

## Marca Devlum Code

La marca se aplica **al compilar**, no editando archivos: `packages/devlum/src/brand.ts` es un plugin de Bun que reescribe solo el texto visible (literales de string, plantillas y texto JSX, analizados con el parser de TypeScript) de cada archivo que entra al binario. Nunca toca identificadores (`OpenCode.make`), imports, rutas, variables de entorno ni nombres de archivos de config. Reglas: «OpenCode Console/Zen» → «Devlum AI», «OpenCode account» → «Devlum AI account», «OpenCode» → «Devlum Code», `opencode <subcomando>` → `devlum <subcomando>`; la conexión se llama «Devlum AI». Como las reglas se aplican sobre el código de upstream de cada sync, los textos nuevos de upstream salen con la marca sin trabajo extra.

Límites: `bun dev` (sin compilar) muestra la marca de upstream; las rutas y archivos internos siguen llamándose `opencode` (`opencode.json`, `~/.local/share/opencode`); el actualizador y el catálogo de modelos aún consultan `opencode.ai` (pendiente: apuntarlos a Devlum o desactivarlos).

Para el test suite de upstream: `DEVLUM_MANAGED=0` apaga bloqueo, sellado y marca.

## Colores de Devlum AI

`packages/devlum/src/theme.ts` pone la paleta de devlum.ai (navy `#071943`, azul `#0055ff`, cielo `#278bfc`, hielo `#c3fbfe`) sobre el tema por defecto de upstream con una fusión profunda. No copia el archivo de upstream, así que los tokens nuevos que upstream agregue siguen funcionando después de sincronizar. Por dentro, el tema conserva la clave `opencode` (la usan la configuración y varias rutas de la TUI); en la lista se muestra como «devlum».

## Cuenta, saldo y /recargar

El plugin `tui/src/feature-plugins/devlum/account.tsx` muestra la organización y el saldo en el pie del inicio y junto al prompt en una sesión, en verde, ámbar (menos de 5) o rojo (sin saldo), y agrega `/recargar` (también en ctrl+p), que abre `https://devlum.ai/app/billing` (`DEVLUM_SITE` para otro sitio). El dato viaja por la ruta de límites que el editor ya consulta: el servidor de Devlum responde `/api/policies/current-budgets` con un único presupuesto `devlum-balance:<moneda>` que no cubre ningún modelo, así la interfaz de límites de upstream lo ignora. La lógica está en `packages/devlum/src/account.ts`. Se refresca cada 30 s y al terminar cada respuesta.

## Login (probado de punta a punta, 10-12-2026)

`devlum auth login opencode` (o «Conectar → Devlum AI» en la TUI) abre `devlum.ai/code/device?code=…`; al autorizar en la web, el editor queda conectado y lista solo los modelos que devuelve `GET /code/api/v2/config`. Contrato del lado servidor: `docs/core.md` en devlum-ai. Para probar contra un entorno local: `DEVLUM_SERVER=http://localhost:3010/code`.

Ojo: la base local del editor depende del canal (nombre de la rama con que se compiló), así que un binario de otra rama no ve la sesión anterior.

## Distribución

Instaladores, empaquetado y release: ver `docs/devlum/distribucion.md`. Todo vive en `packages/devlum/{installers,script}` y `.github/workflows/devlum-release.yml`; `env.ts` y `brand.ts` ganaron una regla cada uno, sin parches nuevos.
