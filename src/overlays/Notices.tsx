// In-app notices in the corner Settings ▸ Notifications chooses, and the
// close confirmation, which names what will end and defaults to keeping
// it running.

import { Text, View } from "nsh";
import { settings } from "../state/settings";
import { dismissToast, toasts, type Toast } from "../state/toasts";
import { confirmClose } from "../state/ui";
import { UpdateNotice } from "./UpdateNotice";
import { Button, Dialog, Icon, IconButton, PanelFrame, popTransition, type ColorToken, type IconName } from "../ui";

const KIND_ICON: Record<Toast["kind"], [IconName, ColorToken]> = {
  info: ["info", "fg-secondary"],
  error: ["errorCircle", "status-error"],
  working: ["spinner", "status-working"],
  blocked: ["hand", "status-blocked"],
  done: ["doneCircle", "status-done"],
  success: ["doneCircle", "success"],
};

/** How far notices keep from the window's edges. */
const EDGE = 10;

export function Toasts(props: { onShowPane: (pane: number) => void }) {
  const pos = () => settings().toastPosition;
  const place = () => {
    const p = pos();
    const s: Record<string, number> = {};
    if (p.startsWith("top")) s.top = 54;
    else s.bottom = EDGE;
    if (p.endsWith("Left")) s.left = EDGE;
    else if (p.endsWith("Right")) s.right = EDGE;
    else {
      s.left = 0;
      s.right = 0;
    }
    return s;
  };
  return (
    <View class={`absolute gap-2 ${pos().endsWith("Center") ? "items-center" : ""}`} style={place()}>
      <Each of={toasts()} key={(t) => t.id}>
        {(t) => {
          const [icon, tone] = KIND_ICON[t().kind];
          return (
            <View
              testID="toast"
              style={popTransition()}
              onPress={() => {
                if (t().pane != null) props.onShowPane(t().pane!);
                dismissToast(t().id);
              }}
            >
              <PanelFrame width={320} elevation="toast">
                <View class="flex-row items-start gap-2.5 p-1.5" accessibilityLiveRegion="polite">
                  <View class="pt-0.5">
                    <Icon name={icon} size={16} tone={tone} />
                  </View>
                  <View class="flex-1 gap-0.5">
                    <Text class="text-[13px] font-semibold text-foreground">{t().title}</Text>
                    {t().body ? (
                      <Text  class="line-clamp-3 text-[12px] text-fg-secondary">
                        {t().body}
                      </Text>
                    ) : null}
                  </View>
                  {t().action ? (
                    <Button
                      size="sm"
                      label={t().action!.label}
                      onPress={() => {
                        t().action!.run();
                        dismissToast(t().id);
                      }}
                    />
                  ) : null}
                  <IconButton icon="close" label="Dismiss" onPress={() => dismissToast(t().id)} />
                </View>
              </PanelFrame>
            </View>
          );
        }}
      </Each>
      <UpdateNotice />
    </View>
  );
}

/** "Close this tab?" with Cancel as the default (Enter, Escape). */
export function ConfirmClose() {
  return (
    <If when={confirmClose()}>
      {(c) => (
        <Dialog
          testID="confirm-close"
          title={c().title}
          body={c().body}
          icon="warning"
          cancel={{ label: "Cancel", testID: "confirm-keep", run: () => confirmClose.set(null) }}
          actions={[
            {
              label: c().confirm,
              variant: "danger",
              testID: "confirm-close-action",
              run: () => {
                const run = c().run;
                confirmClose.set(null);
                run();
              },
            },
          ]}
        />
      )}
    </If>
  );
}
