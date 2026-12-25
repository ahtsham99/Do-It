import { router } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Card, Icon, Press, SheetHeader, Text } from '@/components/ui';
import { useSheetTopInset } from '@/hooks/useTopInset';
import { deviceVariant, isRTL, loadLanguage, resolveVariant, t, VARIANTS } from '@/lib/i18n';
import { updateSettings } from '@/store/actions/settings';
import { useStore } from '@/store/store';
import { space, useTheme } from '@/theme';

/** Every language and regional version, each in its own name with the English name under it. */
export default function LanguageScreen() {
  const { c } = useTheme();
  const top = useSheetTopInset();
  const setting = useStore((s) => s.settings.language);
  const phone = deviceVariant();

  // Arabic and Urdu names would otherwise line up on the right in a left-to-right list.
  const align = { textAlign: Platform.OS === 'web' && isRTL() ? 'right' : 'left' } as const;

  const choose = (language: string) => {
    if (language === setting) return router.back();
    router.back();
    // Load the new language's text while the page closes, then redraw the app
    // in it once (never through a blank screen).
    const base = language === 'system' ? deviceVariant().lang : resolveVariant(language).lang;
    Promise.all([loadLanguage(base), new Promise((r) => setTimeout(r, 250))]).then(() => updateSettings({ language }));
  };

  const row = (id: string, title: string, sub: string, last = false) => {
    const on = id === 'system' ? setting === 'system' : setting !== 'system' && resolveVariant(setting).id === id;
    return (
      <Press key={id} onPress={() => choose(id)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={title}>
        <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.name, align]}>{title}</Text>
            {sub !== title && (
              <Text variant="small" tone="muted" style={align}>
                {sub}
              </Text>
            )}
          </View>
          {on && <Icon name="checkmark" size={22} color={c.accentInk} />}
        </View>
      </Press>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: top }}>
        <SheetHeader title={t('Language')} cancelLabel={t('Close')} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          {row('system', t('Automatic'), t('Same as your phone: {name}', { name: phone.name }), true)}
        </Card>
        <Card style={styles.card}>
          {VARIANTS.map((v, i) => row(v.id, v.name, v.english, i === VARIANTS.length - 1))}
        </Card>
        <Text variant="small" tone="faint" style={{ textAlign: 'center', paddingHorizontal: space.lg }}>
          {t('Translations are new. If something reads oddly, tell us.')}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  card: { paddingVertical: 0 },
  name: { fontSize: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 12, minHeight: 56 },
});
