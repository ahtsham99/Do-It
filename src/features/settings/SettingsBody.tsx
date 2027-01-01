import { useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { DateTimeField } from '@/components/pickers';
import { Button, Card, Icon, IconButton, ListRow, Press, Segmented, SlideToConfirm, Text, Toggle, showDialog, showToast } from '@/components/ui';
import { ScreenScroll } from '@/components/ui/Screen';
import { eraseEverything } from '@/features/data/erase';
import { pick } from '@/features/nudges/messages';
import { PERSONAS } from '@/features/onboarding/suggestions';
import { Avatar } from '@/features/profile/Avatar';
import { APP_VERSION } from '@/lib/appInfo';
import { saveBackup } from '@/lib/backup';
import { cloudSupported } from '@/lib/cloudBackup';
import { t, deviceVariant, variantName, tk } from '@/lib/i18n';
import { requestNotificationPermission, supportsLocalNotifications } from '@/lib/notifications';
import { PREMIUM_AVAILABLE, showLockedPremium, useEntitlements } from '@/lib/premium';
import { updateSettings } from '@/store/actions/settings';
import { useSettings } from '@/store/hooks';
import type { ThemePreference, Tone } from '@/store/types';
import { DAY_BACKGROUNDS, FREE_COLORS, NIGHT_BACKGROUNDS, NIGHT_COLORS, customColor, radius, setColorPreview, space, useTheme, type DayBackground, type NightBackground } from '@/theme';
import { styleFor } from '@/theme/fonts';
import { startTour } from '@/features/tour/tour';

import { PremiumPalettes } from './PremiumPalettes';

const TONES: { value: Tone; label: string; blurb: string }[] = [
  { value: 'gentle', label: tk('Gentle'), blurb: tk('Soft reminders, no pressure.') },
  { value: 'balanced', label: tk('Firm'), blurb: tk('Clear and steady. The default.') },
  { value: 'savage', label: tk('Relentless'), blurb: tk('Direct reminders that keep you moving.') },
];
const THEMES: { value: ThemePreference; label: string; icon?: 'sunny-outline' | 'moon-outline' }[] = [
  { value: 'system', label: tk('Auto') },
  { value: 'light', label: tk('Light'), icon: 'sunny-outline' },
  { value: 'dark', label: tk('Dark'), icon: 'moon-outline' },
];

/** All settings, as cards. Used by the Settings screen (and can be embedded). */
export function SettingsBody() {
  const { c } = useTheme();
  const s = useSettings();
  // After "Erase all data", the last step is a slide rather than another tap. It opens at the very end of the page, half
  // below the screen, so the page moves up to show it.
  const [eraseArmed, setEraseArmed] = useState(false);
  const eraseBox = useRef<ComponentRef<typeof View>>(null);
  const page = useContext(ScreenScroll);
  useEffect(() => {
    if (eraseArmed) page?.reveal(eraseBox.current);
  }, [eraseArmed, page]);
  const entitlements = useEntitlements();
  const { isPremium } = entitlements;

  const toggleNotifications = async (on: boolean) => {
    if (!on) return updateSettings({ notificationsEnabled: false });
    const ok = await requestNotificationPermission();
    updateSettings({ notificationsEnabled: ok });
    if (!ok) showToast(t('Notifications are blocked in system settings'), 'notifications-off');
  };

  const askToErase = () =>
    showDialog({
      title: t('Erase everything?'),
      message: t('All reminders, habits, countdowns, focus history and streaks will be deleted. This can’t be undone.'),
      actions: [
        { label: t('Back up first'), onPress: () => saveBackup().catch(() => showToast(t('Couldn’t save the backup'), 'alert-circle-outline')) },
        // A second, separate step: erasing is the one thing that can't be brought back.
        { label: t('Erase all data'), destructive: true, onPress: () => setEraseArmed(true) },
      ],
    });
  const erase = async () => {
    if (await eraseEverything()) return;
    setEraseArmed(false);
    showToast(t('Couldn’t erase everything. Try again.'), 'alert-circle-outline');
  };

  return (
    <>
      <Press onPress={() => router.push('/profile')} accessibilityLabel={t('Profile')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <Avatar size={52} small />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.label}>{s.name.trim() || t('Your profile')}</Text>
            <Text variant="small" tone="muted">
              {(s.persona === 'other' && s.personaLabel.trim()) || t(PERSONAS.find((p) => p.value === s.persona)?.label ?? '') || t('Tell us who you are')}
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} color={c.outline} />
        </Card>
      </Press>

      <Card style={{ gap: space.md }}>
        <Text style={styles.label}>{t('Appearance')}</Text>
        <Segmented tone="accent" options={THEMES} value={s.theme} onChange={(theme) => updateSettings({ theme })} />
        <View style={{ gap: space.sm, marginTop: space.xs }}>
          <Text variant="small" tone="muted">
            {t('App colour')}
          </Text>
          <View style={styles.swatches}>
            {FREE_COLORS.map((k) => {
              const n = NIGHT_COLORS[k];
              const on = s.nightColor === k;
              return (
                <Press
                  key={k}
                  onPress={() => (setColorPreview(null), updateSettings({ nightColor: k }))}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t('{label} app colour', { label: t(n.label) })}
                  style={styles.swatchItem}>
                  <View style={[styles.swatch, { borderColor: on ? c.text : 'transparent' }]}>
                    <GradientSwatch from={n.swatch[0]} to={n.swatch[1]} id={k} />
                  </View>
                  <Text variant="small" tone={on ? 'default' : 'muted'} numberOfLines={2} style={[styles.swatchName, { fontWeight: on ? '600' : '400' }]}>
                    {t(n.label)}
                  </Text>
                </Press>
              );
            })}
            {/* Any colour you like */}
            <Press
              onPress={() => router.push('/color')}
              accessibilityRole="radio"
              accessibilityState={{ selected: s.nightColor === 'custom' }}
              accessibilityLabel={t('Custom app colour')}
              style={styles.swatchItem}>
              <View style={[styles.swatch, { borderColor: s.nightColor === 'custom' ? c.text : 'transparent' }]}>
                {s.nightColor === 'custom' ? (
                  <GradientSwatch from={customColor(s.customColor).swatch[0]} to={customColor(s.customColor).swatch[1]} id="custom" />
                ) : (
                  <RainbowSwatch />
                )}
              </View>
              <Text variant="small" tone={s.nightColor === 'custom' ? 'default' : 'muted'} numberOfLines={2} style={[styles.swatchName, { fontWeight: s.nightColor === 'custom' ? '600' : '400' }]}>
                {t('Custom')}
              </Text>
            </Press>
          </View>
        </View>
        {showLockedPremium(entitlements.has('themes')) && <PremiumPalettes />}
        <View style={{ gap: space.sm }}>
          <Text variant="small" tone="muted">
            {t('Day background')}
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {(Object.keys(DAY_BACKGROUNDS) as DayBackground[]).map((k) => (
              <BgChoice key={k} label={DAY_BACKGROUNDS[k].label} color={DAY_BACKGROUNDS[k].bg} card={DAY_BACKGROUNDS[k].surface} on={((s.dayBackground as string) === 'linen' ? 'peach' : s.dayBackground) === k} onPress={() => updateSettings({ dayBackground: k })} />
            ))}
          </View>
          <Text variant="small" tone="muted" style={{ marginTop: space.xs }}>
            {t('Night background')}
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {(Object.keys(NIGHT_BACKGROUNDS) as NightBackground[]).map((k) => (
              <BgChoice key={k} label={NIGHT_BACKGROUNDS[k].label} color={NIGHT_BACKGROUNDS[k].bg} card={NIGHT_BACKGROUNDS[k].surface} shade={NIGHT_BACKGROUNDS[k].shade} on={s.nightBackground === k} onPress={() => updateSettings({ nightBackground: k })} />
            ))}
          </View>
        </View>
        <Press onPress={() => router.push('/fonts')} accessibilityRole="button" style={[styles.fontsRow, { borderTopColor: c.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.label}>{t('Fonts')}</Text>
            <Text variant="small" tone="muted">
              {styleFor({ logo: s.logoFont, display: s.displayFont, text: s.textFont }) ? t('{name} style', { name: t(styleFor({ logo: s.logoFont, display: s.displayFont, text: s.textFont })!.label) }) : t('Custom style')}
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} color={c.outline} />
        </Press>
        {Platform.OS === 'ios' && (
          <Press onPress={() => router.push('/widgets')} accessibilityRole="button" style={[styles.fontsRow, { borderTopColor: c.border }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.label}>{t('Widgets')}</Text>
              <Text variant="small" tone="muted">
                {t('Your Today card and widgets: preview and colours')}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={c.outline} />
          </Press>
        )}
      </Card>

      <Card style={{ gap: space.md }}>
        <Text style={styles.label}>{t('Nudges')}</Text>
        <Text tone="muted" style={{ lineHeight: 23 }}>
          {t('How firmly should we remind you?')} “{pick('overdue', s.tone, 'preview')}”
        </Text>
        {/* A plain list with a tick, like the Language page. */}
        <View>
          {TONES.map((tone) => {
            const on = s.tone === tone.value;
            return (
              <Press
                key={tone.value}
                onPress={() => updateSettings({ tone: tone.value })}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[styles.option, { borderTopColor: c.border }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontWeight: on ? '600' : '400' }}>{t(tone.label)}</Text>
                  <Text variant="small" tone="muted">
                    {t(tone.blurb)}
                  </Text>
                </View>
                {on && <Icon name="checkmark" size={22} color={c.accentInk} />}
              </Press>
            );
          })}
        </View>
      </Card>

      <Card padded={false} style={styles.group}>
        <ListRow
          label={t('Notifications')}
          detail={
            supportsLocalNotifications
              ? t('Morning prompt, evening check-in, reminders and focus timer')
              : t('In the web app, nudges show as banners on Today. Push notifications come with the native app.')
          }
          right={supportsLocalNotifications ? <Toggle value={s.notificationsEnabled} onValueChange={toggleNotifications} /> : undefined}
        />
        <ListRow
          label={t('Plan your day for tomorrow')}
          detail={t('A big nudge at night to set up tomorrow')}
          right={<Toggle value={s.planTomorrowOn} onValueChange={(planTomorrowOn) => updateSettings({ planTomorrowOn })} />}
        />
        {s.planTomorrowOn && (
          <ListRow
            label={t('Remind me at')}
            right={<DateTimeField mode="time" value={s.planTomorrowTime} onChange={(planTomorrowTime) => updateSettings({ planTomorrowTime })} use24h={s.use24h} />}
          />
        )}
        <ListRow
          label={t('Morning briefing')}
          detail={t('Good morning, with today’s plans, then your reminders')}
          right={<Toggle value={s.morningPlanOn !== false} onValueChange={(morningPlanOn) => updateSettings({ morningPlanOn })} />}
        />
        {s.morningPlanOn !== false && (
          <ListRow
            label={t('Briefing time')}
            right={<DateTimeField mode="time" value={s.dailyPromptTime} onChange={(dailyPromptTime) => updateSettings({ dailyPromptTime })} use24h={s.use24h} />}
          />
        )}
        <ListRow
          label={t('Evening check-in')}
          detail={t('When we check in on what’s left')}
          last
          right={<DateTimeField mode="time" value={s.eveningCheckTime} onChange={(eveningCheckTime) => updateSettings({ eveningCheckTime })} use24h={s.use24h} />}
        />
      </Card>

      <Card padded={false} style={styles.group}>
        <ListRow
          label={t('Focus length')}
          right={<Stepper value={s.focusMinutes} min={5} max={120} step={5} onChange={(focusMinutes) => updateSettings({ focusMinutes })} />}
        />
        <ListRow
          label={t('Break length')}
          last
          right={<Stepper value={s.breakMinutes} min={1} max={30} step={1} onChange={(breakMinutes) => updateSettings({ breakMinutes })} />}
        />
      </Card>

      <Card padded={false} style={styles.group}>
        <ListRow
          label={t('Week starts on Monday')}
          right={<Toggle value={s.weekStartsOn === 1} onValueChange={(v) => updateSettings({ weekStartsOn: v ? 1 : 0 })} />}
        />
        <ListRow label={t('24-hour time')} right={<Toggle value={s.use24h} onValueChange={(use24h) => updateSettings({ use24h })} />} />
        <ListRow label={t('Celebrate a finished day')} right={<Toggle value={s.celebrateDay !== false} onValueChange={(celebrateDay) => updateSettings({ celebrateDay })} />} />
        <ListRow
          label={t('Language')}
          last
          right={<Text tone="muted">{s.language === 'system' ? `${t('Automatic')} · ${deviceVariant().name}` : variantName(s.language)}</Text>}
          onPress={() => router.push('/language')}
        />
      </Card>

      {/* Plan and upgrade: hidden until Premium can be bought. */}
      {PREMIUM_AVAILABLE && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.label}>{isPremium ? t('Premium') : t('Free plan')}</Text>
            <Text variant="small" tone="muted">
              {t('Unlimited tasks, habits and countdowns for now')}
            </Text>
          </View>
          {!isPremium && (
            <Button
              small
              kind="secondary"
              label={t('Upgrade')}
              style={{ height: 44 }}
              onPress={() =>
                showDialog({
                  title: t('Premium is coming'),
                  message: t('Sync across devices, more themes and deeper stats. Everything you use today stays free.'),
                  actions: [{ label: t('Sounds good'), onPress: () => {} }],
                })
              }
            />
          )}
        </Card>
      )}

      <Card padded={false} style={styles.group}>
        <ListRow
          icon="compass-outline"
          label={t('Take the app tour')}
          detail={t('A quick look at where everything is')}
          last
          onPress={() => {
            router.navigate('/');
            startTour();
          }}
        />
      </Card>

      {/* Privacy & data: at the very bottom, like most apps. */}
      <Text variant="section" accessibilityRole="header" style={styles.groupLabel}>
        {t('Privacy & data')}
      </Text>
      <Card padded={false} style={styles.group}>
        <ListRow
          icon="lock-closed-outline"
          label={t('Privacy')}
          // Reads the same with iCloud backup switched off, because the backups already in iCloud stay there.
          detail={
            Platform.OS === 'web'
              ? t('Your data stays in this browser, on this device.')
              : cloudSupported
                ? t('Your data stays only on this device or in your own iCloud.')
                : t('Your data stays on this device.')
          }
          onPress={() => router.push('/privacy-policy')}
        />
        {/* Once the message has been answered this is only the slider's heading, so it can't ask the same again. */}
        <ListRow icon="trash-outline" label={t('Erase everything')} danger={!eraseArmed} last onPress={eraseArmed ? undefined : askToErase} />
        {eraseArmed && (
          <View ref={eraseBox} style={styles.erase}>
            <Text variant="small" tone="muted">
              {/* Erasing leaves the iCloud copy alone (see resetAll), so it mustn't promise that every copy goes. */}
              {cloudSupported
                ? t('Everything on this iPhone will be erased for good. Any iCloud backup stays: to remove it too, delete the Do It folder in iCloud Drive (Files app).')
                : t('Your data and its automatic copies will be gone for good.')}
            </Text>
            <SlideToConfirm label={t('Slide to erase everything')} onConfirm={erase} />
            <Press onPress={() => setEraseArmed(false)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center' }}>
              <Text variant="bodyStrong" tone="muted">
                {t('Cancel')}
              </Text>
            </Press>
          </View>
        )}
      </Card>

      <View style={{ alignItems: 'center' }}>
        <Text variant="small" tone="faint" style={{ textAlign: 'center' }}>
          Do It · {t('Version {version}', { version: APP_VERSION })}
        </Text>
        <Press onPress={() => router.push('/licences')} accessibilityRole="link" style={styles.licences}>
          <Text variant="small" tone="muted" style={{ textDecorationLine: 'underline' }}>
            {t('Open-source licences')}
          </Text>
        </Press>
      </View>
    </>
  );
}

function RainbowSwatch() {
  const stops = ['#FF4D4D', '#FFB020', '#E8E84A', '#3CCB6E', '#3DA5FF', '#8A5CFF', '#FF4DB8'];
  return (
    <View style={styles.swatchInner}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="sw-rainbow" x1="0" y1="0" x2="1" y2="1">
            {stops.map((col, i) => (
              <Stop key={col} offset={i / (stops.length - 1)} stopColor={col} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx="12" fill="url(#sw-rainbow)" />
      </Svg>
    </View>
  );
}

function BgChoice({ label, color, card, shade, on, onPress }: { label: string; color: string; card: string; shade?: [string, string, string]; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const darkBg = color.startsWith('#0') || color.startsWith('#1');
  return (
    <Press onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.bg, { backgroundColor: color, borderColor: on ? c.accent : c.border, overflow: 'hidden' }]}>
      {shade && (
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={`bg-${label}`} x1="0" y1="0" x2="0.4" y2="1">
              <Stop offset="0" stopColor={shade[0]} />
              <Stop offset="0.5" stopColor={shade[1]} />
              <Stop offset="1" stopColor={color} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#bg-${label})`} />
        </Svg>
      )}
      <View style={{ width: '70%', height: 10, borderRadius: 5, backgroundColor: card }} />
      <Text variant="small" color={darkBg ? '#F4F3EE' : '#1E1C19'} style={{ fontWeight: on ? '700' : '500', fontSize: 12 }}>
        {t(label)}
      </Text>
    </Press>
  );
}

function GradientSwatch({ from, to, id }: { from: string; to: string; id: string }) {
  return (
    <View style={styles.swatchInner}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`sw-${id}`} x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx="12" fill={`url(#sw-${id})`} />
      </Svg>
    </View>
  );
}

function Stepper({ value, min, max, step, onChange }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <IconButton icon="remove" label={t('Less')} size={16} diameter={34} onPress={() => onChange(Math.max(min, value - step))} />
      <Text style={{ minWidth: 52, textAlign: 'center' }}>{t('{m} min', { m: value })}</Text>
      <IconButton icon="add" label={t('More')} size={16} diameter={34} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

const styles = StyleSheet.create({
  erase: { padding: space.md, gap: space.md },
  groupLabel: { marginBottom: -space.xs, marginTop: space.xs },
  group: { paddingHorizontal: space.xl - 4 },
  avatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 17 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  swatches: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  swatchItem: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  swatchName: { fontSize: 12, lineHeight: 15, textAlign: 'center' },
  swatch: { width: 44, height: 44, borderRadius: 14, borderWidth: 2, padding: 3 },
  bg: { flex: 1, height: 64, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 6 },
  swatchInner: { flex: 1, borderRadius: 12, overflow: 'hidden' },
  licences: { minHeight: 44, paddingHorizontal: space.lg, justifyContent: 'center' },
  fontsRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, paddingTop: space.lg, marginTop: space.xs, minHeight: 56 },
});
