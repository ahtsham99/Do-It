import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { Card, SheetHeader, Text } from '@/components/ui';
import { useSheetTopInset } from '@/hooks/useTopInset';
import { SERIF, space, useTheme } from '@/theme';
import { t, tk } from '@/lib/i18n';

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

const PROJECTS = [
  { name: 'Fluent Emoji', use: tk('Glossy 3D icons'), site: 'github.com/microsoft/fluentui-emoji', notice: 'MIT License\n\nCopyright (c) Microsoft Corporation.' },
  { name: 'Ionicons', use: tk('Line icons'), site: 'github.com/ionic-team/ionicons', notice: 'The MIT License (MIT)\n\nCopyright (c) 2015-present Ionic (http://ionic.io/)' },
];

/** Who made the icons, with their licences: both ask for this notice to be in the app. */
export default function LicencesScreen() {
  const { c } = useTheme();
  const top = useSheetTopInset();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: top }}>
        <SheetHeader title={t('Open-source licences')} cancelLabel={t('Close')} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text tone="muted" style={{ lineHeight: 23 }}>
          {t('The icons in Do It come from these open-source projects. Thank you to the people who make them.')}
        </Text>
        {PROJECTS.map((p) => (
          <Card key={p.name} style={{ gap: space.sm }}>
            <View style={{ gap: 2 }}>
              <Text style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 28 }}>{p.name}</Text>
              <Text variant="small" tone="muted">
                {t(p.use)}
              </Text>
            </View>
            <Text variant="small" color={c.accent} accessibilityRole="link" style={{ fontWeight: '600' }} onPress={() => Linking.openURL(`https://${p.site}`)}>
              {p.site}
            </Text>
            {/* Legal text: always the original English, left to right. */}
            <Text selectable tone="muted" style={styles.legal}>
              {`${p.notice}\n\n${MIT}`}
            </Text>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  legal: { fontSize: 12, lineHeight: 18, textAlign: 'left', writingDirection: 'ltr' },
});
