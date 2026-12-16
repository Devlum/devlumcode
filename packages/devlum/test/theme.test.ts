import { expect, test } from "bun:test"
import upstream from "../../tui/src/theme/assets/v2/opencode.json" with { type: "json" }
import * as DevlumTheme from "../src/theme"

test("lays the Devlum palette over upstream's default theme", () => {
  const theme = DevlumTheme.apply(upstream)
  expect(theme.dark.hue.blue["400"]).toBe("#278bfc")
  expect(theme.light.hue.blue["400"]).toBe("#0055ff")
  expect(theme.base.markdown.heading).toBe("#278bfc")
  // Tokens Devlum does not set still come from upstream.
  expect(theme.base.text).toEqual(upstream.base.text)
  expect(theme.dark.hue.red).toEqual(upstream.dark.hue.red)
  expect(upstream.dark.hue.blue["400"]).not.toBe("#278bfc")
})
