// Devlum Code: lock screen while there is no live Devlum AI session (signed out, revoked or offline). A new file, kept
// out of upstream ones; see docs/devlum/fork.md.
import { Plugin } from "@opencode/plugin/tui"
import { RGBA } from "@opentui/core"
import { createSignal, onCleanup, Show } from "solid-js"
import * as DevlumLock from "@devlum/code/lock"

export default Plugin.define({
  id: "devlum.lock",
  setup(context) {
    if (!DevlumLock.enabled()) return
    const [status, setStatus] = createSignal({ state: "unknown" as DevlumLock.State, failures: 0 })
    const locked = () => DevlumLock.locked(status().state)
    const location = () => (context.location ? { directory: context.location.directory } : undefined)
    const check = () =>
      context.client.experimental.usage
        .limits({ location: location() })
        .then((result) => setStatus((previous) => DevlumLock.next(previous, { ok: true, data: result.data })))
        .catch(() => setStatus((previous) => DevlumLock.next(previous, { ok: false })))
    const act = () => {
      if (status().state === "signed-out") return context.keymap.dispatch("provider.connect")
      void check()
    }

    context.ui.slot({
      append: "app",
      render() {
        void check()
        const timer = setInterval(() => void check(), DevlumLock.CHECK_MS)
        // Signing in, switching or signing out changes the answer right away.
        const stop = context.data.on("integration.updated", () => void check())
        onCleanup(() => {
          clearInterval(timer)
          stop()
        })
        // While locked, Enter belongs to the lock screen, not the prompt underneath.
        context.keymap.layer(() => ({
          mode: "global",
          priority: 1000,
          enabled: locked,
          commands: [{ title: "Devlum AI", bind: "return", run: act }],
        }))
        return (
          <Show when={locked() ? DevlumLock.message[status().state as "signed-out" | "offline"] : undefined}>
            {(text) => (
              // Below dialogs (3000) so the sign-in dialog opens on top; above everything else.
              <box
                position="absolute"
                zIndex={2500}
                top={0}
                right={0}
                bottom={0}
                left={0}
                backgroundColor={RGBA.fromInts(0, 0, 0, 220)}
                alignItems="center"
                justifyContent="center"
                onMouseUp={act}
              >
                <box
                  width={60}
                  maxWidth="90%"
                  flexDirection="column"
                  backgroundColor={context.theme.background.raised.base}
                  paddingTop={1}
                  paddingBottom={1}
                  paddingLeft={2}
                  paddingRight={2}
                  gap={1}
                >
                  <text fg={context.theme.text.base}>
                    <b>{text().title}</b>
                  </text>
                  <text fg={context.theme.text.muted}>{text().body}</text>
                  <text fg={context.theme.text.base}>{text().action}</text>
                </box>
              </box>
            )}
          </Show>
        )
      },
    })
  },
})
