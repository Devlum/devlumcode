/** Devlum Code wordmark for the TUI. Kept apart from brand.ts so the runtime never loads the TypeScript compiler. */
const letters = [
  ["   ▄", "█▀▀█", "█__█", "▀▀▀▀"], // d
  ["    ", "█▀▀█", "█^^^", "▀▀▀▀"], // e
  ["    ", "█  █", "▀▄▄▀", " ▀▀ "], // v
  ["▄ ", "█ ", "█ ", "▀▀"], // l
  ["    ", "█  █", "█__█", "▀▀▀▀"], // u
  ["     ", "█▀█▀█", "█_█_█", "▀ ▀ ▀"], // m
]

/** Two-tone wordmark in the TUI's logo format (`_` fill, `^` shading): "devlum" + "code", replacing "open" + "code". */
export const logo = {
  left: [0, 1, 2, 3].map((row) => letters.map((letter) => letter[row]).join(" ")),
  right: ["             ▄     ", "█▀▀▀ █▀▀█ █▀▀█ █▀▀█", "█___ █__█ █__█ █^^^", "▀▀▀▀ ▀▀▀▀ ▀▀▀▀ ▀▀▀▀"],
}
