/**
 * Side-effect module, imported first by the CLI entry point. Sets the upstream environment switches Devlum Code needs
 * so that no upstream file has to change for them. Explicit values from the user's shell win.
 */
if (process.env.DEVLUM_MANAGED !== "0") {
  // No public "free" provider: models come only from the organization's Devlum config.
  process.env.OPENCODE_DISABLE_FREE_MODELS ??= "1"
  // Upstream's updater would replace the binary with upstream OpenCode: Devlum Code updates with its own installer.
  process.env.OPENCODE_DISABLE_AUTOUPDATE ??= "1"
  // Models come from the organization's Devlum config; no catalog download from opencode.ai (the bundled one stays).
  process.env.OPENCODE_DISABLE_MODELS_FETCH ??= "1"
}
