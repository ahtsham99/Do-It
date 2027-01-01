import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DialogHost, EdgeSwipeBack, ToastHost, showDialog } from '@/components/ui';
import { QuickMenuHost } from '@/features/tabbar/QuickMenu';
import { DayDoneHost } from '@/features/today/DayDoneHost';
import { CloudBackupWatcher } from '@/features/data/CloudBackupWatcher';
import { EraseCover } from '@/features/data/EraseCover';
import { useErasing } from '@/features/data/erase';
import { SaveWatcher } from '@/features/data/SaveWatcher';
import { AllSetHost } from '@/features/intro/AllSetHost';
import { OpeningIntro } from '@/features/intro/OpeningIntro';
import { FocusLinks } from '@/features/focus/FocusLinks';
import { FocusMode, useFocusModeOpen } from '@/features/focus/FocusMode';
import { TimerWatcher } from '@/features/focus/TimerWatcher';
import { SummitWatcher } from '@/features/profile/SummitWatcher';
import { NotificationSync } from '@/features/nudges/NotificationSync';
import { IconShortcutsSync } from '@/features/shortcuts/IconShortcutsSync';
import { WidgetSync } from '@/features/widget/WidgetSync';
import { applyLanguage, isLanguageLoaded, isRTL, loadLanguage, resolveVariant, t } from '@/lib/i18n';
import { start as fitViewport } from '@/lib/viewport';
import { flush, getState, hydrate, useStore } from '@/store/store';
import { AppThemeProvider, useTheme } from '@/theme';
import { SpotlightHost } from '@/features/spotlight/SpotlightHost';
import { TourHost } from '@/features/tour/TourHost';
import { DueBanner } from '@/features/today/DueBanner';

SplashScreen.preventAutoHideAsync().catch(() => {});

// A page opened straight from a link or notification still has the tabs under
// it, so swiping back (and Back) lands on the app instead of nowhere.
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function RootLayout() {
  const hydrated = useStore((s) => s.hydrated);

  useEffect(() => {
    hydrate();
    fitViewport();
  }, []);

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <Gate hydrated={hydrated} />
        {/* Not inside the Gate: an erase can change the language, and that draws the whole app afresh. */}
        <EraseCover />
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

/** Waits for saved data and the chosen fonts, then shows the app. */
function Gate({ hydrated }: { hydrated: boolean }) {
  const { fontsReady } = useTheme();
  // Language: applied before anything renders; the app redraws when it changes.
  const setting = useStore((s) => s.settings.language);
  const lang = useMemo(() => {
    const v = resolveVariant(setting);
    return { code: v.id, base: v.lang, restart: applyLanguage(v, hydrated) };
  }, [setting, hydrated]);
  // Its text is loaded on demand; redraw once it's in.
  const [, setLoaded] = useState('');
  useEffect(() => {
    let live = true;
    if (!isLanguageLoaded(lang.base)) loadLanguage(lang.base).then(() => live && setLoaded(lang.base));
    return () => {
      live = false;
    };
  }, [lang.base]);
  // Which language the app is drawn in. Only the first start waits on a blank
  // screen: once the app is up it keeps showing until the new language's text
  // is in, then redraws once. Taking the whole navigator down while a language
  // loaded and building it again crashed the iOS app (build 11).
  const loaded = isLanguageLoaded(lang.base);
  const [shown, setShown] = useState<string | null>(null);
  const next = hydrated && fontsReady && loaded ? lang.code : null;
  if (next && next !== shown) setShown(next);
  const ready = shown !== null;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  // Changing language redraws the app; come back to Settings, where it was changed. (Not after an erase, which also
  // brings the phone's own language back: that goes to the welcome screen.)
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (shown && prev.current && prev.current !== shown && getState().settings.onboarded) setTimeout(() => router.navigate('/settings'), 0);
    if (shown) prev.current = shown;
  }, [shown]);
  useEffect(() => {
    // The phone only flips to right-to-left (or back) when the app starts, so
    // save everything and restart it straight away instead of asking.
    if (!lang.restart) return;
    const ask = () => showDialog({ title: t('Restart Do It'), message: t('Close and reopen the app to finish switching the layout direction.'), actions: [{ label: t('OK'), onPress: () => {} }] });
    restartForDirection().catch(ask);
  }, [lang]);
  if (!shown) return <Blank />;
  if (Platform.OS !== 'web') return <Navigator key={shown} />;
  // The web page itself is already turned (applyLanguage), but react-native-web places "start" and "end" on its own
  // and only follows the `dir` of a View. Without it, a switch in Arabic had its knob outside the track.
  // Worked out from `shown`: the compiler would keep the first answer of layoutRTL() when the language changes.
  const rtl = isRTL(resolveVariant(shown).lang);
  return (
    <View {...({ dir: rtl ? 'rtl' : 'ltr' } as object)} style={{ flex: 1 }}>
      <Navigator key={shown} />
    </View>
  );
}

const RESTART_KEY = 'doit:directionRestartAt';

/**
 * Save, then restart the app so the phone lays it out in the new direction.
 * Never twice in a row: if the last restart didn't take, ask instead.
 */
async function restartForDirection() {
  const last = Number(await AsyncStorage.getItem(RESTART_KEY));
  if (last && Date.now() - last < 30_000) throw new Error('Direction did not change after a restart');
  await flush();
  await AsyncStorage.setItem(RESTART_KEY, String(Date.now()));
  await reloadAppAsync('Layout direction changed');
}

function Blank() {
  const { c } = useTheme();
  return <View style={{ flex: 1, backgroundColor: c.bg }} />;
}

/** Editors slide up as sheets over the page behind (SheetScreen animates them). */
const SHEET = { presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const;

/**
 * Pages slide in from the side as real iOS pages, so iOS's own swipe back
 * works on them: the page follows your finger with the one before it sliding
 * along underneath, and on iOS 26 you can start the swipe anywhere on the
 * page, not just the edge. (They used to be modals that swiped down, and a
 * swipe from the edge only nudged them.)
 */
const PAGE = { animation: 'default', gestureEnabled: true } as const;

/**
 * The photo viewer fades in full screen, and the icon page mostly opens over a
 * plan's, habit's, goal's or countdown's sheet (so iOS shows it as a sheet
 * too): these get the in-app edge swipe instead, which follows your finger the
 * same way.
 */
const SWIPE_BACK = new Set(['profile-photo', 'icons']);
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** White clock, for screens that are dark whatever the theme. */
const LIGHT_CLOCK = Platform.OS === 'ios' ? ({ statusBarStyle: 'light' } as const) : {};

function Navigator() {
  const { dark, c } = useTheme();
  const navTheme = dark ? DarkTheme : DefaultTheme;
  // On iOS each page says what colour the clock at the top is (iOS 27 ignores <StatusBar style>). Without it the
  // clock follows the phone's day/night setting, not the app's. Full-screen focus is always dark, over any page, and so
  // is the page that covers an erase.
  const focusOpen = useFocusModeOpen();
  const erasing = useErasing();
  const clock = Platform.OS === 'ios' ? ({ statusBarStyle: dark || focusOpen || erasing ? 'light' : 'dark' } as const) : {};
  // Under that cover the pages change at once: nobody sees them slide, and the welcome screen is there sooner.
  const still = erasing ? ({ animation: 'none' } as const) : {};
  return (
    <ThemeProvider
      value={{
        ...navTheme,
        colors: { ...navTheme.colors, background: c.bg, card: c.surface, text: c.text, border: c.border, primary: c.accent },
      }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, ...clock }}
        screenLayout={({ route, children }) => (SWIPE_BACK.has(route.name) ? <EdgeSwipeBack onBack={goBack}>{children}</EdgeSwipeBack> : children)}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task" options={SHEET} />
        <Stack.Screen name="reminder" options={SHEET} />
        <Stack.Screen name="countdown" options={SHEET} />
        <Stack.Screen name="habit" options={SHEET} />
        <Stack.Screen name="goal" options={SHEET} />
        <Stack.Screen name="note" options={PAGE} />
        <Stack.Screen name="settings" options={{ ...PAGE, ...still }} />
        <Stack.Screen name="countdowns" options={PAGE} />
        <Stack.Screen name="notes" options={PAGE} />
        <Stack.Screen name="progress" options={PAGE} />
        <Stack.Screen name="suggestions" options={PAGE} />
        <Stack.Screen name="streaks" options={PAGE} />
        <Stack.Screen name="history" options={PAGE} />
        <Stack.Screen name="profile" options={PAGE} />
        <Stack.Screen name="milestones" options={PAGE} />
        <Stack.Screen name="summit" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false, contentStyle: { backgroundColor: '#0E183A' }, ...LIGHT_CLOCK }} />
        <Stack.Screen name="profile-photo" options={{ presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#000' }, ...LIGHT_CLOCK }} />
        <Stack.Screen name="privacy-policy" options={PAGE} />
        <Stack.Screen name="licences" options={PAGE} />
        <Stack.Screen name="language" options={PAGE} />
        <Stack.Screen name="share-day" options={PAGE} />
        <Stack.Screen name="fonts" options={PAGE} />
        <Stack.Screen name="widgets" options={PAGE} />
        <Stack.Screen name="color" options={PAGE} />
        <Stack.Screen name="icons" options={PAGE} />
        {/* Welcome slides and setup steps: always a dark colour behind the clock.
            Fades in place: on the first open it's under the logo, and a page sliding in from the side showed through. */}
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade', ...LIGHT_CLOCK, ...still }} />
      </Stack>
      <DueBanner />
      <SaveWatcher />
      <CloudBackupWatcher />
      <NotificationSync />
      <WidgetSync />
      <IconShortcutsSync />
      {/* Before TimerWatcher, which would ask what's next after a session that ran out: a link that starts one has answered that. */}
      <FocusLinks />
      <TimerWatcher />
      <SummitWatcher />
      <FocusMode />
      <ToastHost />
      <DialogHost />
      <QuickMenuHost />
      <DayDoneHost />
      <AllSetHost />
      <SpotlightHost />
      <TourHost />
      <OpeningIntro />
    </ThemeProvider>
  );
}
