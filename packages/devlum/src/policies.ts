/**
 * Built-in lockdown policy of Devlum Code. Config loads it ahead of every other managed policy, so nothing local
 * (env keys, opencode.json, MDM files, project config) and no organization config can lift it; organizations can only
 * restrict further. Statements later in the list win, so each block is "deny everything, then allow Devlum".
 */
export type Statement = {
  action: "integration.connect" | "integration.use" | "provider.use"
  resource: string
  effect: "allow" | "deny"
}

/** The integration (and provider) ID of the Devlum connection; it is upstream's Console integration, re-pointed. */
export const integrationID = "opencode"

export function statements(): Statement[] {
  if (process.env.DEVLUM_MANAGED === "0") return []
  return [
    // Only the Devlum integration may be listed or connected.
    { action: "integration.connect", resource: "*", effect: "deny" },
    { action: "integration.connect", resource: integrationID, effect: "allow" },
    // Nothing may supply providers, models or config without a Devlum account: this drops env keys
    // (AWS_*, OPENAI_API_KEY…), local provider config and the signed-out free tier.
    { action: "integration.use", resource: "*", effect: "deny" },
    { action: "integration.use", resource: `${integrationID}#*`, effect: "allow" },
    // Providers: only those the organization's Devlum config defines (devlum*). Upstream's own provider under the same
    // connection (its hosted catalog) stays off, so after signing in only Devlum's models are listed.
    { action: "provider.use", resource: "*", effect: "deny" },
    { action: "provider.use", resource: "devlum*", effect: "allow" },
  ]
}
