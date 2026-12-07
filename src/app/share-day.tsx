import { useLocalSearchParams } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { captureRef } from "react-native-view-shot";

import {
  Button,
  Segmented,
  SheetHeader,
  Text,
  showToast,
} from "@/components/ui";
import { DayCard, type DayCardStyle } from "@/features/today/DayCard";
import { shareImage } from "@/features/today/shareImage";
import { useSheetTopInset } from "@/hooks/useTopInset";
import { todayKey } from "@/lib/dates";
import { space, useTheme } from "@/theme";
import { t } from "@/lib/i18n";

/** "Share your day": the day as one clean card, saved or shared as an image. */
export default function ShareDayScreen() {
  const { c } = useTheme();
  const top = useSheetTopInset();
  const { day } = useLocalSearchParams<{ day?: string }>();
  const date = day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : todayKey();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [look, setLook] = useState<DayCardStyle>("names");

  const share = async () => {
    if (!card.current || busy) return;
    setBusy(true);
    try {
      const uri = await captureRef(
        card as unknown as Parameters<typeof captureRef>[0],
        {
          format: "png",
          quality: 1,
          result: Platform.OS === "web" ? "data-uri" : "tmpfile",
        },
      );
      await shareImage(uri, `do-it-${date}.png`);
    } catch {
      showToast(
        t("Couldn’t make the image. Try a screenshot instead."),
        "alert-circle-outline",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.surfaceAlt }}>
      <View style={{ paddingTop: top, backgroundColor: c.bg }}>
        <SheetHeader title={t("Share your day")} cancelLabel={t("Close")} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ alignSelf: "stretch" }}>
          <Segmented
            options={[
              { value: "names", label: t("With names") },
              { value: "colours", label: t("Colours only") },
            ]}
            value={look}
            onChange={setLook}
          />
        </View>
        {/* Captured exactly as shown. */}
        <View
          ref={card}
          collapsable={false}
          style={{ borderRadius: 28, overflow: "hidden" }}
        >
          <DayCard day={date} look={look} />
        </View>
        <Button
          icon="share-outline"
          label={busy ? t("Making the image…") : t("Share")}
          onPress={share}
          disabled={busy}
          style={{ alignSelf: "stretch" }}
        />
        <Text variant="small" tone="muted" style={{ textAlign: "center" }}>
          {Platform.OS === "web"
            ? t("On a computer, this saves the picture.")
            : t("Save it to Photos or send it from the share sheet.")}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: "center",
    padding: space.lg,
    gap: space.lg,
    paddingBottom: space.xxl * 2,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
  },
});
