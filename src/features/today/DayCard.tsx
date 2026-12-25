import { StyleSheet, View } from "react-native";

import { Text } from "@/components/ui";
import { useNudges } from "@/features/nudges/useNudges";
import { occurrencesOn } from "@/features/tasks/logic";
import { PlanIcon } from "@/features/tasks/PlanIcon";
import { layoutDay } from "@/features/today/dayLayout";
import {
  formatDay,
  formatDuration,
  formatTime,
  fromKey,
  type DayKey,
} from "@/lib/dates";
import { useSettings, useTasks } from "@/store/hooks";
import { useStore } from "@/store/store";
import { LOGO, SERIF, hexAlpha, textOn, useTheme, wash } from "@/theme";
import { locale, t, tn } from "@/lib/i18n";

const TRACK = 300;
const toMin = (hhmm: string) =>
  Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** How the plans look on the card: with their names, or as plain colour blocks (nice for a story post). */
export type DayCardStyle = "names" | "colours";

/** "Your day" as one clean card: the coloured timeline and a few big numbers. Made to be shared. */
export function DayCard({
  day,
  look = "names",
}: {
  day: DayKey;
  look?: DayCardStyle;
}) {
  const named = look === "names";
  const { c } = useTheme();
  const { paint } = useTheme();
  const { use24h } = useSettings();
  const n = useNudges();
  const tasks = useTasks();
  const sessions = useStore((s) => s.sessions);
  const items = occurrencesOn(tasks, day);
  const timed = items
    .filter((o) => o.task.time)
    .sort((a, b) => (a.task.time! < b.task.time! ? -1 : 1));
  const anytime = items.filter((o) => !o.task.time);
  const done = items.filter((o) => o.done).length;
  const focused = sessions
    .filter((x) => x.mode === "focus" && x.day === day && !x.deletedAt)
    .reduce((m, x) => m + x.minutes, 0);

  // Hours shown: at least 7am–10pm, stretched to fit the day's plans.
  const starts = timed.map((o) => toMin(o.task.time!));
  const ends = timed.map((o) => toMin(o.task.time!) + (o.task.duration ?? 30));
  const from = Math.min(7 * 60, ...starts.map((m) => Math.floor(m / 60) * 60));
  const to = Math.max(22 * 60, ...ends.map((m) => Math.ceil(m / 60) * 60));
  // Short plans get a minimum height and real overlaps sit side by side, so blocks never cover each other.
  const {
    placed,
    height: trackH,
    y,
  } = layoutDay(
    timed.map((o) => ({
      start: toMin(o.task.time!),
      duration: o.task.duration,
    })),
    { from, to, track: TRACK, minHeight: named ? 20 : 10, gap: 2 },
  );
  // Five hour labels across the day, skipping any that would crowd the one above after stretching.
  const ticks = [0, 1, 2, 3, 4]
    .map((i) => from + Math.round(((to - from) * i) / 4 / 60) * 60)
    .filter((m, i, all) => i === 0 || y(m) - y(all[i - 1]) >= 16);

  const weekday = new Intl.DateTimeFormat(locale(), { weekday: "long" }).format(
    fromKey(day),
  );
  const solid = (color?: string | null) => (color ? paint(color) : c.accent);

  return (
    <View
      style={[styles.card, { backgroundColor: c.bg, borderColor: c.border }]}
    >
      <View style={styles.head}>
        {/* No numberOfLines: the web image capture measures text slightly differently and would cut it. */}
        <Text
          style={{
            fontFamily: SERIF,
            fontSize: 36,
            lineHeight: 40,
            letterSpacing: -0.6,
          }}
        >
          {weekday}
        </Text>
        <Text
          variant="small"
          tone="muted"
          style={{ fontSize: 12, flexShrink: 1, textAlign: "right" }}
        >
          {formatDay(day, { relative: false })}
        </Text>
      </View>

      {anytime.length > 0 && (
        <View style={styles.chips}>
          {anytime.slice(0, 3).map((o) =>
            named ? (
              <View
                key={o.task.id}
                style={[
                  styles.chip,
                  {
                    backgroundColor: o.task.color
                      ? hexAlpha(solid(o.task.color), 0.18)
                      : c.surfaceAlt,
                  },
                ]}
              >
                <PlanIcon task={o.task} size={11} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.chipText,
                    o.done && { textDecorationLine: "line-through" },
                  ]}
                  color={o.done ? c.textMuted : c.text}
                >
                  {o.done ? "✓ " : o.missed ? "✕ " : ""}
                  {o.task.title}
                </Text>
              </View>
            ) : (
              <View
                key={o.task.id}
                style={[
                  styles.dot,
                  {
                    backgroundColor: solid(o.task.color),
                    opacity: o.done ? 1 : 0.45,
                  },
                ]}
              />
            ),
          )}
          {anytime.length > 3 && (
            <Text variant="small" tone="muted" style={{ fontSize: 11 }}>
              {t("{n} more", { n: anytime.length - 3 })}
            </Text>
          )}
        </View>
      )}

      {timed.length > 0 && (
        <View style={styles.timeline}>
          <View style={{ width: 34, height: trackH }}>
            {ticks.map((m) => (
              <Text
                key={m}
                variant="small"
                tone="faint"
                style={[styles.tick, { top: y(m) - 6 }]}
              >
                {formatTime(
                  `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:00`,
                  use24h,
                ).replace(":00", "")}
              </Text>
            ))}
          </View>
          <View
            style={[
              styles.track,
              { height: trackH, borderLeftColor: c.border },
            ]}
          >
            <View style={styles.lanes}>
              {timed.map((o, i) => {
                const p = placed[i];
                const full = solid(o.task.color);
                // Not done yet: a paler block, with its name still at full strength.
                const fill = o.done ? full : wash(c.bg, full, 0.45);
                const w = 100 / p.lanes;
                return (
                  <View
                    key={o.task.id}
                    style={[
                      styles.block,
                      named ? styles.blockNamed : styles.blockPlain,
                      {
                        top: p.top,
                        height: p.height,
                        left: `${p.lane * w}%`,
                        width: `${w}%`,
                        backgroundColor: fill,
                      },
                      p.lane < p.lanes - 1 && {
                        borderRightWidth: 2,
                        borderRightColor: c.bg,
                      },
                    ]}
                  >
                    {named && (
                      <PlanIcon
                        task={o.task}
                        size={11}
                        color={o.done ? textOn(full) : c.text}
                      />
                    )}
                    {named && (
                      <Text
                        numberOfLines={1}
                        color={o.done ? textOn(full) : c.text}
                        style={{
                          flexShrink: 1,
                          fontSize: 11,
                          lineHeight: 14,
                          fontWeight: "600",
                        }}
                      >
                        {o.done ? "✓ " : o.missed ? "✕ " : ""}
                        {o.task.title}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      )}

      <View style={[styles.numbers, { borderTopColor: c.border }]}>
        <View>
          <Text style={styles.num}>
            {done}/{items.length}
          </Text>
          <Text variant="small" tone="muted" style={styles.label}>
            {tn(items.length, "plan", "plans")}
          </Text>
        </View>
        {focused > 0 && (
          <View>
            <Text style={styles.num}>{formatDuration(focused)}</Text>
            <Text variant="small" tone="muted" style={styles.label}>
              {t("focused")}
            </Text>
          </View>
        )}
        <View>
          <Text style={styles.num}>{n.streak}</Text>
          <Text variant="small" tone="muted" style={styles.label}>
            {t("day streak")}
          </Text>
        </View>
      </View>
      <Text
        tone="faint"
        style={{
          fontFamily: LOGO,
          fontSize: 16,
          textAlign: "center",
          marginTop: 12,
        }}
      >
        {t("Do It")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 340,
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 16,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 140,
  },
  chipText: { flexShrink: 1, fontSize: 11, fontWeight: "500" },
  timeline: { flexDirection: "row", marginTop: 16 },
  tick: { position: "absolute", left: 0, fontSize: 10 },
  dot: { width: 28, height: 10, borderRadius: 999 },
  track: {
    flex: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    position: "relative",
  },
  lanes: { position: "absolute", top: 0, bottom: 0, left: 8, right: 0 },
  block: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    overflow: "hidden",
  },
  blockNamed: { borderRadius: 8, paddingHorizontal: 8 },
  blockPlain: { borderRadius: 4 },
  numbers: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  num: { fontFamily: SERIF, fontSize: 30, lineHeight: 34 },
  label: { fontSize: 11 },
});
