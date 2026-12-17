// One line of text that scrolls round when it has no room, fading at both
// edges, as Rex's update notice does. It rests first. With motion off it
// is cut short instead.

import { createAnimatedValue, effect, reduceMotion, signal, Text, View } from "nsh";
import { settings } from "../state/settings";

/** Points a second, and the space before the text comes round again. */
const SPEED = 30;
const GAP = 28;
const FADE = 10;
const REST = 1200;

export function Marquee(props: { text: string; class?: string }) {
  const room = signal(0);
  const width = signal(0);
  const x = createAnimatedValue(0);
  const still = () => reduceMotion() || settings().animationStyle === "off";
  const scrolls = () => !still() && width() > 0 && room() > 0 && width() > room() - 2 * FADE;
  const fade = () => (FADE / room()) * 100;
  effect(() => {
    const trip = width() + GAP;
    x.stop();
    x.set(0);
    if (scrolls()) x.keyframes([0, -trip], { duration: (trip / SPEED) * 1000, delay: REST, easing: "linear", iterations: "infinite" });
  });
  return (
    <View
      class="overflow-hidden"
      accessibilityLabel={props.text}
      onLayout={(e) => room.set(e.bounds.size.width)}
      style={{ maskImage: scrolls() ? `linear-gradient(to right, transparent, black ${fade()}%, black ${100 - fade()}%, transparent)` : "none" }}
    >
      {still() ? (
        <Text class={`line-clamp-1 ${props.class ?? ""}`} style={{ marginLeft: FADE }}>
          {props.text}
        </Text>
      ) : (
        <View class="flex-row" style={{ translate: [x, 0], gap: GAP, paddingLeft: FADE, width: 4000 }} accessibilityElementsHidden>
          <Text class={props.class} onLayout={(e) => width.set(e.bounds.size.width)}>
            {props.text}
          </Text>
          {scrolls() ? <Text class={props.class}>{props.text}</Text> : null}
        </View>
      )}
    </View>
  );
}
