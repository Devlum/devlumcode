# Spike técnico: Devlum Code sobre el fork de OpenCode

## Hallazgo principal

El upstream ya trae casi todo el mecanismo de «gobierno»: un cliente de **Console** (`packages/core/src/plugin/provider/opencode.ts`) que hace login por *device flow*, descarga `GET /api/v2/config` con `providers`, `mcp`, `policies`, `websearch`, instrucciones y skills, y aplica las políticas en vivo (`managed-policy.ts`, `schema/src/config/policy.ts`: `provider.use`, `tool.use`, `mcp.use`, `integration.use`…). Ese documento de la organización se carga con prioridad sobre la config del usuario y sus políticas ganan.

Por eso **no hay que construir el motor de políticas en el fork: hay que repuntar el cliente de Console a Devlum y que `core` implemente ese contrato.**

## Archivos tocados en este prototipo

| Objetivo | Archivos | Cambio |
|---|---|---|
| Login solo con Devlum | `core/src/console-access.ts`, `plugin/provider/opencode.ts` | `defaultServer` apunta a Devlum (`DEVLUM_SERVER`); `client_id` y textos |
| Proveedor fijo al gateway | `core/src/plugin/provider.ts`, `model.ts`, `opencode.ts` | en modo gestionado solo se registra el plugin Devlum, sin modelos gratis; el proveedor lo define la config de la organización apuntando al gateway |
| Políticas en vivo | ninguno | ya existe; se llena desde `core` |
| Marca / User-Agent | `core/src/app.ts` | `devlum-code/...` |
| Constantes del fork | `core/src/devlum.ts` (nuevo) | servidor, gateway, `managed()` |

Total: **5 archivos modificados + 1 nuevo, ~13 líneas cambiadas**. `tsc` de `packages/core` pasa; `test/model-plugins.test.ts` pasa con `DEVLUM_MANAGED=0`.

## Costo de rebasar

Los 5 archivos tuvieron 1–2 commits cada uno en los últimos 3 meses, así que los conflictos esperables son pequeños. Pendiente (no incluido): renombrado de marca en ~700 archivos que mencionan «opencode» (binario, textos de UI, paquetes). Se recomienda hacerlo en un solo commit mecánico aparte, para aislarlo en cada rebase, y dejar identificadores internos sin renombrar.

## Lo que falta (siguientes pasos)

1. **Bloqueo sin conexión** (decidido por Lucas): hoy, sin login no hay modelos y no se puede chatear, pero falta una pantalla explícita «Inicia sesión con Devlum» y bloquear también si Devlum no responde (sin caché de políticas). Es el cambio más grande en TUI/app.
2. `guarded` (`plugin/internal.ts`) ya impide quitar el plugin desde config de repo; falta ocultar los comandos de conexión de otros proveedores en la UI.
3. Instalador y binario con marca Devlum.
4. Garantía del lado servidor: el gateway debe rechazar lo que la política prohíbe aunque el cliente se recompile (ver spec en devlum-ai).
5. Verificación de extremo a extremo contra `core` real cuando exista el contrato `/code/*`.

## Riesgos

- El contrato de Console es interno de upstream y puede cambiar; las políticas con acciones nuevas se descartan sin romper (`ConfigIntegration.Policies`), lo que mitiga el riesgo.
- La instalación completa del monorepo falló en este entorno por una dependencia de GitHub bloqueada por el proxy (`ghostty-web`); la verificación se hizo con `tsc` y un test de core.
