/**
 * Devlum Code branding, applied when the binary is built instead of by editing upstream files: every string literal,
 * template text and JSX text that the bundler loads is rewritten with the rules below. Identifiers (`OpenCode.make`),
 * import specifiers, paths, env vars and config file names are never touched. See docs/devlum/fork.md.
 */
import ts from "typescript"

export const product = "Devlum Code"
export const binary = "devlum"
export const installUrl = "https://github.com/Devlum/devlumcode/releases/latest/download/install.sh"

type Rule = readonly [RegExp, string]

/** Rules for every file, most specific first. */
const rules: Rule[] = [
  // `devlum upgrade` re-runs the installer: point it at Devlum's, not upstream's.
  [/^https:\/\/opencode\.ai\/v2\/install$/g, installUrl],
  [/\bOpenCode (Console|Zen|Go) account\b/g, "Devlum AI account"],
  [/\bOpenCode account\b/g, "Devlum AI account"],
  [/\bOpenCode (Console|Zen)\b/g, "Devlum AI"],
  [/\bOpenCode\b/g, product],
  [/\bopencode (?=(auth|run|serve|upgrade|models|mcp|session|stats|debug|service|pair|machine|plugin|uninstall|acp|reload)\b)/g, `${binary} `],
]

/** Exact literals to replace in one file only (path suffix -> literal -> replacement). */
const fileRules: Record<string, Record<string, string>> = {
  // The name of the Devlum connection in "Connect".
  "core/src/plugin/provider/opencode.ts": { OpenCode: "Devlum AI" },
}

export function rewrite(text: string, file = "") {
  const exact = Object.entries(fileRules).find(([suffix]) => file.replaceAll("\\", "/").endsWith(suffix))?.[1]
  if (exact && text in exact) return exact[text]!
  return rules.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text)
}

const literalKinds = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.JsxText,
])

/** Rewrites the visible text of a TS/TSX/JS source and returns it unchanged when nothing matched. */
export function transform(source: string, file: string) {
  if (!/opencode/i.test(source)) return source
  const kind = file.endsWith(".tsx") || file.endsWith(".jsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, kind)
  const edits: { start: number; end: number; text: string }[] = []
  const visit = (node: ts.Node) => {
    // Module specifiers name packages, never visible text.
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isImportTypeNode(node)) return
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) return
    if (literalKinds.has(node.kind)) {
      const start = node.getStart(sf)
      const raw = source.slice(start, node.end)
      if (/OpenCode|opencode/.test(raw)) {
        // Rewrite the raw slice (quotes and escapes included): the rules never match quotes or backslashes.
        const next = rewriteRaw(raw, file)
        if (next !== raw) edits.push({ start, end: node.end, text: next })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  if (!edits.length) return source
  let out = source
  for (const edit of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
  return out
}

function rewriteRaw(raw: string, file: string) {
  const quote = raw[0]
  if ((quote === '"' || quote === "'") && raw.endsWith(quote)) return quote + rewrite(raw.slice(1, -1), file) + quote
  return rewrite(raw, file)
}

type OnLoadResult = { contents?: string | Uint8Array; loader?: string } | undefined | void
type Builder = {
  onLoad(options: { filter: RegExp; namespace?: string }, callback: (args: { path: string }) => unknown): unknown
  [key: string]: unknown
}
type Plugin = { name: string; setup(build: Builder): unknown }

const branded = /[\\/]packages[\\/](?!devlum[\\/])[^\\/]+[\\/]src[\\/].*\.(ts|tsx|js|jsx|mts)$/

/**
 * Wraps the build's plugins so their output is branded too (the Solid transform turns JSX text into JS strings), and
 * adds a loader that brands the plain TS sources no other plugin loads.
 */
export function brandPlugins(plugins: Plugin[]): Plugin[] {
  if (process.env.DEVLUM_MANAGED === "0") return plugins
  const wrap = (plugin: Plugin): Plugin => ({
    name: plugin.name,
    setup: (build) =>
      plugin.setup(
        new Proxy(build, {
          get(target, key) {
            if (key !== "onLoad") return Reflect.get(target, key)
            return (options: { filter: RegExp; namespace?: string }, callback: (args: { path: string }) => unknown) =>
              target.onLoad(options, async (args) => {
                const result = (await callback(args)) as OnLoadResult
                if (!result || result.contents === undefined || !branded.test(args.path)) return result
                const text = typeof result.contents === "string" ? result.contents : new TextDecoder().decode(result.contents)
                const kind = result.loader === "tsx" || result.loader === "jsx" ? ".tsx" : ".ts"
                return { ...result, contents: transform(text, args.path + kind) }
              })
          },
        }),
      ),
  })
  const fallback: Plugin = {
    name: "devlum-brand",
    setup(build) {
      build.onLoad({ filter: branded }, async (args) => {
        if (args.path.endsWith("x")) return undefined // .tsx/.jsx belong to the Solid transform
        const source = await Bun.file(args.path).text()
        const out = transform(source, args.path)
        if (out === source) return undefined
        return { contents: out, loader: args.path.endsWith(".js") ? "js" : "ts" }
      })
    },
  }
  return [...plugins.map(wrap), fallback]
}

