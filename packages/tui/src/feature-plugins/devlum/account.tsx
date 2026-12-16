// Devlum Code: account and balance indicator plus /recargar. A new file, kept out of upstream ones; see
// docs/devlum/fork.md.
import { Plugin } from "@opencode/plugin/tui"
import { openUrl } from "@opencode/util/open"
import { createSignal, onCleanup, Show } from "solid-js"
import * as DevlumAccount from "@devlum/code/account"

const REFRESH_MS = 30_000

export default Plugin.define({
  id: "devlum.account",
  setup(context) {
    const [account, setAccount] = createSignal<DevlumAccount.Account>()
    const location = () => (context.location ? { directory: context.location.directory } : undefined)
    const load = () =>
      context.client.experimental.usage
        .limits({ location: location() })
        .then((result) => setAccount(DevlumAccount.account(result.data)))
        .catch(() => undefined)
    const topUp = () => {
      openUrl(DevlumAccount.topUpURL).catch(() => undefined)
      context.ui.toast.show({ message: `Abriendo ${DevlumAccount.topUpURL}`, variant: "info" })
    }

    const Indicator = (props: { compact?: boolean }) => (
      <Show when={account()}>
        {(value) => {
          const color = () =>
            value().level === "empty"
              ? context.theme.text.feedback.error.base
              : value().level === "low"
                ? context.theme.text.feedback.warning.base
                : context.theme.text.feedback.success.base
          return (
            <box flexDirection="row" gap={1} flexShrink={0} onMouseUp={topUp}>
              <text fg={context.theme.text.base} wrapMode="none">
                <span style={{ fg: color() }}>● </span>
                <Show when={!props.compact && value().organization}>{value().organization} · </Show>
                <b>{DevlumAccount.formatBalance(value())}</b>
              </text>
              <text fg={value().level === "ok" ? context.theme.text.muted : color()} wrapMode="none">
                {value().level === "empty" ? "sin saldo · /recargar" : value().level === "low" ? "saldo bajo · /recargar" : "/recargar"}
              </text>
            </box>
          )
        }}
      </Show>
    )

    context.ui.slot({ append: "home.footer.status", render: () => <Indicator /> })
    // In a session the home footer is gone, so the balance moves next to the prompt.
    context.ui.slot({
      append: "prompt.footer.status",
      render: (input) => <Show when={input.sessionID}>{<Indicator compact />}</Show>,
    })
    context.ui.slot({
      append: "app",
      render() {
        void load()
        const timer = setInterval(() => void load(), REFRESH_MS)
        // Spend moves with every reply: refresh when a session goes idle.
        const stop = context.data.on("session.idle", () => void load())
        onCleanup(() => {
          clearInterval(timer)
          stop()
        })
        context.keymap.layer(() => ({
          mode: "global",
          commands: [
            {
              id: "devlum.topup",
              title: "Recargar saldo en Devlum AI",
              group: "Devlum AI",
              slash: { name: "recargar" },
              palette: true,
              run: topUp,
            },
          ],
        }))
        return null
      },
    })
  },
})
