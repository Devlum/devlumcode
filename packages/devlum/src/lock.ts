/**
 * Devlum Code only works signed in to Devlum AI and reachable: there is no offline mode and no cached policy to fall
 * back on (Lucas, 10-12-2026). The TUI asks the usage-limits route, which goes to Devlum's server with the editor's
 * session, and shows a lock screen over everything while the answer is not a live Devlum session.
 *
 * - `signed-out`: no Devlum connection (the route answers with no data) or the session was revoked.
 * - `offline`: Devlum's server could not be reached or answered with an error.
 */

/** Off only for the upstream test suite (`DEVLUM_MANAGED=0`), like the rest of managed mode. */
export const enabled = () => process.env.DEVLUM_MANAGED !== "0"

export type State = "unknown" | "ok" | "signed-out" | "offline"

const BALANCE = "devlum-balance:"

/** Checks while unlocked and while locked: short, so the editor reacts quickly to a revoked session or to coming back online. */
export const CHECK_MS = 20_000

/** One failed check is not enough to lock (a single dropped request must not interrupt work). */
export const FAILURES_TO_LOCK = 2

type Limits = { readonly budgets: ReadonlyArray<{ readonly id: string }> } | null | undefined

export function next(
  previous: { state: State; failures: number },
  result: { ok: true; data: Limits } | { ok: false },
): { state: State; failures: number } {
  if (!result.ok) {
    const failures = previous.failures + 1
    // Never signed in yet: there is nothing to keep working with, lock at once.
    const lock = failures >= FAILURES_TO_LOCK || previous.state === "unknown" || previous.state === "signed-out"
    return { state: lock ? (previous.state === "signed-out" ? "signed-out" : "offline") : previous.state, failures }
  }
  const live = result.data?.budgets.some((budget) => budget.id.startsWith(BALANCE)) ?? false
  return { state: live ? "ok" : "signed-out", failures: 0 }
}

export const locked = (state: State) => state === "signed-out" || state === "offline"

export const message: Record<"signed-out" | "offline", { title: string; body: string; action: string }> = {
  "signed-out": {
    title: "Inicia sesión con Devlum AI",
    body: "Devlum Code funciona con la cuenta de tu organización. Al iniciar sesión se aplican sus reglas y modelos.",
    action: "Enter: iniciar sesión",
  },
  offline: {
    title: "Sin conexión con Devlum AI",
    body: "Devlum Code necesita conexión con Devlum AI para aplicar las reglas de tu organización. Se desbloquea solo al volver la conexión.",
    action: "Enter: reintentar ahora · /connect: cambiar de cuenta",
  },
}
