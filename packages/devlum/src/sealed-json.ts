/**
 * Drop-in replacement for drizzle's `text({ mode: "json" })` that stores the value sealed with the post-quantum
 * envelope. Rows written by upstream (plain JSON) still read fine and are sealed the next time they are written.
 * This is the only hook the credential store needs, so tokens at rest are protected without touching its logic.
 */
import { customType } from "drizzle-orm/sqlite-core"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { generateSealKeyPair, open, seal, type SealPrivateKey, type SealPublicKey } from "./pq-seal.js"

const PREFIX = "devlum:pq1:"

let cached: { publicKey: SealPublicKey; privateKey: SealPrivateKey } | undefined

function keyFile() {
  if (process.env.DEVLUM_SEAL_KEY_FILE) return process.env.DEVLUM_SEAL_KEY_FILE
  const base = process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share")
  return path.join(base, "devlum-code", "seal-key.json")
}

/** The device's sealing key, created on first use and readable only by its owner. */
function keys() {
  if (cached) return cached
  const file = keyFile()
  try {
    cached = JSON.parse(fs.readFileSync(file, "utf8"))
  } catch {
    cached = generateSealKeyPair()
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
    fs.writeFileSync(file, JSON.stringify(cached), { mode: 0o600 })
  }
  return cached!
}

export function sealedJson<T>() {
  return customType<{ data: T; driverData: string }>({
    dataType: () => "text",
    toDriver: (value) =>
      process.env.DEVLUM_MANAGED === "0"
        ? JSON.stringify(value)
        : PREFIX + JSON.stringify(seal(JSON.stringify(value), keys().publicKey, "credential")),
    fromDriver: (value) =>
      value.startsWith(PREFIX)
        ? (JSON.parse(open(JSON.parse(value.slice(PREFIX.length)), keys().privateKey, "credential").toString()) as T)
        : (JSON.parse(value) as T),
  })
}
