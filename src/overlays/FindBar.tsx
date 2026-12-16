// Find in a terminal (⌘F): a 300 × 38 capsule 10 pt from the pane's top
// right corner below its header. The terminal dims while it is open and
// every match lights up; the current one is yellow. Enter and ⌘G go to the
// next match, Shift+Enter and ⇧⌘G to the previous, Escape closes.

import { cleanup, keymap, Text, View } from "nsh";
import { Input } from "nsh/base";
import { find, terminalRef } from "../state/ui";
import { color, frosted, glassOn, IconButton, shadow } from "../ui";

export function FindBar(props: { pane: number }) {
  const query = () => find()?.query ?? "";
  const has = () => query().length > 0;
  const step = (backwards: boolean) => terminalRef(props.pane)?.findNext(backwards);
  const close = () => {
    find.set(null);
    setTimeout(() => terminalRef(props.pane)?.focus(), 0);
  };
  const off = keymap.bind(
    {
      escape: () => close(),
      "shift+enter": () => step(true),
    },
    { when: "always", overFocused: true },
  );
  cleanup(off);
  const counter = () => {
    const f = find();
    if (!f || !has()) return "";
    if (f.count === 0) return "No results";
    return `${f.current + 1}/${f.count}`;
  };
  return (
    <View
      testID="find-bar"
      class="absolute right-[10px] rounded-full"
      style={{ top: 32 + 10, width: 300, height: 38, boxShadow: glassOn() ? shadow.glass : shadow.toast }}
    >
      <View
        class={`flex-1 flex-row items-center rounded-full pl-3 pr-1.5 gap-1 ${glassOn() ? "" : "border border-panel-border"}`}
        style={frosted(color("panel"))}
      >
        <Input
          testID="find-input"
          class="flex-1 text-[13px] text-foreground"
          style={{ backgroundColor: "transparent", borderWidth: 0, padding: 0, caretColor: color("link") }}
          placeholder="Find"
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          submitBehavior="submit"
          value={query()}
          onChange={(e) => find.update((f) => (f ? { ...f, query: e.value } : f))}
          onSubmit={() => step(false)}
        />
        {has() ? <Text class="text-[13px] text-fg-muted">{counter()}</Text> : null}
        <View class="w-px h-4 bg-panel-separator mx-1" />
        <IconButton icon="chevronUp" label="Previous Match" dim={!has()} onPress={() => step(true)} />
        <IconButton icon="chevronDown" label="Next Match" dim={!has()} onPress={() => step(false)} />
        <IconButton testID="find-close" icon="close" label="Close Find" onPress={close} />
      </View>
    </View>
  );
}

