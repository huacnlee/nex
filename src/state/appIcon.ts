// The app's icon, as Settings ▸ General ▸ App Icon picks it: one of the
// variants in assets/icons (rendered to assets/icon/variants), applied while
// the app runs (Nex.setAppIcon) and shown wherever Nex shows its mark. The
// packaged app's own icon (nsh.json "icon") is the default, Green Gray.

import { effect, platform } from "nsh";
import { Nex } from "nex-native";
import { settings } from "./settings";
import { settingsOpen } from "./ui";
import greenGray from "../../assets/icon/variants/green-gray.png";
import greenGrayMac from "../../assets/icon/variants/green-gray-macos.png";
import greenBlack from "../../assets/icon/variants/green-black.png";
import greenBlackMac from "../../assets/icon/variants/green-black-macos.png";
import blueBlack from "../../assets/icon/variants/blue-black.png";
import blueBlackMac from "../../assets/icon/variants/blue-black-macos.png";
import blueWhite from "../../assets/icon/variants/blue-white.png";
import blueWhiteMac from "../../assets/icon/variants/blue-white-macos.png";
import purpleBlack from "../../assets/icon/variants/purple-black.png";
import purpleBlackMac from "../../assets/icon/variants/purple-black-macos.png";
import purpleGlass from "../../assets/icon/variants/purple-glass.png";
import purpleGlassMac from "../../assets/icon/variants/purple-glass-macos.png";
import redBlack from "../../assets/icon/variants/red-black.png";
import redBlackMac from "../../assets/icon/variants/red-black-macos.png";
import redWhite from "../../assets/icon/variants/red-white.png";
import redWhiteMac from "../../assets/icon/variants/red-white-macos.png";
import yellowBlack from "../../assets/icon/variants/yellow-black.png";
import yellowBlackMac from "../../assets/icon/variants/yellow-black-macos.png";
import yellowGlass from "../../assets/icon/variants/yellow-glass.png";
import yellowGlassMac from "../../assets/icon/variants/yellow-glass-macos.png";

/** An imported image (nsh's ImageAsset). */
type ImageAsset = typeof greenGray;

export interface AppIconDef {
  id: string;
  label: string;
  /** The full-bleed tile (the picker, the app's mark, Windows' windows). */
  image: ImageAsset;
  /** The tile inset on its canvas as the Dock's icons are (macOS). */
  dock: ImageAsset;
}

export const APP_ICONS: AppIconDef[] = [
  { id: "green-black", label: "Green Black", image: greenBlack, dock: greenBlackMac },
  { id: "green-gray", label: "Green Gray", image: greenGray, dock: greenGrayMac },
  { id: "blue-black", label: "Blue Black", image: blueBlack, dock: blueBlackMac },
  { id: "blue-white", label: "Blue White", image: blueWhite, dock: blueWhiteMac },
  { id: "purple-black", label: "Purple Black", image: purpleBlack, dock: purpleBlackMac },
  { id: "purple-glass", label: "Purple Glass", image: purpleGlass, dock: purpleGlassMac },
  { id: "red-black", label: "Red Black", image: redBlack, dock: redBlackMac },
  { id: "red-white", label: "Red White", image: redWhite, dock: redWhiteMac },
  { id: "yellow-black", label: "Yellow Black", image: yellowBlack, dock: yellowBlackMac },
  { id: "yellow-glass", label: "Yellow Glass", image: yellowGlass, dock: yellowGlassMac },
];

export const DEFAULT_APP_ICON = "green-black";

/** The chosen icon (the default for an unknown id). */
export function appIconDef(id: string = settings().appIcon): AppIconDef {
  return APP_ICONS.find((i) => i.id === id) ?? APP_ICONS[0];
}

async function apply(def: AppIconDef): Promise<void> {
  const asset = platform.os === "macos" ? def.dock : def.image;
  const bytes = new Uint8Array(await (await fetch(asset.url)).arrayBuffer());
  await Nex.setAppIcon(bytes);
}

/** Keeps the running app's icon the chosen one: as it starts (unless it is
 * the default, which the app already has), as the choice changes, and as
 * Settings opens (a new window starts with the default). */
export function startAppIcon(): void {
  let changed = false;
  effect(() => {
    const id = settings().appIcon;
    settingsOpen();
    if (id !== DEFAULT_APP_ICON) changed = true;
    if (!changed) return;
    // Settings' window is made after this turn: give it a moment.
    setTimeout(() => void apply(appIconDef(id)).catch(() => {}), 60);
  });
}
