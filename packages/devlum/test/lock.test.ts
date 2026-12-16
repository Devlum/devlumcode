import { expect, test } from "bun:test"
import * as Lock from "../src/lock"

const live = { ok: true as const, data: { budgets: [{ id: "devlum-balance:USD" }] } }
const failed = { ok: false as const }

test("a live Devlum session unlocks", () => {
  expect(Lock.next({ state: "unknown", failures: 0 }, live)).toEqual({ state: "ok", failures: 0 })
  expect(Lock.next({ state: "offline", failures: 3 }, live)).toEqual({ state: "ok", failures: 0 })
})

test("no Devlum session locks as signed out", () => {
  expect(Lock.next({ state: "ok", failures: 0 }, { ok: true, data: null }).state).toBe("signed-out")
  expect(Lock.next({ state: "ok", failures: 0 }, { ok: true, data: { budgets: [{ id: "rule_1" }] } }).state).toBe("signed-out")
})

test("one dropped request does not lock a working editor, two do", () => {
  const once = Lock.next({ state: "ok", failures: 0 }, failed)
  expect(once).toEqual({ state: "ok", failures: 1 })
  expect(Lock.next(once, failed)).toEqual({ state: "offline", failures: 2 })
})

test("unreachable at start locks at once; a signed-out editor stays signed out", () => {
  expect(Lock.next({ state: "unknown", failures: 0 }, failed).state).toBe("offline")
  expect(Lock.next({ state: "signed-out", failures: 0 }, failed).state).toBe("signed-out")
  expect(Lock.locked("ok")).toBe(false)
  expect(Lock.locked("unknown")).toBe(false)
})
