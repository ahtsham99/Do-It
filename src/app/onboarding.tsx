import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTopInset } from '@/hooks/useTopInset';
import { Card, EdgeSwipeBack, Field, Icon, Press, Segmented, Text, showToast } from '@/components/ui';
import { applySuggestions } from '@/features/onboarding/applySuggestions';
import { OB_FONTS, useOnboardingFonts } from '@/features/onboarding/fonts';
import { showAllSet } from '@/features/intro/allSet';
import { IntentBox } from '@/features/onboarding/IntentBox';
import { SuggestionPicker } from '@/features/onboarding/SuggestionPicker';
import { useIntentPicks } from '@/features/onboarding/useIntentPicks';
import { Glow, Welcome } from '@/features/onboarding/Welcome';
import { offerCloudRestore, restoreFromBackup } from '@/features/data/restoreFlow';
import { ONBOARDING_PERSONAS, PERSONAS, suggestionKey, suggestionsFor } from '@/features/onboarding/suggestions';
import { pick } from '@/features/nudges/messages';
import { requestNotificationPermission, supportsLocalNotifications } from '@/lib/notifications';
import { updateSettings } from '@/store/actions/settings';
import { useSettings } from '@/store/hooks';
import { getState } from '@/store/store';
import type { Persona, Tone } from '@/store/types';
import { space, useTheme } from '@/theme';
import { t, tk } from '@/lib/i18n';
import { DateTimeField } from '@/components/pickers';
import { queueTour } from '@/features/tour/tour';
import { AVATAR_EMOJIS, AvatarView, isPhoto } from '@/features/profile/Avatar';
import { pickProfilePhoto } from '@/features/profile/pickPhoto';

const STEPS = ['welcome', 'name', 'persona', 'suggest', 'stops', 'finish'] as const;
type Step = (typeof STEPS)[number];

/** Header colour wash for the setup steps (the first welcome slide's green). */
const HEADER_GLOW = ['#3FD68A', '#14965A', '#0B3D2A'] as const;
/** "What usually stops you?" Each answer picks how firm the reminders are (still changeable below it). */
const BLOCKERS = [
  { key: 'forget', emoji: '🧠', label: tk('I forget'), blurb: tk('Things slip my mind until it’s too late.'), tone: 'gentle' },
  { key: 'delay', emoji: '⏳', label: tk('I put things off'), blurb: tk('I know what to do. I just don’t start.'), tone: 'balanced' },
  { key: 'distracted', emoji: '📱', label: tk('I get distracted'), blurb: tk('I start, then my phone wins.'), tone: 'balanced' },
  { key: 'all', emoji: '🔥', label: tk('All of the above'), blurb: tk('Stay on me until it’s done.'), tone: 'savage' },
] as const satisfies readonly { key: string; emoji: string; label: string; blurb: string; tone: Tone }[];

const PERSONA_EMOJI: Record<string, string> = { student: '🎓', professional: '💼', parent: '🏡', athlete: '🏋️', other: '✨' };

function isStandaloneWeb() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return true;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export default function Onboarding() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const settings = useSettings();
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState(settings.name);
  const [avatar, setAvatar] = useState(settings.avatar);
  const [picking, setPicking] = useState(false);
  const [persona, setPersona] = useState<Persona | null>(settings.persona);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tone, setTone] = useState<Tone>(settings.tone);
  const [blocker, setBlocker] = useState<string | null>(null);
  const [morning, setMorning] = useState(settings.dailyPromptTime);
  const [evening, setEvening] = useState(settings.eveningCheckTime);
  const [night, setNight] = useState(settings.planTomorrowTime);
  const intent = useIntentPicks(selected, setSelected);
  const fontsReady = useOnboardingFonts();
  const [restoring, setRestoring] = useState(false);

  const idx = STEPS.indexOf(step);
  const next = () => setStep(STEPS[Math.min(idx + 1, STEPS.length - 1)]);
  const back = () => setStep(STEPS[Math.max(idx - 1, 0)]);

  const choosePersona = (p: Persona) => {
    setPersona(p);
    // Pre-tick the first two habits and the first task as a gentle start.
    const list = suggestionsFor(p);
    const pre = [...list.filter((s) => s.kind === 'habit').slice(0, 2), ...list.filter((s) => s.kind === 'task').slice(0, 1)];
    setSelected(new Set(pre.map(suggestionKey)));
  };

  const toggle = (k: string) => {
    const n = new Set(selected);
    if (!n.delete(k)) n.add(k);
    setSelected(n);
  };

  const finish = async () => {
    applySuggestions(intent.chosen(persona ? suggestionsFor(persona) : []));
    let notificationsEnabled = settings.notificationsEnabled;
    if (supportsLocalNotifications) notificationsEnabled = await requestNotificationPermission().catch(() => false);
    updateSettings({
      onboarded: true,
      name: name.trim(),
      avatar,
      persona,
      tone,
      notificationsEnabled,
      dailyPromptTime: morning,
      eveningCheckTime: evening,
      planTomorrowTime: night,
    });
    showAllSet();
    // Then a short tour of the app, once the burst is gone.
    queueTour();
    router.replace('/');
  };

  const choosePhoto = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const uri = await pickProfilePhoto();
      if (uri) setAvatar(uri);
    } catch {
      showToast(t('Couldn’t open that photo'), 'alert-circle-outline');
    } finally {
      setPicking(false);
    }
  };

  /** Coming back to Do It: bring a backup in (iCloud or a file) and skip setup. */
  const restored = async () => {
    // A new phone (or a reinstall) hasn't been asked yet, and reminders are silent until it is.
    if (supportsLocalNotifications && getState().settings.notificationsEnabled) {
      const ok = await requestNotificationPermission().catch(() => false);
      if (!ok) updateSettings({ notificationsEnabled: false });
    }
    updateSettings({ onboarded: true });
    router.replace('/');
  };
  const restore = () => restoreFromBackup({ confirm: false, setBusy: setRestoring, onRestored: restored });

  // New phone or reinstalled: if iCloud has a backup, offer it straight away.
  const offered = useRef(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  useEffect(() => {
    if (step !== 'welcome' || !fontsReady || offered.current) return;
    offered.current = true;
    offerCloudRestore({ wanted: () => here.current && !getState().settings.onboarded, setBusy: setRestoring, onRestored: restored }).catch(() => {});
  }, [step, fontsReady]);

  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: HEADER_GLOW[2] }} />;
  if (step === 'welcome') return <Welcome onStart={next} onRestore={restore} restoring={restoring} />;

  let body: React.ReactNode;
  let title = '';
  let sub = '';
  let cta = t('Continue');
  let canNext = true;
  let onCta = next;

  switch (step) {
    case 'name':
      title = t('What should we call you?');
      sub = t('Add your name and a picture. Both are optional.');
      body = (
        <View style={{ gap: space.lg }}>
          <View style={{ alignItems: 'center' }}>
            <Press onPress={choosePhoto} accessibilityRole="button" accessibilityLabel={t('Choose a photo')} style={styles.avatarWrap}>
              <AvatarView avatar={avatar} name={name} size={112} bg={c.surfaceAlt} />
              <View style={[styles.camera, { backgroundColor: HEADER_GLOW[1], borderColor: c.bg }]}>
                {picking ? <ActivityIndicator size="small" color="#fff" /> : <Icon name="camera" size={18} color="#fff" />}
              </View>
            </Press>
            {isPhoto(avatar) && (
              <Press onPress={() => setAvatar('')} hitSlop={8} accessibilityRole="button" style={{ marginTop: space.sm }}>
                <Text variant="small" tone="muted" style={{ fontWeight: '600' }}>
                  {t('Remove photo')}
                </Text>
              </Press>
            )}
          </View>
          <Field placeholder={t('First name (optional)')} value={name} onChangeText={setName} returnKeyType="next" onSubmitEditing={next} />
          <View style={{ gap: space.sm }}>
            <Text variant="label" tone="muted" style={styles.group}>
              {t('Or pick an emoji')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6, paddingTop: space.sm }}>
              {AVATAR_EMOJIS.map((e) => {
                const on = avatar === e;
                return (
                  <Press
                    key={e}
                    onPress={() => setAvatar(on ? '' : e)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={e}
                    style={[styles.emoji, { backgroundColor: on ? HEADER_GLOW[1] : c.surface, borderColor: on ? HEADER_GLOW[1] : c.border }]}>
                    <Text style={{ fontSize: 24, lineHeight: 30 }}>{e}</Text>
                  </Press>
                );
              })}
            </ScrollView>
          </View>
        </View>
      );
      break;
    case 'persona':
      canNext = !!persona;
      title = t('Who are you?');
      sub = t('We’ll suggest habits and reminders that fit. Everything else stays the same.');
      body = (
        <View style={styles.grid}>
          {ONBOARDING_PERSONAS.map((p) => {
            const sel = persona === p.value;
            const wide = p.value === 'other';
            return (
              <Press
                key={p.value}
                onPress={() => choosePersona(p.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: sel }}
                style={[
                  styles.persona,
                  wide ? styles.personaWide : styles.personaTile,
                  { backgroundColor: sel ? HEADER_GLOW[1] : c.surface, borderColor: sel ? HEADER_GLOW[1] : c.border },
                ]}>
                <Text style={{ fontSize: 28, lineHeight: 34 }}>{PERSONA_EMOJI[p.value] ?? '✨'}</Text>
                <View style={wide ? { flex: 1 } : null}>
                  <Text style={[{ fontSize: 19, lineHeight: 23 }, OB_FONTS.display]} color={sel ? '#fff' : c.text}>
                    {t(p.label)}
                  </Text>
                  <Text numberOfLines={wide ? 1 : 2} style={[{ fontSize: 13, lineHeight: 17 }, OB_FONTS.text]} color={sel ? 'rgba(255,255,255,0.85)' : c.textMuted}>
                    {t(p.blurb)}
                  </Text>
                </View>
                {sel && (
                  <View style={[styles.check, !wide && { position: 'absolute', top: 12, end: 12 }]}>
                    <Icon name="checkmark" size={16} color={HEADER_GLOW[1]} />
                  </View>
                )}
              </Press>
            );
          })}
        </View>
      );
      break;
    case 'suggest':
      cta = selected.size ? t('Add {n} & continue', { n: selected.size }) : t('Skip for now');
      title = t('What do you want to work on?');
      sub = t('A few words is enough. We’ll suggest a goal, habits and reminders to match. Or skip it.');
      body = (
        <View style={{ gap: space.lg }}>
          <IntentBox value={intent.text} onChange={intent.setText} />
          {intent.matches.length > 0 && (
            <>
              <Text variant="label" tone="muted" style={styles.group}>
                {t('Based on what you wrote')}
              </Text>
              <SuggestionPicker items={intent.matches} selected={selected} onToggle={toggle} />
            </>
          )}
          {persona && (
            <>
              <Text variant="label" tone="muted" style={styles.group}>
                {t('Starter kit · {role}', { role: t(PERSONAS.find((p) => p.value === persona)?.label ?? '') })}
              </Text>
              <SuggestionPicker items={suggestionsFor(persona)} selected={selected} onToggle={toggle} />
            </>
          )}
        </View>
      );
      break;
    case 'stops':
      canNext = !!blocker;
      title = t('What usually stops you?');
      sub = t('Be honest. It sets how hard we push you.');
      body = (
        <View style={{ gap: space.md }}>
          {BLOCKERS.map((b) => {
            const sel = blocker === b.key;
            return (
              <Press
                key={b.key}
                onPress={() => (setBlocker(b.key), setTone(b.tone))}
                accessibilityRole="radio"
                accessibilityState={{ selected: sel }}
                style={[styles.persona, styles.personaWide, { paddingVertical: space.md, backgroundColor: sel ? HEADER_GLOW[1] : c.surface, borderColor: sel ? HEADER_GLOW[1] : c.border }]}>
                <Text style={{ fontSize: 26, lineHeight: 32 }}>{b.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[{ fontSize: 18, lineHeight: 22 }, OB_FONTS.display]} color={sel ? '#fff' : c.text}>
                    {t(b.label)}
                  </Text>
                  <Text style={[{ fontSize: 13, lineHeight: 17 }, OB_FONTS.text]} color={sel ? 'rgba(255,255,255,0.85)' : c.textMuted}>
                    {t(b.blurb)}
                  </Text>
                </View>
                {sel && (
                  <View style={styles.check}>
                    <Icon name="checkmark" size={16} color={HEADER_GLOW[1]} />
                  </View>
                )}
              </Press>
            );
          })}
          {blocker && (
            <Card style={{ gap: space.sm, marginTop: space.sm }}>
              <Text variant="label" tone="muted">
                {t('Your reminders will sound like this')}
              </Text>
              <Text variant="heading">“{pick('overdue', tone, 'onboarding')}”</Text>
              <View style={{ marginTop: space.xs }}>
                <Segmented
                  tone="accent"
                  options={[
                    { value: 'gentle', label: t('Gentle') },
                    { value: 'balanced', label: t('Firm') },
                    { value: 'savage', label: t('Relentless') },
                  ]}
                  value={tone}
                  onChange={setTone}
                />
              </View>
            </Card>
          )}
        </View>
      );
      break;
    case 'finish':
      cta = supportsLocalNotifications ? t('Allow notifications & start') : t('Start planning');
      onCta = finish;
      title = name.trim() ? t('You’re in, {name}.', { name: name.trim() }) : t('You’re in.');
      sub = t('Pick when we nudge you. Showing up every day, even a little, is how discipline is built.');
      body = (
        <View style={{ gap: space.lg }}>
          <Card padded={false}>
            <TimeRow emoji="☀️" label={t('Plan your day')} detail={t('Morning briefing with today’s plans')} value={morning} onChange={setMorning} use24h={settings.use24h} />
            <TimeRow emoji="🌆" label={t('Evening check-in')} detail={t('What’s still left to do')} value={evening} onChange={setEvening} use24h={settings.use24h} />
            <TimeRow emoji="🌙" label={t('Plan tomorrow')} detail={t('Set up tomorrow before bed')} value={night} onChange={setNight} use24h={settings.use24h} last />
          </Card>
          {supportsLocalNotifications ? (
            <Tip icon="notifications" text={t('Turn on notifications and we’ll remind you at the right moments.')} />
          ) : !isStandaloneWeb() ? (
            <Tip
              icon="share-outline"
              text={t('Install it: tap the Share button in Safari, then “Add to Home Screen”. It opens full-screen like a real app.')}
            />
          ) : (
            <Tip icon="notifications" text={t('Reminders appear on the Today screen whenever you open the app.')} />
          )}
        </View>
      );
      break;
  }

  return (
    // Swipe in from the edge for the previous step, like the back arrow.
    <EdgeSwipeBack onBack={back} enabled={idx > 0} after="return">
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: top + space.md }]}>
          <Glow id="header" colors={HEADER_GLOW} />
          <View style={styles.headerInner}>
            <View style={styles.top}>
              <Press onPress={back} hitSlop={12} accessibilityLabel={t('Back')}>
                <Icon name="chevron-back" size={24} color="#fff" />
              </Press>
              <View style={styles.dots}>
                {STEPS.slice(1).map((s, i) => (
                  <View key={s} style={[styles.dot, { opacity: i + 1 <= idx ? 1 : 0.4, width: i + 1 === idx ? 22 : 6 }]} />
                ))}
              </View>
              <View style={{ width: 24 }} />
            </View>
            <Text style={[styles.title, OB_FONTS.display]} color="#fff">
              {title}
            </Text>
            <Text style={[styles.sub, OB_FONTS.text]} color="rgba(255,255,255,0.86)">
              {sub}
            </Text>
          </View>
        </View>
        <View style={{ flex: 1, paddingBottom: insets.bottom + space.md, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: space.md, paddingTop: space.lg, gap: space.lg }}>
            {body}
          </ScrollView>
          <View style={{ paddingHorizontal: space.md }}>
            <Press
              onPress={onCta}
              disabled={!canNext}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canNext }}
              style={[styles.cta, { backgroundColor: c.text, opacity: canNext ? 1 : 0.35 }]}>
              <Text style={[{ fontSize: 17 }, OB_FONTS.textBold]} color={c.bg}>
                {cta}
              </Text>
            </Press>
          </View>
        </View>
      </KeyboardAvoidingView>
    </EdgeSwipeBack>
  );
}

function TimeRow({ emoji, label, detail, value, onChange, use24h, last }: { emoji: string; label: string; detail: string; value: string; onChange: (v: string) => void; use24h: boolean; last?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.timeRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      <Text style={{ fontSize: 22 }}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="small" tone="muted">
          {detail}
        </Text>
      </View>
      <DateTimeField mode="time" value={value} onChange={onChange} use24h={use24h} />
    </View>
  );
}

function Tip({ icon, text }: { icon: React.ComponentProps<typeof Icon>['name']; text: string }) {
  const { c } = useTheme();
  return (
    <Card style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
      <View style={[styles.personaIcon, { backgroundColor: c.accentSoft }]}>
        <Icon name={icon} size={20} color={c.accentInk} />
      </View>
      <Text style={{ flex: 1 }}>{text}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: -space.sm, marginTop: space.sm },
  header: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', paddingBottom: space.xl },
  headerInner: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 32, marginBottom: space.xl },
  title: { fontSize: 38, lineHeight: 41, letterSpacing: -1.2 },
  sub: { fontSize: 15, lineHeight: 21, marginTop: 6 },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  persona: { borderRadius: 22, borderWidth: 1, padding: space.lg },
  personaTile: { width: '48.5%', flexGrow: 1, flexBasis: '45%', minHeight: 124, justifyContent: 'space-between', gap: space.sm },
  personaWide: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.md },
  check: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  personaIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarWrap: { width: 112, height: 112 },
  camera: { position: 'absolute', end: -2, bottom: -2, width: 38, height: 38, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  emoji: { width: 50, height: 50, borderRadius: 25, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: 12 },
  cta: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
});
