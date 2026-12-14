#!/usr/bin/env bun
/**
 * Packs the binaries that `packages/cli/script/build.ts` left in `packages/cli/dist` into the files a GitHub release
 * serves: one archive per platform (`devlum-<target>.tar.gz`, `.zip` on Windows), the two installers and `SHA256SUMS`.
 * Output: `dist/devlum-release/` at the repository root. See docs/devlum/distribucion.md.
 *
 *   bun packages/devlum/script/release.ts [--dist=packages/cli/dist] [--out=dist/devlum-release]
 */
import { $ } from "bun"
import { createHash } from "node:crypto"
import { chmod, mkdir, readdir, rm, utimes } from "node:fs/promises"
import path from "node:path"

const root = path.resolve(import.meta.dir, "../../..")
const arg = (name: string, fallback: string) =>
  path.resolve(root, process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback)
const dist = arg("dist", "packages/cli/dist")
const out = arg("out", "dist/devlum-release")

await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })

const targets = (await readdir(dist)).filter((name) => name.startsWith("cli-") && !name.startsWith("cli-node"))
if (!targets.length) throw new Error(`No builds in ${dist}. Run: cd packages/cli && bun run build`)

const versions = new Set<string>()
const files: string[] = []
for (const dir of targets.sort()) {
  const target = dir.slice("cli-".length)
  const windows = target.startsWith("windows-")
  const executable = windows ? "devlum.exe" : "devlum"
  const bin = path.join(dist, dir, "bin")
  const source = path.join(bin, executable)
  if (!(await Bun.file(source).exists()) || !Bun.file(source).size) throw new Error(`Missing binary: ${source}`)
  versions.add((await Bun.file(path.join(dist, dir, "package.json")).json()).version)

  // Fixed timestamps and owner keep the archive reproducible when a release job is retried.
  await chmod(source, 0o755)
  await utimes(source, new Date("1980-01-01T00:00:00Z"), new Date("1980-01-01T00:00:00Z"))
  const file = `devlum-${target}.${windows ? "zip" : "tar.gz"}`
  if (windows) await $`zip -X -q ${path.join(out, file)} ${executable}`.cwd(bin)
  else await $`tar --mtime=@0 --owner=0 --group=0 --numeric-owner -czf ${path.join(out, file)} -C ${bin} ${executable}`
  files.push(file)
}
if (versions.size !== 1) throw new Error(`Builds have different versions: ${[...versions].join(", ")}`)

for (const installer of ["install.sh", "install.ps1"]) {
  await Bun.write(path.join(out, installer), Bun.file(path.join(import.meta.dir, "../installers", installer)))
  files.push(installer)
}

const sums = await Promise.all(
  files.sort().map(async (file) => `${createHash("sha256").update(await Bun.file(path.join(out, file)).bytes()).digest("hex")}  ${file}`),
)
await Bun.write(path.join(out, "SHA256SUMS"), sums.join("\n") + "\n")
console.log(`version ${[...versions][0]}\n${sums.join("\n")}\n-> ${out}`)
