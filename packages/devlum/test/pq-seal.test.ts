import { expect, test } from "bun:test"
import { generateSealKeyPair, open, seal } from "../src/pq-seal"

test("seal/open round trip with aad", () => {
  const { publicKey, privateKey } = generateSealKeyPair()
  const box = seal("refresh-token-123", publicKey, "credential")
  expect(box.ct).not.toContain("refresh")
  expect(open(box, privateKey, "credential").toString()).toBe("refresh-token-123")
})

test("wrong aad or wrong key fails", () => {
  const a = generateSealKeyPair()
  const b = generateSealKeyPair()
  const box = seal("x", a.publicKey, "credential")
  expect(() => open(box, a.privateKey, "other")).toThrow()
  expect(() => open(box, b.privateKey, "credential")).toThrow()
})
