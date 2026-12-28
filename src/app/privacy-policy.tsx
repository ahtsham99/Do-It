import type { ComponentProps } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';

import { Icon, Press, SheetHeader, Text, showDialog, type IconName } from '@/components/ui';
import { useSheetTopInset } from '@/hooks/useTopInset';
import { SUPPORT_EMAIL } from '@/lib/appInfo';
import { cloudSupported } from '@/lib/cloudBackup';
import { fromKey } from '@/lib/dates';
<<<<<<< HEAD
import { currentLanguage, locale, t } from '@/lib/i18n';
=======
import { locale, t } from '@/lib/i18n';
import { updateSettings } from '@/store/actions/settings';
import type { Settings } from '@/store/types';
>>>>>>> be4f1af (TEST BUILD ONLY: the Privacy page's top right corner goes through every language by itself)
import { SERIF, radius, space, useTheme } from '@/theme';

// TEST BUILD ONLY: tapping the top right corner goes through every look and language by itself, from top to bottom.
const BLUE: Partial<Settings> = { nightBackground: 'black', nightColor: 'custom', customColor: '#259eda' };
const LOOKS: [number, Partial<Settings>][] = [
  [2500, { ...BLUE, theme: 'light', dayBackground: 'latte' }],
  [2500, { ...BLUE, theme: 'dark' }],
  ...['de-DE', 'fr-FR', 'es-ES', 'it-IT', 'id-ID', 'ms-MY', 'tr-TR', 'ru-RU', 'hi-IN', 'ja-JP', 'ko-KR', 'zh-CN', 'zh-TW'].map(
    (language) => [1200, { theme: 'light', dayBackground: 'paper', nightColor: 'forest', language }] as [number, Partial<Settings>],
  ),
];
let page: ScrollViewInstance | null = null;
let touring = false;
function tour() {
  if (touring) return;
  touring = true;
  const steps = LOOKS.flatMap(([ms, look]): [number, () => void][] => [
    [ms + 300, () => { page?.scrollTo({ y: 0, animated: false }); updateSettings(look); }],
    [ms, () => page?.scrollTo({ y: 640, animated: false })],
    [ms, () => page?.scrollTo({ y: 1280, animated: false })],
    [ms, () => page?.scrollToEnd({ animated: false })],
  ]);
  const next = () => {
    const step = steps.shift();
    if (!step) return void (touring = false);
    step[1]();
    setTimeout(next, step[0]);
  };
  next();
}

/** The day these words last changed. */
const UPDATED = '2026-12-28';

/** Without a mail app, show the address instead. */
const emailUs = () =>
  Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => showDialog({ title: t('Questions? Email us'), message: SUPPORT_EMAIL, actions: [{ label: t('OK'), onPress: () => {} }] }));

/** Chinese and Japanese have no spaces: there, the last three characters stay together. */
const LAST_THREE = /([\u3040-\u30FF\u3400-\u9FFF])([\u3040-\u30FF\u3400-\u9FFF])([\u3040-\u30FF\u3400-\u9FFF][。？?]?)$/;

/**
 * Text to read. "Do It" and "e-mail" stay on one line, and so do the last two words, or a paragraph could end
 * on a line with one word. Not when the phone's text is very large: two words can then be wider than the screen.
 */
function Words({ children, style, ...rest }: Omit<ComponentProps<typeof Text>, 'children'> & { children: string }) {
  const { fontScale } = useWindowDimensions();
  const words = children.replace(/Do It/g, 'Do\u00A0It').replace(/\b(e)-/gi, '$1\u2011');
  return (
    <Text lineBreakStrategyIOS="standard" {...rest} style={[style, currentLanguage() === 'ur' && styles.urdu]}>
      {fontScale < 1.5 ? words.replace(/ (?=\S+$)/, '\u00A0').replace(LAST_THREE, '$1\u2060$2\u2060$3') : words}
    </Text>
  );
}

/** The privacy policy, in the app. public/privacy.html says the same at /privacy: change them together. */
export default function PrivacyPolicyScreen() {
  const { c } = useTheme();
  const top = useSheetTopInset();
  const { fontScale } = useWindowDimensions();
  const web = Platform.OS === 'web';

  const points: { icon: IconName; text: string }[] = [
    { icon: 'person-remove-outline', text: t('No account or sign-up') },
    { icon: 'eye-off-outline', text: t('No ads and no tracking') },
    { icon: 'trash-outline', text: t('Erase it all whenever you like') },
  ];
  const answers: { q: string; a: string[] }[] = [
    {
      q: t('Where is my data kept?'),
      a: [t('On this device: your plans, habits, reminders, notes, countdowns, goals, focus sessions, settings, name and profile picture. On iPhone, a backup copy is also kept in your own iCloud Drive, which only your Apple ID can reach. None of it is ever sent to us or anyone else.')],
    },
    {
      q: t('What do you collect?'),
      a: [t('Nothing you add to Do It. There is no sign-up, account or login, and no analytics, advertising or tracking tools. We don’t sell or share your data, because we never have it.')],
    },
    {
      q: t('When does Do It go online?'),
      a: [
        web
          ? t('Only to load its own files. Like any website, our web host may keep technical logs of those requests, such as your internet address. We don’t use them to identify you.')
          : t('Only to look for updates and, on iPhone, for your iCloud backup. When it opens, it asks Expo, the service that delivers our updates, for a newer version. That sends a random number for this install, the app’s version, your internet address and, if the app failed to open last time, the error. We only use this to deliver updates and count installs.'),
      ],
    },
    {
      q: t('How do reminders work?'),
      a: [t('Your phone’s own notification system sends them from this device, not from a server. Turning them off stops them completely.')],
    },
    {
      q: t('What about my photos?'),
      a: [t('Do It only sees the photo you pick as your profile picture, and keeps a small copy on this device. Nothing else is read or uploaded.')],
    },
    {
      q: t('How do backups work?'),
      a: [
        t('On iPhone, Do It backs up to your own iCloud Drive, so your data comes back on a new phone or after reinstalling. You can turn this off in Profile.'),
        t('You can also back up to a file, and save or email it wherever you choose. We never see either. Restoring reads only the backup you pick.'),
      ],
    },
    {
      q: t('How can I delete everything?'),
      a: [t('Go to Settings → Erase everything, or delete the app. That removes it from this device. To remove the iCloud backup too, delete the Do It folder in iCloud Drive (Files app).')],
    },
    {
      q: t('Will this policy change?'),
      a: [t('If it does, we’ll update it here. If Do It ever starts collecting more, we’ll say so in the app first.')],
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: top }}>
        <SheetHeader title={t('Privacy')} cancelLabel={t('Close')} />
        <Press accessibilityLabel="Next look" onPress={tour} style={{ position: 'absolute', bottom: 0, end: 0, width: 100, height: 56 }}>
          <View style={{ flex: 1 }} />
        </Press>
      </View>
      <ScrollView ref={(r) => void (page = r ?? page)} contentContainerStyle={styles.content}>
        <View style={[styles.block, { backgroundColor: c.accentBlock }]}>
          <View style={{ gap: 6 }}>
            {/* Japanese has a line break here. In one text, iPhone would draw its two lines closer together. */}
            <View accessible={!web} accessibilityRole="header">
              {t('We can’t see your data').split('\n').map((line) => (
                <Words key={line} maxFontSizeMultiplier={2} color={c.accentBlockText} style={styles.promise}>
                  {line}
                </Words>
              ))}
            </View>
            <Words color={c.accentBlockText} style={styles.text}>
              {web
                ? t('It stays only in this browser, on this device.')
                : cloudSupported
                  ? t('It stays only on this device or in your own iCloud.')
                  : t('It stays only on this device.')}
            </Words>
          </View>
          <View style={{ gap: 9 }}>
            {points.map((p) => (
              <View key={p.icon} style={[styles.point, currentLanguage() === 'ur' && { alignItems: 'center' }]}>
                <View aria-hidden style={[styles.pointIcon, { height: styles.text.lineHeight * fontScale }]}>
                  <Icon name={p.icon} color={c.accentBlockText} />
                </View>
                <Words color={c.accentBlockText} style={[styles.text, { flex: 1, fontWeight: '500' }]}>
                  {p.text}
                </Words>
              </View>
            ))}
          </View>
        </View>
        <Words variant="small" tone="faint" style={{ marginTop: 14 }}>
          {/* The date stays whole where the line is too long, as in Spanish. */}
          {t('1 minute read · Updated {date}', { date: fromKey(UPDATED).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).replace(/ /g, '\u00A0') })}
        </Words>
        <View style={{ marginVertical: 22, gap: space.xl }}>
          {answers.map(({ q, a }) => (
            <View key={q} style={{ gap: space.xs }}>
              <Words accessibilityRole="header" style={styles.question}>
                {q}
              </Words>
              <View style={{ gap: space.sm }}>
                {a.map((part) => (
                  <Words key={part} style={styles.text}>
                    {part}
                  </Words>
                ))}
              </View>
            </View>
          ))}
        </View>
        <Press
          accessibilityRole="link"
          accessibilityLabel={t('Questions? Email us')}
          onPress={emailUs}
          style={[styles.email, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <Icon name="mail-outline" size={20} color={c.accentInk} />
          <Words style={[styles.text, { flex: 1 }]}>{t('Questions? Email us')}</Words>
          <Icon name="chevron-forward" size={18} color={c.outline} />
        </Press>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: space.xxl + space.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  block: { borderRadius: radius.xl, padding: 20, gap: space.lg },
  promise: { fontFamily: SERIF, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  point: { flexDirection: 'row', gap: space.md },
  // As tall as a line of text, so the icon stays with the first one when the words need two.
  pointIcon: { width: 24, alignItems: 'center', justifyContent: 'center' },
  question: { fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.3 },
  text: { fontSize: 17, lineHeight: 25 },
  // An iPhone in Urdu writes in Nastaliq, whose letters are twice as tall: lines as tall as its font asks for, or their tops are cut off.
  urdu: { lineHeight: undefined },
  email: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.lg, borderWidth: 1 },
});
