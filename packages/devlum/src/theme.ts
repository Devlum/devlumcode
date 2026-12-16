/**
 * Devlum AI colors for the default theme. Instead of copying upstream's theme file, the palette is laid over it
 * (deep merge), so new tokens that upstream adds keep working after a sync. Palette from the devlum.ai web:
 * navy #071943, blue #0055ff, sky #278bfc, ice #c3fbfe, muted #5e6b85, success #0b8f75. See docs/devlum/fork.md.
 */
type Json = Record<string, unknown>

/** Theme key shown in the theme list instead of upstream's default name. */
export const name = "devlum"

const dark = {
  hue: {
    // Neutrals tinted towards Devlum navy instead of pure gray.
    gray: {
      "100": "#ffffff",
      "200": "#b4bdd3",
      "300": "#7f8aa6",
      "400": "#3a4766",
      "500": "#26324f",
      "600": "#1a2542",
      "700": "#111b33",
      "800": "#0b1428",
      "900": "#050b1a",
    },
    blue: {
      "100": "#eef4ff",
      "200": "#96b8fe",
      "300": "#6f9bf7",
      "400": "#278bfc",
      "500": "#0055ff",
      "600": "#0b2f7a",
      "700": "#0a2156",
      "800": "#071943",
      "900": "#040e26",
    },
  },
}

const light = {
  hue: {
    gray: {
      "100": "#071943",
      "200": "#3d4a68",
      "300": "#5e6b85",
      "400": "#96a1b8",
      "500": "#d9dfeb",
      "600": "#e9eef7",
      "700": "#f0f4ff",
      "800": "#f8faff",
      "900": "#ffffff",
    },
    blue: {
      "100": "#071943",
      "200": "#3d5a99",
      "300": "#5f7fc4",
      "400": "#0055ff",
      "500": "#96b8fe",
      "600": "#c9dafe",
      "700": "#e9f3fe",
      "800": "#f0f4ff",
      "900": "#f8faff",
    },
  },
  border: { base: "#d9dfeb" },
  scrollbar: { base: "#96a1b8" },
  syntax: {
    comment: "#5e6b85",
    keyword: "#0055ff",
    function: "#0047d6",
    variable: "#b3261e",
    string: "#0b8f75",
    number: "#ed6c02",
    type: "#278bfc",
    operator: "#3d5a99",
    punctuation: "#071943",
  },
  markdown: {
    text: "#071943",
    heading: "#0055ff",
    link: "#0055ff",
    linkText: "#278bfc",
    code: "#0b8f75",
    blockQuote: "#5e6b85",
    emphasis: "#3d5a99",
    strong: "#071943",
    horizontalRule: "#96a1b8",
    listItem: "#0055ff",
    listEnumeration: "#278bfc",
    image: "#0055ff",
    imageText: "#278bfc",
    codeBlock: "#071943",
  },
}

/** Dark mode reads these from `base`. */
const base = {
  border: { base: "#26324f" },
  scrollbar: { base: "#3a4766" },
  syntax: {
    comment: "#7f8aa6",
    keyword: "#278bfc",
    function: "#c3fbfe",
    variable: "#96b8fe",
    string: "#5fd4b4",
    number: "#f5a742",
    type: "#6f9bf7",
    operator: "#8fe3f0",
    punctuation: "#e6ecf8",
  },
  markdown: {
    text: "#e6ecf8",
    heading: "#278bfc",
    link: "#c3fbfe",
    linkText: "#8fe3f0",
    code: "#5fd4b4",
    blockQuote: "#96b8fe",
    emphasis: "#96b8fe",
    strong: "#278bfc",
    horizontalRule: "#3a4766",
    listItem: "#278bfc",
    listEnumeration: "#8fe3f0",
    image: "#278bfc",
    imageText: "#8fe3f0",
    codeBlock: "#e6ecf8",
  },
}

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function merge(target: unknown, patch: Json): Json {
  const out: Json = isObject(target) ? { ...target } : {}
  for (const [key, value] of Object.entries(patch)) out[key] = isObject(value) ? merge(out[key], value) : value
  return out
}

/** Upstream's default theme document with the Devlum palette on top. */
export function apply<T>(upstream: T): T {
  const doc = upstream as Json
  return merge(doc, { base: merge(doc.base, base), dark: merge(doc.dark, dark), light: merge(doc.light, light) }) as T
}
