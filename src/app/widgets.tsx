import { useId, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Card, ListRow, Section, Segmented, SheetHeader, Text, Toggle } from '@/components/ui';
import { useSheetTopInset } from '@/hooks/useTopInset';
import { t, tk } from '@/lib/i18n';
import { supportsLocalNotifications } from '@/lib/notifications';
import { SKY_FILL, SKY_RING, type ArtPart } from '@/features/widget/activity';
import { showTodayCardNow } from '@/features/widget/sync';
import { widgetTheme, type WidgetPalette } from '@/features/widget/theme';
import { updateSettings } from '@/store/actions/settings';
import { useSettings } from '@/store/hooks';
import { radius, space, useTheme } from '@/theme';
import { colorFor } from '@/theme/colors';

/*
 * Settings > Widgets: see how the Today card and the Home Screen
 * widgets look, and change their colours. The previews are drawn here in the
 * app (close to, not exactly, what iOS draws).
 */

const ART: Record<ArtPart, { sky: number; body: number; hills: number }> = {
  morning: {
    sky: require('../../assets/images/activity/morning-sky.png'),
    body: require('../../assets/images/activity/morning-body.png'),
    hills: require('../../assets/images/activity/morning-hills.png'),
  },
  afternoon: {
    sky: require('../../assets/images/activity/afternoon-sky.png'),
    body: require('../../assets/images/activity/afternoon-body.png'),
    hills: require('../../assets/images/activity/afternoon-hills.png'),
  },
  evening: {
    sky: require('../../assets/images/activity/evening-sky.png'),
    body: require('../../assets/images/activity/evening-body.png'),
    hills: require('../../assets/images/activity/evening-hills.png'),
  },
  night: {
    sky: require('../../assets/images/activity/night-sky.png'),
    body: require('../../assets/images/activity/night-body.png'),
    hills: require('../../assets/images/activity/night-hills.png'),
  },
};

const PARTS: { value: ArtPart; label: string }[] = [
  { value: 'morning', label: tk('Morning') },
  { value: 'afternoon', label: tk('Afternoon') },
  { value: 'evening', label: tk('Evening') },
  { value: 'night', label: tk('Night') },
];
const GREETING: Record<ArtPart, string> = {
  morning: tk('Good morning'),
  afternoon: tk('Good afternoon'),
  evening: tk('Good evening'),
  night: tk('Good evening'),
};
const ICON: Record<ArtPart, string> = { morning: '☀️', afternoon: '🌤️', evening: '🌅', night: '🌙' };

const CARD_COLOURS: { value: 'default' | 'app'; label: string }[] = [
  { value: 'default', label: tk('Sky') },
  { value: 'app', label: tk('App colour') },
];
const FINISHES: { value: 'shaded' | 'flat'; label: string }[] = [
  { value: 'shaded', label: tk('Shaded') },
  { value: 'flat', label: tk('Flat') },
];
const WIDGET_STYLES: { value: 'colour' | 'theme'; label: string }[] = [
  { value: 'colour', label: tk('Full colour') },
  { value: 'theme', label: tk('App background') },
];

/** The widgets DoIt offers, for the "Add a widget" list. */
const WIDGETS: { name: string; where: string }[] = [
  { name: tk('Today'), where: tk('Home Screen and Lock Screen') },
  { name: tk('Habits'), where: tk('Home Screen') },
  { name: tk('Reminders'), where: tk('Home Screen and Lock Screen') },
  { name: tk('Notes'), where: tk('Home Screen and Lock Screen') },
  { name: tk('Focus'), where: tk('Home Screen') },
  { name: tk('Countdown'), where: tk('Home Screen') },
  { name: tk('Streak'), where: tk('Home Screen and Lock Screen') },
  { name: tk('Add a plan'), where: tk('Lock Screen') },
];

function partNow(): ArtPart {
  const h = new Date().getHours();
  return h < 5 || h >= 20 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
}

export default function WidgetsScreen() {
  const { c, dark } = useTheme();
  const sheetTop = useSheetTopInset();
  const s = useSettings();
  const [part, setPart] = useState<ArtPart>(partNow);
  const cardLook = s.todayCardColor === 'app' ? 'app' : 'default';
  const app = colorFor(s.nightColor, s.customColor);
  const cardFill: [string, string] = cardLook === 'app' ? [app.glow[1], app.glow[1]] : SKY_FILL[part];
  const cardRing = cardLook === 'app' ? app.swatch[0] : SKY_RING;
  const wt = widgetTheme(s);
  const pal = dark ? wt.dark : wt.light;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: sheetTop }}>
        <SheetHeader title={t('Widgets')} cancelLabel={t('Done')} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {/* TEST BUILD ONLY */}
        <Pressable onPress={() => setTimeout(() => { throw new Error('test: close the app'); }, 50)}><Card><Text>Close the app (test)</Text></Card></Pressable>
        <Text tone="muted" style={{ lineHeight: 22 }}>
          {t('Your day at a glance, without opening the app: the Today card on your Lock Screen and your Home Screen widgets.')}
        </Text>
        <Section title={tk('Today card')}>
          <Card style={{ gap: space.md }}>
            <Text variant="small" tone="muted">
              {t('Your plans and progress on the Lock Screen, from the morning. Its picture follows the sun where you are.')}
            </Text>
            {/* Preview of the Lock Screen card */}
            <View style={styles.activity}>
              {/* Old and new looks cross-fade when the colour or time changes. */}
              <Fade k={cardFill.join()}>
                <Fill colors={cardFill} vertical />
              </Fade>
              <Fade k={part}>
                <View style={styles.art}>
                  <Image source={ART[part].sky} style={styles.layer} />
                  <Image source={ART[part].body} style={styles.layer} />
                  <Image source={ART[part].hills} style={styles.layer} />
                </View>
              </Fade>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.white, styles.shadow, { fontSize: 19, fontWeight: '700' }]} numberOfLines={1}>
                    {`${ICON[part]} ${s.name?.trim() ? `${t(GREETING[part])}, ${s.name.trim()}` : t(GREETING[part])}`}
                  </Text>
                  <Text style={[styles.white, styles.shadow, { fontSize: 13, opacity: 0.8 }]} numberOfLines={2}>
                    {t('One thing at a time. You’ve got this.')}
                  </Text>
                </View>
                <Ring ratio={1 / 3} color={cardRing} />
              </View>
              <View style={{ gap: 6, maxWidth: 220 }}>
                <PlanRow ring={cardRing} time="09:00" title={t('Morning walk')} done />
                <PlanRow ring={cardRing} time="13:00" title={t('Reply to emails')} />
                <PlanRow ring={cardRing} time="18:30" title={t('Gym')} />
              </View>
            </View>
            <Segmented options={PARTS} value={part} onChange={setPart} />
            <View style={{ gap: 2 }}>
              <Text style={styles.label}>{t('Card colour')}</Text>
              <Text variant="small" tone="muted">
                {cardLook === 'app' ? t('The card uses your app colour all day.') : t('The card is the sky in its picture: blue by day, sunset colours in the evening, then night blue.')}
              </Text>
            </View>
            <Segmented tone="accent" options={CARD_COLOURS} value={cardLook} onChange={(todayCardColor) => updateSettings({ todayCardColor })} />
          </Card>
          {Platform.OS === 'ios' && supportsLocalNotifications && (
            <Card padded={false} style={styles.group}>
              <ListRow
                label={t('Today card on Lock Screen')}
                detail={s.notificationsEnabled ? t('Your plans and progress in colour, from the morning') : t('Turn on notifications in Settings to see the card.')}
                last
                right={
                  <Toggle
                    value={s.todayCardOn !== false}
                    onValueChange={(todayCardOn) => {
                      if (todayCardOn) showTodayCardNow();
                      updateSettings({ todayCardOn });
                    }}
                  />
                }
              />
            </Card>
          )}
        </Section>

        <Section title={tk('Home Screen widgets')}>
          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', gap: space.md, justifyContent: 'center' }}>
              {/* Switching style or finish cross-fades, like the pill slides. */}
              <View style={styles.widgetSlot}>
                <Fade k={JSON.stringify(pal)}>
                  <TodayPreview pal={pal} border={wt.filled ? undefined : c.border} />
                </Fade>
              </View>
              <View style={styles.widgetSlot}>
                <Fade k={JSON.stringify(pal)}>
                  <StreakPreview pal={pal} border={wt.filled ? undefined : c.border} />
                </Fade>
              </View>
            </View>
            <View style={{ gap: 2 }}>
              <Text style={styles.label}>{t('Widget style')}</Text>
              <Text variant="small" tone="muted">
                {wt.filled ? t('Filled with your app colour.') : t('Your app background, with your app colour for ticks and numbers.')}
              </Text>
            </View>
            <Segmented tone="accent" options={WIDGET_STYLES} value={s.widgetStyle === 'theme' ? 'theme' : 'colour'} onChange={(widgetStyle) => updateSettings({ widgetStyle })} />
            <View style={{ gap: 2 }}>
              <Text style={styles.label}>{t('Finish')}</Text>
              <Text variant="small" tone="muted">
                {t('Shaded gives a soft light-to-deep fade. Flat is one even colour.')}
              </Text>
            </View>
            <Segmented tone="accent" options={FINISHES} value={s.widgetFinish === 'flat' ? 'flat' : 'shaded'} onChange={(widgetFinish) => updateSettings({ widgetFinish })} />
            <Text variant="small" tone="muted">
              {t('Widgets change colour with your app colour and light or dark mode. Countdowns keep their own colours.')}
            </Text>
          </Card>
        </Section>

        <Section title={tk('Add a widget')}>
          <Card style={{ gap: space.sm }}>
            <Text variant="small" tone="muted" style={{ lineHeight: 20 }}>
              {t('Touch and hold an empty spot on your Home Screen, tap Edit, then Add Widget, and search for Do It. On the Lock Screen, touch and hold it, then tap Customise.')}
            </Text>
            {WIDGETS.map((w) => (
              <View key={w.name} style={[styles.widgetLine, { borderTopColor: c.border }]}>
                <Text style={styles.label}>{t(w.name)}</Text>
                <Text variant="small" tone="muted">
                  {t(w.where)}
                </Text>
              </View>
            ))}
          </Card>
        </Section>
      </ScrollView>
    </View>
  );
}

/** Fills its box; when k changes, the new content fades in over the old as it fades out. */
function Fade({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <Animated.View key={k} entering={FadeIn.duration(350)} exiting={FadeOut.duration(350)} style={StyleSheet.absoluteFill} pointerEvents="none">
      {children}
    </Animated.View>
  );
}

/** A background fill: a gradient (vertical, or diagonal like the widgets) or one colour. */
function Fill({ colors, vertical }: { colors: string[]; vertical?: boolean }) {
  const id = `fill${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    // The Svg sits in its own absolute box: on iOS "100%" inside a padded
    // view only covered the content area, which left hard edges.
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '0.7'} y2="1">
          {colors.map((col, i) => (
            <Stop key={i} offset={colors.length > 1 ? i / (colors.length - 1) : 0} stopColor={col} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

function TodayPreview({ pal, border }: { pal: WidgetPalette; border?: string }) {
  return (
    <View style={[styles.widget, { backgroundColor: pal.bg }, border ? { borderColor: border, borderWidth: StyleSheet.hairlineWidth } : null]}>
      {pal.shade && <Fill colors={pal.shade} />}
      <Text style={{ color: pal.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>{t('Today')}</Text>
      <Text style={{ color: pal.accent, fontSize: 26, fontWeight: '800' }}>1/3</Text>
      <View style={{ gap: 5 }}>
        {[t('Reply to emails'), t('Gym')].map((x) => (
          <View key={x} style={[styles.widgetRow, { backgroundColor: pal.card }]}>
            <View style={[styles.dot, { borderColor: pal.accent }]} />
            <Text style={{ color: pal.text, fontSize: 11, fontWeight: '600', flex: 1 }} numberOfLines={1}>
              {x}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function StreakPreview({ pal, border }: { pal: WidgetPalette; border?: string }) {
  return (
    <View style={[styles.widget, { backgroundColor: pal.bg }, border ? { borderColor: border, borderWidth: StyleSheet.hairlineWidth } : null]}>
      {pal.shade && <Fill colors={pal.shade} />}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: pal.text, fontSize: 14, fontWeight: '700' }}>{t('Streak')}</Text>
        <Text style={{ fontSize: 16 }}>🔥</Text>
      </View>
      <View style={{ flex: 1 }} />
      <Text style={{ color: pal.flame, fontSize: 40, fontWeight: '800', lineHeight: 44 }}>12</Text>
      <Text style={{ color: pal.muted, fontSize: 11, fontWeight: '600' }}>{t('day streak')}</Text>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[1, 1, 0, 1, 1, 1, 0].map((on, i) => (
          <View key={i} style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: on ? pal.accent : pal.faint }} />
        ))}
      </View>
    </View>
  );
}

function Ring({ ratio, color }: { ratio: number; color: string }) {
  const r = 22;
  const len = 2 * Math.PI * r;
  return (
    <View style={styles.ring}>
      <Svg width={52} height={52} style={StyleSheet.absoluteFill}>
        <Circle cx={26} cy={26} r={26} fill="#0A1E2D8C" />
        <Circle cx={26} cy={26} r={r} stroke="#FFFFFF33" strokeWidth={5} fill="none" />
        <Circle cx={26} cy={26} r={r} stroke={color} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${len * ratio} ${len}`} transform="rotate(-90 26 26)" />
      </Svg>
      <Text style={[styles.white, { fontSize: 13, fontWeight: '700' }]}>1/3</Text>
    </View>
  );
}

function PlanRow({ ring, time, title, done }: { ring: string; time: string; title: string; done?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ color: done ? '#FFFFFF80' : ring, fontSize: 14, fontWeight: '700' }}>{done ? '✓' : '○'}</Text>
      <Text style={[styles.white, { fontSize: 13, fontWeight: '600', opacity: 0.8 }]}>{time}</Text>
      <Text style={[styles.white, styles.shadow, { fontSize: 15, fontWeight: done ? '400' : '600', flex: 1 }, done && { opacity: 0.5, textDecorationLine: 'line-through' }]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  label: { fontWeight: '600', fontSize: 16 },
  group: { overflow: 'hidden', paddingHorizontal: space.xl - 4 },
  activity: { borderRadius: 22, padding: 16, gap: 10, overflow: 'hidden' },
  art: { position: 'absolute', right: 0, bottom: 0, width: 250, height: 190 },
  layer: { position: 'absolute', left: 0, top: 0, width: 250, height: 190 },
  white: { color: '#FFFFFF' },
  shadow: { textShadowColor: '#00000059', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },
  ring: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  widgetSlot: { width: 150, height: 150 },
  widget: { width: 150, height: 150, borderRadius: radius.xl, padding: 12, gap: 4, overflow: 'hidden' },
  widgetRow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 5 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  widgetLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
