// Settings ▸ Terminal, laid out as Rex's: Typography (the font, chosen
// from a list, then one strip of captioned controls and a live preview in
// the terminal theme), Advanced font settings (character spacing and
// fallback fonts), colours, the cursor, selection, links and the shell
// (Windows: the default one, and shells added by hand).
// Only settings the terminal honors are shown.

import { computed, platform, Text, View } from "nsh";
import { Nex } from "nex-native";
import { terminalTheme } from "../state/appearance";
import { BASE_LINE, setSetting, settings, type CursorBlink, type CursorStyle, type LinkHandling } from "../state/settings";
import { Button, Card, ControlStrip, DisclosureRow, FontPicker, IconButton, PopupSelect, Row, Section, Stepper, StripCell, Switch, TERMINAL_FONT, TextField, terminalFamilies } from "../ui";
import { addCustomShell, removeCustomShell, shellChoices, shellsChoosable, updateCustomShell } from "../state/shell";
import type { CustomShell } from "../state/settings";
import { goTo } from "./SettingsWindow";

/** The family the terminal draws with when none is set: the bundled one. */
const DEFAULT_FAMILY = TERMINAL_FONT;

/** Monospaced families offered by Choose…; any other installed family can
 * be typed into its search field. */
const FAMILIES = (
  platform.os === "macos"
    ? ["Andale Mono", "Courier New", "Menlo", "Monaco", "SF Mono", "JetBrains Mono", "Fira Code", "Hack", "IBM Plex Mono", "Iosevka", "Source Code Pro"]
    : platform.os === "windows"
      ? ["Cascadia Code", "Cascadia Mono", "Consolas", "Courier New", "Lucida Console", "JetBrains Mono", "Fira Code", "Hack", "IBM Plex Mono", "Iosevka", "Source Code Pro"]
      : ["DejaVu Sans Mono", "Liberation Mono", "Noto Sans Mono", "Ubuntu Mono", "JetBrains Mono", "Fira Code", "Hack", "IBM Plex Mono", "Iosevka", "Source Code Pro"]
).sort((a, b) => a.localeCompare(b));

/** Families that commonly hold what a monospaced font lacks (CJK, symbols,
 * emoji), suggested first as fallbacks when installed. */
const FALLBACK_SUGGESTIONS =
  platform.os === "macos"
    ? ["PingFang SC", "PingFang TC", "PingFang HK", "Hiragino Sans", "Apple SD Gothic Neo", "Apple Color Emoji", "Symbols Nerd Font"]
    : platform.os === "windows"
      ? ["Microsoft YaHei", "Microsoft JhengHei", "Yu Gothic", "Malgun Gothic", "SimSun", "Segoe UI Emoji", "Segoe UI Symbol", "Symbols Nerd Font"]
      : ["Noto Sans CJK SC", "Noto Sans CJK TC", "Noto Sans CJK JP", "Noto Sans CJK KR", "WenQuanYi Micro Hei", "Noto Color Emoji", "Symbols Nerd Font"];

/** The families installed here, read once when first asked for. */
const installedFamilies = computed<string[]>(() => {
  try {
    return Nex.fontFamilies();
  } catch {
    return [];
  }
});

/** What the fallback picker offers: every installed family, the suggested
 * ones that are installed first; the suggestions alone when the families
 * cannot be read. */
const fallbackChoices = computed(() => {
  const all = installedFamilies();
  if (all.length === 0) return { suggested: FALLBACK_SUGGESTIONS, families: [] as string[] };
  const have = new Set(all.map((f) => f.toLowerCase()));
  return { suggested: FALLBACK_SUGGESTIONS.filter((f) => have.has(f.toLowerCase())), families: all };
});

const family = () => terminalFamilies(settings().fontFamily, settings().fallbackFonts);

/** A well in the terminal's own font and theme, inset in its card. */
function Well(props: { children?: any }) {
  const t = terminalTheme;
  return (
    <View class="rounded-[8px] border border-preview-border px-2.5 py-2 my-1.5" style={{ backgroundColor: t().background }}>
      {props.children}
    </View>
  );
}

function Mono(props: { children?: any; class?: string; color?: string; style?: any }) {
  return (
    <Text
      class={`font-mono ${props.class ?? ""}`}
      style={{
        fontFamily: family(),
        fontSize: settings().fontSize,
        lineHeight: Math.round(settings().fontSize * BASE_LINE * (1 + settings().lineHeight / 100)),
        letterSpacing: settings().characterSpacing,
        color: props.color ?? terminalTheme().foreground,
        ...props.style,
      }}
    >
      {props.children}
    </Text>
  );
}

/** Rex's three-line sample: a prompt, a warning, a bold result with an
 * italic aside. */
function FontPreview() {
  const t = terminalTheme;
  return (
    <Well>
      <View>
        <Mono>
          ~/rex <Mono color={t().ansi[5]}>⎇</Mono> main $ cargo build && cargo test
        </Mono>
        <Mono>main.rs:4: warning: unused variable `run`</Mono>
        <Mono class="font-bold">
          Build complete! <Mono class="italic font-normal">(1.24 sec)</Mono>
        </Mono>
      </View>
    </Well>
  );
}

function CursorPreview() {
  const t = terminalTheme;
  const cell = () => Math.round(settings().fontSize * 0.6);
  const line = () => Math.round(settings().fontSize * BASE_LINE);
  const shape = () => {
    const s = settings().cursorStyle;
    return s === "bar" ? { width: 2, height: line() } : s === "underline" ? { width: cell(), height: 2 } : { width: cell(), height: line() };
  };
  return (
    <Well>
      <View class="flex-row items-end">
        <Mono>{"~/rex $ "}</Mono>
        <View style={{ ...shape(), backgroundColor: t().cursor }} />
      </View>
    </Well>
  );
}

function SelectionPreview() {
  const t = terminalTheme;
  return (
    <Well>
      <Mono>
        {"On branch "}
        <Mono color={t().selectionForeground} style={{ backgroundColor: t().selectionBackground }}>
          feature/tabs
        </Mono>
      </Mono>
    </Well>
  );
}

/** A shell added by hand: its name, its command line and a remove button. */
function CustomShellRow(props: { shell: CustomShell }) {
  return (
    <View>
      <View class="h-px bg-separator" />
      <View class="flex-row items-center gap-2 py-2" style={{ minHeight: 39 }}>
        <TextField
          label="Shell name"
          placeholder="Name"
          width={128}
          value={props.shell.name}
          onChange={(v) => updateCustomShell(props.shell.id, { name: v })}
        />
        <View class="flex-1">
          <TextField
            label="Shell command line"
            placeholder={'"C:\\Program Files\\Git\\bin\\bash.exe" --login -i'}
            mono
            value={props.shell.command}
            onChange={(v) => updateCustomShell(props.shell.id, { command: v })}
          />
        </View>
        <IconButton icon="close" label={`Remove ${props.shell.name.trim() || "shell"}`} onPress={() => removeCustomShell(props.shell.id)} />
      </View>
    </View>
  );
}

export function TerminalPage() {
  const s = settings;
  return (
    <View testID="page-terminal">
      {/* Windows only: macOS and Linux start the login shell. */}
      <If when={shellsChoosable}>
        <Section footnote="New tabs and panes start this shell. Open a tab with another one from the ⌄ beside + in the toolbar, or New Tab with Shell… in the Command Palette.">
          <Card>
            <Row
              first
              label="Default shell"
              control={
                <PopupSelect
                  label="Default shell"
                  testID="terminal-shell"
                  value={s().shell}
                  options={[{ value: "auto", label: `Automatic (${shellChoices()[0]?.name ?? "PowerShell"})` }, ...shellChoices().map((c) => ({ value: c.id, label: c.name }))]}
                  onChange={(v) => setSetting("shell", v)}
                />
              }
            />
            <Row
              label="Custom shells"
              description="Offered beside the shells found here: a name and the command line that starts it."
              control={<Button testID="custom-shell-add" label="Add" icon="plus" onPress={() => addCustomShell()} />}
            />
            <Each of={s().customShells} key={(c) => c.id}>
              {(c) => <CustomShellRow shell={c()} />}
            </Each>
          </Card>
        </Section>
      </If>
      <Section title="Typography">
        <Card class="pb-1">
          <Row
            first
            label="Terminal font"
            control={
              <View class="flex-row items-center gap-3">
                <Text class="text-[13px] text-foreground line-clamp-1" style={{ fontFamily: s().fontFamily || DEFAULT_FAMILY }}>
                  {s().fontFamily || DEFAULT_FAMILY}
                </Text>
                <FontPicker
                  testID="terminal-font-choose"
                  label="Choose Terminal Font"
                  value={s().fontFamily}
                  families={FAMILIES}
                  defaultLabel={`Default (${DEFAULT_FAMILY})`}
                  onChange={(v) => setSetting("fontFamily", v)}
                />
              </View>
            }
          />
          <ControlStrip>
            <StripCell first caption="Font size" width={118}>
              <Stepper label="Font size" unit="pt" min={6} max={48} width={64} value={s().fontSize} onChange={(v) => setSetting("fontSize", v)} />
            </StripCell>
            <StripCell caption="Line height" width={118}>
              <Stepper label="Line height" unit="%" min={80} max={200} width={64} value={100 + s().lineHeight} onChange={(v) => setSetting("lineHeight", v - 100)} />
            </StripCell>
          </ControlStrip>
          <FontPreview />
        </Card>
      </Section>
      <View class="-mt-3 mb-6">
        <Card>
          <DisclosureRow first label="Advanced font settings" onPress={() => goTo("terminal:font")} testID="advanced-font" />
        </Card>
      </View>
      <Section title="Colors">
        <Card>
          <Row
            first
            label="Improve text contrast"
            description="Adjust unreadable text against its background."
            control={<Switch label="Improve text contrast" checked={s().improveContrast} onChange={(v) => setSetting("improveContrast", v)} />}
          />
        </Card>
      </Section>
      <Section title="Cursor">
        <Card>
          <CursorPreview />
          <Row
            first
            label="Cursor style"
            control={
              <PopupSelect
                label="Cursor style"
                value={s().cursorStyle}
                options={[
                  { value: "block" as CursorStyle, label: "Block" },
                  { value: "bar" as CursorStyle, label: "Bar" },
                  { value: "underline" as CursorStyle, label: "Underline" },
                ]}
                onChange={(v) => setSetting("cursorStyle", v)}
              />
            }
          />
          <Row
            label="Blink"
            control={
              <PopupSelect
                label="Blink"
                value={s().cursorBlink === "off" ? "off" : "normal"}
                options={[
                  { value: "off" as CursorBlink, label: "Off" },
                  { value: "normal" as CursorBlink, label: "On" },
                ]}
                onChange={(v) => setSetting("cursorBlink", v)}
              />
            }
          />
        </Card>
      </Section>
      <Section title="Selection">
        <Card>
          <SelectionPreview />
          <Row first label="Copy on selection" control={<Switch label="Copy on selection" checked={s().copyOnSelect} onChange={(v) => setSetting("copyOnSelect", v)} />} />
        </Card>
      </Section>
      <Section
        title="Links"
        footnote={`${platform.os === "macos" ? "⌘" : "Ctrl"}-click a link to open it. Web, mail, and file links open directly. Other links, such as ssh://, launch the app registered for them, and any program in a terminal can print one.`}
      >
        <Card>
          <Row
            first
            label="Links that open apps"
            control={
              <PopupSelect
                label="Links that open apps"
                value={s().linkHandling}
                options={[
                  { value: "askFirst" as LinkHandling, label: "Ask First" },
                  { value: "alwaysOpen" as LinkHandling, label: "Always Open" },
                  { value: "neverOpen" as LinkHandling, label: "Never Open" },
                ]}
                onChange={(v) => setSetting("linkHandling", v)}
              />
            }
          />
        </Card>
      </Section>
    </View>
  );
}

/** Terminal ▸ Advanced Font Settings: the preview, character spacing and
 * the fallback fonts, tried in order for characters the font lacks (any
 * installed family: CJK fonts are not monospaced). */
export function AdvancedFontPage() {
  const s = settings;
  const fallbacks = () => s().fallbackFonts;
  const offered = (f: string) => f !== (s().fontFamily || DEFAULT_FAMILY) && !fallbacks().includes(f);
  return (
    <View testID="page-terminal-font">
      <Section>
        <Card>
          <FontPreview />
          <Row
            first
            label="Character spacing"
            control={
              <Stepper label="Character spacing" unit="pt" min={-2} max={8} step={0.5} width={64} value={s().characterSpacing} onChange={(v) => setSetting("characterSpacing", v)} />
            }
          />
        </Card>
      </Section>
      <Section>
        <Card>
          <Row
            first
            label="Fallback fonts"
            description="Used in order for characters the terminal font doesn't have, such as Chinese, Japanese and Korean."
            control={
              <FontPicker
                testID="fallback-font-add"
                label="Add Fallback Font"
                buttonLabel="Add…"
                value=""
                suggested={fallbackChoices().suggested.filter(offered)}
                families={fallbackChoices().families.filter(offered)}
                limit={150}
                onChange={(v) => v && setSetting("fallbackFonts", [...fallbacks().filter((f) => f !== v), v])}
              />
            }
          />
          {fallbacks().map((f) => (
            <Row
              label={f}
              control={<IconButton icon="close" label={`Remove ${f}`} onPress={() => setSetting("fallbackFonts", fallbacks().filter((x) => x !== f))} />}
            />
          ))}
        </Card>
      </Section>
    </View>
  );
}
