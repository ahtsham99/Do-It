import type { ReactNode } from 'react';
import { View } from 'react-native';

import { space } from '@/theme';

import { Text } from './Text';
import { t } from '@/lib/i18n';

export function Section({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    // A little more room above a heading than below it, so it clearly belongs to what follows.
    <View style={{ gap: space.sm, paddingTop: title ? space.xs : 0 }}>
      {(title || right) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 20 }}>
          {title ? (
            <Text variant="section" accessibilityRole="header">
              {t(title)}
            </Text>
          ) : (
            <View />
          )}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}
