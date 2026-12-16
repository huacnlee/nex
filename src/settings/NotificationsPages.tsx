// Settings ▸ Notifications, and the Working / Blocked / Error / Done pages.

import { View } from "nsh";
import { setSetting, setStatusSetting, settings, type StatusKind, type ToastPosition } from "../state/settings";
import { Card, DisclosureRow, Icon, Row, Section, Switch, type IconName } from "../ui";
import { goTo } from "./SettingsWindow";

const STATUS: Record<StatusKind, { title: string; icon: IconName; tone: "status-working" | "status-blocked" | "status-error" | "status-done"; about: string }> = {
  working: { title: "Working", icon: "dots", tone: "status-working", about: "Shown when a program is busy or reports progress." },
  blocked: { title: "Blocked", icon: "hand", tone: "status-blocked", about: "Shown when a program needs you to respond." },
  error: { title: "Error", icon: "warning", tone: "status-error", about: "Shown when a program reports that something went wrong." },
  done: { title: "Done", icon: "doneCircle", tone: "status-done", about: "Shown when a program finishes a task." },
};

function StatusIcon(props: { kind: StatusKind }) {
  const bg = { working: "bg-status-working", blocked: "bg-status-blocked", error: "bg-status-error", done: "bg-status-done" } as const;
  return (
    <View class={`w-6 h-6 rounded-full items-center justify-center ${bg[props.kind]}`}>
      <Icon name={STATUS[props.kind].icon} size={13} tone="selection-row-foreground" />
    </View>
  );
}

/** A mini screen with six spots for where notices appear. */
function PositionPicker() {
  const spots: ToastPosition[][] = [
    ["topLeft", "topCenter", "topRight"],
    ["bottomLeft", "bottomCenter", "bottomRight"],
  ];
  return (
    <View class="w-[112px] h-16 rounded-[10px] border border-preview-border bg-preview-well justify-between p-1.5" role="radiogroup" accessibilityLabel="Notification position">
      {spots.map((row) => (
        <View class="flex-row justify-between">
          {row.map((p) => (
            <View
              role="radio"
              accessibilityLabel={p}
              accessibilityState={{ checked: settings().toastPosition === p }}
              onPress={() => setSetting("toastPosition", p)}
              class={`w-7 h-3 rounded-full items-center justify-center ${settings().toastPosition === p ? "bg-ring" : "bg-tab-hover hover:bg-segment-selected"}`}
            >
              {settings().toastPosition === p ? <Icon name="check" size={8} tone="selection-row-foreground" /> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function summary(kind: StatusKind): string {
  const s = settings().status[kind];
  if (!s.enabled) return "Off";
  return [s.showInTabs && "Tabs", s.systemNotification && "Notifications"].filter(Boolean).join(", ") || "On";
}

export function NotificationsPage() {
  const s = settings;
  const where = () => {
    const p = s().toastPosition;
    return `Displayed ${p.replace(/([A-Z])/g, " $1").toLowerCase()}`;
  };
  return (
    <View testID="page-notifications">
      <Section title="In-App Notifications">
        <Card>
          <Row first label="Notification position" description={where()} control={<PositionPicker />} />
        </Card>
      </Section>
      <Section title="Program Activity" subtitle="How status from processes and agents is handled">
        <Card class="mb-2.5">
          <Row first label="Show activity in the sidebar" control={<Switch label="Show activity in the sidebar" checked={s().activityInTabs} onChange={(v) => setSetting("activityInTabs", v)} />} />
          <Row label="Show system notifications" control={<Switch label="Show system notifications" checked={s().systemNotifications} onChange={(v) => setSetting("systemNotifications", v)} />} />
        </Card>
        <Card class="mb-2.5">
          {(Object.keys(STATUS) as StatusKind[]).map((k, i) => (
            <View class="flex-row items-center gap-3">
              <StatusIcon kind={k} />
              <View class="flex-1">
                <DisclosureRow first={i === 0} label={STATUS[k].title} description={summary(k)} onPress={() => goTo(`status:${k}`)} testID={`status-${k}`} />
              </View>
            </View>
          ))}
        </Card>
        <Card>
          <Row first label="Include bells in activity" control={<Switch label="Include bells in activity" checked={s().includeIdle} onChange={(v) => setSetting("includeIdle", v)} />} />
        </Card>
      </Section>
      <Section title="System Notifications">
        <Card>
          <Row
            first
            label="Terminal notifications"
            description="Programs can send notifications with OSC 9 or OSC 777."
            control={<Switch label="Terminal notifications" checked={s().terminalNotifications} onChange={(v) => setSetting("terminalNotifications", v)} />}
          />
        </Card>
      </Section>
    </View>
  );
}

export function StatusPage(props: { kind: StatusKind }) {
  const st = () => settings().status[props.kind];
  return (
    <View testID={`page-status-${props.kind}`}>
      <Section>
        <Card class="mb-2.5">
          <Row
            first
            icon={<StatusIcon kind={props.kind} />}
            label="Enable status"
            description={STATUS[props.kind].about}
            control={<Switch label="Enable status" checked={st().enabled} onChange={(v) => setStatusSetting(props.kind, "enabled", v)} />}
          />
        </Card>
        <Card>
          <Row first disabled={!st().enabled} label="Show activity in the sidebar" control={<Switch label="Show activity in the sidebar" disabled={!st().enabled} checked={st().showInTabs} onChange={(v) => setStatusSetting(props.kind, "showInTabs", v)} />} />
          <Row
            disabled={!st().enabled}
            label="Show system notifications"
            control={<Switch label="Show system notifications" disabled={!st().enabled} checked={st().systemNotification} onChange={(v) => setStatusSetting(props.kind, "systemNotification", v)} />}
          />
        </Card>
      </Section>
    </View>
  );
}
