export * as Devlum from "./index.js"

/** Devlum's server: device-flow sign-in and the organization's live config and policies. */
export const server = process.env.DEVLUM_SERVER?.replace(/\/+$/, "") ?? "https://api.devlum.ai/code"

/** The model router every request goes through; the organization's config points its provider here. */
export const gateway = process.env.DEVLUM_GATEWAY?.replace(/\/+$/, "") ?? "https://api.devlum.ai/v1"

/** Managed mode is on unless DEVLUM_MANAGED=0, which exists so the upstream test suite can still run. */
export const managed = () => process.env.DEVLUM_MANAGED !== "0"

/** In managed mode only the Devlum connection plugin stays registered; every other provider plugin is dropped. */
export function keepProviderPlugins<T extends { readonly id: string }>(plugins: readonly T[], devlumPluginID: string) {
  return managed() ? plugins.filter((plugin) => plugin.id === devlumPluginID) : plugins
}

export { statements as lockdown } from "./policies.js"
