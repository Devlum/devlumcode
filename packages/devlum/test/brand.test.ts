import { expect, test } from "bun:test"
import { transform } from "../src/brand"

test("rewrites visible text, keeps identifiers and imports", () => {
  const source = [
    'import { OpenCode } from "@opencode/client"',
    'const api = OpenCode.make({ title: "OpenCode" })',
    'const help = `Run opencode auth login to use OpenCode Console`',
    'const file = "opencode.json"',
  ].join("\n")
  const out = transform(source, "x.ts")
  expect(out).toContain('import { OpenCode } from "@opencode/client"')
  expect(out).toContain('OpenCode.make({ title: "Devlum Code" })')
  expect(out).toContain("Run devlum auth login to use Devlum AI")
  expect(out).toContain('"opencode.json"')
})

test("rewrites JSX text", () => {
  const out = transform("const x = <text>Welcome to OpenCode</text>", "x.tsx")
  expect(out).toBe("const x = <text>Welcome to Devlum Code</text>")
})

test("per-file rule names the Devlum connection", () => {
  const out = transform('integration.name = "OpenCode"', "/r/packages/core/src/plugin/provider/opencode.ts")
  expect(out).toBe('integration.name = "Devlum AI"')
})

test("upgrade downloads Devlum's installer, not upstream's", () => {
  const out = transform('const url = "https://opencode.ai/v2/install"', "x.ts")
  expect(out).toBe('const url = "https://github.com/Devlum/devlumcode/releases/latest/download/install.sh"')
  expect(transform('const u = "https://opencode.ai/v2/cli.json"', "x.ts")).toContain("opencode.ai/v2/cli.json")
})
