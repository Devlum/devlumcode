/**
 * The Devlum account indicator: which organization the editor is signed in to and its balance. The balance travels on
 * the usage-limits route the editor already calls: Devlum's server answers `/api/policies/current-budgets` with one
 * budget `devlum-balance:<currency>` that covers no model, so upstream's limit UI ignores it. See docs/devlum/fork.md.
 */

/** Where the person tops up: the web's billing page. */
export const topUpURL = `${(process.env.DEVLUM_SITE ?? "https://devlum.ai").replace(/\/+$/, "")}/app/billing`

const PREFIX = "devlum-balance:"

/** Below this the indicator warns; at zero it shows the balance as exhausted. */
export const LOW_BALANCE = 5

export type Account = {
  readonly organization?: string
  readonly balance: number
  readonly currency: string
  readonly level: "ok" | "low" | "empty"
}

type Info = {
  readonly workspace: { readonly name?: string }
  readonly budgets: ReadonlyArray<{ readonly id: string; readonly limit: number; readonly spent: number }>
}

export function account(info: Info | null | undefined): Account | undefined {
  const budget = info?.budgets.find((item) => item.id.startsWith(PREFIX))
  if (!info || !budget) return undefined
  const balance = Math.max(0, budget.limit - budget.spent)
  return {
    organization: info.workspace.name,
    balance,
    currency: budget.id.slice(PREFIX.length) || "USD",
    level: balance <= 0 ? "empty" : balance < LOW_BALANCE ? "low" : "ok",
  }
}

/** «12.50 USD»: the code avoids «$», which several of Devlum's currencies share. */
export function formatBalance(value: Account) {
  return `${value.balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${value.currency}`
}
