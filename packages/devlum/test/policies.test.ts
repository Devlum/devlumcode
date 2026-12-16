import { expect, test } from "bun:test"
import { statements } from "../src/policies"

const decide = (action: string, resource: string) => {
  const glob = (pattern: string) => new RegExp("^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$")
  return statements().findLast((s) => s.action === action && glob(s.resource).test(resource))?.effect ?? "allow"
}

test("only Devlum can be connected or supply providers", () => {
  expect(decide("integration.connect", "opencode")).toBe("allow")
  expect(decide("integration.connect", "openai")).toBe("deny")
  expect(decide("integration.use", "amazon-bedrock")).toBe("deny")
  expect(decide("integration.use", "opencode")).toBe("deny") // signed-out free tier
  expect(decide("integration.use", "opencode#org_123")).toBe("allow")
  expect(decide("provider.use", "anthropic")).toBe("deny")
  expect(decide("provider.use", "devlum")).toBe("allow")
  expect(decide("provider.use", "opencode")).toBe("deny") // upstream's hosted catalog
})
