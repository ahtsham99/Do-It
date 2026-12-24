import { useEffect, useMemo, useState } from "react";
import { PanResponder, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Icon, Text, tap } from "@/components/ui";
import { headed } from "@/features/nudges/messages";
import { t, tk } from "@/lib/i18n";

import { OB_FONTS } from "./fonts";

/** The same plan, getting firmer as the day goes on and it still isn't done. */
const NUDGES = [
  {
    time: "09:00",
    tone: tk("Gentle"),
    color: "#3FD68A",
    body: "It’s time for:",
  },
  {
    time: "13:00",
    tone: tk("Firm"),
    color: "#FFB25C",
    body: "You said you’d do this. Keep your word to yourself.",
  },
  {
    time: "18:00",
    tone: tk("Relentless"),
    color: "#FF5A4E",
    body: "Putting it off is how it gets forgotten. Do it now.",
  },
] as const;
const LAST = NUDGES.length - 1;

const STEP_MS = 700;
/** Every card has the same height so they sit neatly stacked on each other. */
const CARD_H = 112;
/** How far each older card peeks out below the one in front. */
const PEEK = 13;
/** How far a drag has to go to move one card. */
const DRAG_PER_CARD = 90;

const SPRING = { damping: 17, stiffness: 170, mass: 0.9 } as const;
/** How each card lands in the intro: quick, with a soft settle. */
const LAND = { duration: 420, easing: Easing.out(Easing.back(1.4)) };

/**
 * Three Lock Screen nudges for the same plan, stacked like real notifications.
 * Once the slide settles they land one after another on top of each other:
 * gentle in the morning, firm at lunch, then a relentless one that shakes.
 * Swipe the stack up or down (or tap a tone below it) to flip back and forth
 * and compare them.
 */
export function NudgeStack({
  active,
  reduce,
}: {
  active: boolean;
  reduce: boolean;
}) {
  // Which card is in front: 0 Gentle, 1 Firm, 2 Relentless. Below 0, none yet.
  const pos = useSharedValue(reduce ? LAST : -1);
  const shake = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const [front, setFront] = useState(reduce ? LAST : -1);

  // A little buzz each time a different card comes to the front: as they land
  // one after another, and as you flip through them.
  useAnimatedReaction(
    () => Math.round(pos.value),
    (n, prev) => {
      if (n === prev) return;
      scheduleOnRN(setFront, n);
      if (prev !== null && n >= 0)
        scheduleOnRN(tap, n === LAST ? "medium" : "light");
    },
  );

  const stopIntro = () => {
    cancelAnimation(pos);
    cancelAnimation(shake);
    shake.set(0);
  };

  useEffect(() => {
    if (!active) return;
    stopIntro();
    if (reduce) {
      pos.set(LAST);
      return;
    }
    pos.set(-1);
    // One card lands, then the next on top of it, then the last one shakes.
    pos.set(
      withDelay(
        250,
        withSequence(
          withTiming(0, LAND),
          withDelay(STEP_MS - LAND.duration, withTiming(1, LAND)),
          withDelay(STEP_MS - LAND.duration, withTiming(2, LAND)),
        ),
      ),
    );
    shake.set(
      withDelay(
        250 + 2 * STEP_MS + 200,
        withSequence(
          withTiming(1, { duration: 60 }),
          withTiming(-1, { duration: 90 }),
          withTiming(0.7, { duration: 80 }),
          withTiming(-0.4, { duration: 80 }),
          withTiming(0, { duration: 90, easing: Easing.out(Easing.quad) }),
        ),
      ),
    );
    return stopIntro;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reduce]);

  const goTo = (i: number) => {
    stopIntro();
    pos.set(reduce ? i : withSpring(i, SPRING));
  };

  // A vertical drag flips through the stack. Sideways drags are left to the
  // slides, so swiping between pages still works on top of the cards.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.3,
        onPanResponderGrant: () => {
          stopIntro();
          dragStart.set(Math.max(0, pos.get()));
        },
        onPanResponderMove: (_, g) => {
          // Pull down to go back to earlier nudges, push up to bring the next one.
          pos.set(
            Math.max(0, Math.min(LAST, dragStart.get() - g.dy / DRAG_PER_CARD)),
          );
        },
        onPanResponderRelease: (_, g) => {
          const target = Math.max(
            0,
            Math.min(
              LAST,
              Math.round(dragStart.get() - g.dy / DRAG_PER_CARD - g.vy * 0.6),
            ),
          );
          goTo(target);
        },
        onPanResponderTerminate: () => goTo(Math.max(0, Math.round(pos.get()))),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reduce],
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.stack} {...pan.panHandlers}>
        {NUDGES.map((n, i) => (
          <Nudge
            key={n.time}
            n={n}
            index={i}
            pos={pos}
            shake={i === LAST ? shake : undefined}
          />
        ))}
      </View>
      <View style={styles.pills}>
        {NUDGES.map((n, i) => {
          const on = i === front;
          return (
            <Pressable
              key={n.time}
              onPress={() => goTo(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              hitSlop={8}
              style={[
                styles.pill,
                on && { backgroundColor: n.color, borderColor: n.color },
              ]}
            >
              <Text
                style={[styles.pillText, OB_FONTS.textBold]}
                color={on ? "#111" : "rgba(255,255,255,0.8)"}
              >
                {t(n.tone)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Nudge({
  n,
  index,
  pos,
  shake,
}: {
  n: (typeof NUDGES)[number];
  index: number;
  pos: SharedValue<number>;
  shake?: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    // 0 = in front, 1 = one card behind, -1 = not arrived yet (or lifted away).
    const rel = pos.value - index;
    const s = shake?.value ?? 0;
    return {
      zIndex: 10 - Math.round(Math.max(rel, -0.4) * 2),
      opacity: interpolate(
        rel,
        [-1, -0.45, 0, 2, 3],
        [0, 1, 1, 0.55, 0],
        "clamp",
      ),
      transform: [
        {
          translateY:
            rel < 0
              ? interpolate(rel, [-1, 0], [-44, 0])
              : Math.min(rel, 2.5) * PEEK,
        },
        {
          scale:
            rel < 0
              ? interpolate(rel, [-1, 0], [1.04, 1])
              : 1 - Math.min(rel, 2.5) * 0.06,
        },
        { translateX: s * 7 },
        { rotate: `${s * 1.2}deg` },
      ],
    };
  });
  // Same layout as the real notification: "It’s time for:" leads into the plan's name.
  const { title, body } = headed(t("Answer emails"), t(n.body));
  return (
    <Animated.View style={[styles.card, style]}>
      <View style={styles.icon}>
        <Icon name="checkmark" size={16} color="#fff" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.top}>
          <Text
            numberOfLines={1}
            style={[styles.title, OB_FONTS.textBold]}
            color="#111"
          >
            {title}
          </Text>
          <Text style={[styles.time, OB_FONTS.textMedium]} color="#6B6B6B">
            {n.time}
          </Text>
        </View>
        <Text
          numberOfLines={2}
          style={[styles.body, OB_FONTS.text]}
          color="#2A2A2A"
        >
          {body}
        </Text>
        <View style={[styles.tone, { backgroundColor: n.color }]}>
          <Text style={[styles.toneText, OB_FONTS.textBold]} color="#111">
            {t(n.tone)}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 44, gap: 26 },
  stack: { height: CARD_H + PEEK * 2 + 6 },
  card: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: CARD_H,
    flexDirection: "row",
    gap: 11,
    padding: 13,
    borderRadius: 22,
    backgroundColor: "#fff",
    // Shadow tinted with the slide's teal, not grey.
    boxShadow: "0px 12px 28px rgba(2,40,44,0.45)",
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: "#EF8A3B",
    alignItems: "center",
    justifyContent: "center",
  },
  top: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, fontSize: 15 },
  time: { fontSize: 13, fontVariant: ["tabular-nums"] },
  body: { fontSize: 14, lineHeight: 19 },
  tone: {
    alignSelf: "flex-start",
    marginTop: "auto",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  toneText: { fontSize: 13 },
  pills: { flexDirection: "row", justifyContent: "center", gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.35)",
  },
  pillText: { fontSize: 13 },
});
