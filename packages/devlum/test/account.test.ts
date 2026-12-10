import { expect, test } from "bun:test"
import * as DevlumAccount from "../src/account"

const info = (budgets: { id: string; limit: number; spent: number }[]) => ({ workspace: { name: "Devlum Labs" }, budgets })

test("reads the balance budget from Devlum's server", () => {
  const value = DevlumAccount.account(info([{ id: "devlum-balance:PEN", limit: 12.5, spent: 0 }]))
  expect(value).toEqual({ organization: "Devlum Labs", balance: 12.5, currency: "PEN", level: "ok" })
  expect(DevlumAccount.formatBalance(value!)).toBe("12.50 PEN")
})

test("warns when low and when empty", () => {
  expect(DevlumAccount.account(info([{ id: "devlum-balance:USD", limit: 3, spent: 0 }]))?.level).toBe("low")
  expect(DevlumAccount.account(info([{ id: "devlum-balance:USD", limit: 0, spent: 0 }]))?.level).toBe("empty")
})

test("nothing without a Devlum balance", () => {
  expect(DevlumAccount.account(info([{ id: "rule_1", limit: 100, spent: 3 }]))).toBeUndefined()
  expect(DevlumAccount.account(null)).toBeUndefined()
})
