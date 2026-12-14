/**
 * Side-effect module, imported first by the CLI entry point. Sets the upstream environment switches Devlum Code needs
 * so that no upstream file has to change for them. Explicit values from the user's shell win.
 */
if (process.env.DEVLUM_MANAGED !== "0") {
  // No public "free" provider: models come only from the organization's Devlum config.
  process.env.OPENCODE_DISABLE_FREE_MODELS ??= "1"
  // The update feed (opencode.ai) would offer upstream builds. Devlum Code updates by running the installer again.
  process.env.OPENCODE_DISABLE_AUTOUPDATE ??= "1"
}
