import { View } from 'react-native';

import { Icon, Press, showDialog } from '@/components/ui';
import { showLockedPremium, useEntitlements } from '@/lib/premium';
import { NIGHT_COLORS, PREMIUM_COLORS, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

/** One rich shade from each premium palette, locked on the free plan. Sits inside a ColorPicker. */
export function PremiumColorDots({ value, onChange }: { value?: string | null; onChange: (col: string) => void }) {
  const { c } = useTheme();
  const unlocked = useEntitlements().has('themes');
  if (!showLockedPremium(unlocked)) return null;
  return (
    <>
        {PREMIUM_COLORS.map((k) => {
          const col = NIGHT_COLORS[k].shades![2];
          const on = (value ?? '').toLowerCase() === col.toLowerCase();
          return (
            <Press
              key={k}
              onPress={() =>
                unlocked
                  ? onChange(col)
                  : showDialog({
                      title: t('Premium colours'),
                      message: t('{name} and the other palette colours come with Do It Premium. Everything you use today stays free.', { name: NIGHT_COLORS[k].label }),
                      actions: [{ label: t('Sounds good'), onPress: () => {} }],
                    })
              }
              accessibilityLabel={`${t(NIGHT_COLORS[k].label)}${unlocked ? '' : t(', premium')}`}
              accessibilityState={{ selected: on }}
              style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, padding: 3, borderColor: on ? c.text : 'transparent' }}>
              <View style={{ flex: 1, borderRadius: 20, backgroundColor: col, alignItems: 'center', justifyContent: 'center' }}>
                {!unlocked && <Icon name="lock-closed" size={12} color="rgba(255,255,255,0.85)" />}
              </View>
            </Press>
          );
        })}
    </>
  );
}
