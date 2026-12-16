// Anonymous usage, counted with NsMetry (https://github.com/huacnlee/nsmetry):
// which screens are opened and a few actions, with Nex's version and the
// system's, under a random id made on this computer. Never what is typed,
// shown or run in a terminal, nor any name, path or search.
//
// Only an installed Nex counts: development runs, tests and the demo send
// nothing. Settings ▸ General ▸ "Share anonymous usage" turns it off.

import { effect, signal } from "nsh";
import { createNsMetry, useNsMetry, useScreenTracking, type Props } from "nsmetry";
import { demoMode } from "./demo";
import { settings } from "./settings";
import { diagnosticsOpen, settingsOpen, settingsPage } from "./ui";
import { updatesAvailableHere } from "./updates";

const counted = updatesAvailableHere() && !demoMode;

const client = counted
  ? createNsMetry({
      endpoint: "https://nsmetry.huacnlee-account.workers.dev",
      site: "nex",
      persistUserId: true,
      // Until the saved settings say whether it may.
      disabled: true,
    })
  : null;

/** The screen in front, as a path: no ids or names in it. */
export function screenPath(): string {
  if (diagnosticsOpen()) return "/diagnostics";
  if (settingsOpen()) return `/settings/${settingsPage().replace(":", "/")}`;
  return settings().onboarded ? "/workspace" : "/onboarding";
}

/** Starts counting once the settings are `loaded`. Call it in the root component. */
export function startAnalytics(loaded: Promise<void>) {
  if (!client) return;
  const ready = signal(false);
  void loaded.then(() => ready.set(true));
  const on = () => ready() && settings().shareUsage;
  effect(() => client.setEnabled(on()));
  useNsMetry(client);
  useScreenTracking(client, () => (on() ? screenPath() : null));
}

/** Counts an action. `props` say which kind, never whose or where. */
export function track(name: "tab_new" | "pane_split" | "palette_open", props?: Props) {
  client?.track(name, props);
}
