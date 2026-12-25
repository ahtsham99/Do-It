import { Platform, StyleSheet, Switch, type SwitchProps } from 'react-native';

import { layoutRTL } from '@/lib/i18n';
import { useTheme } from '@/theme';

export function Toggle({ style, ...props }: SwitchProps) {
  const { c } = useTheme();
  return (
    <Switch
      trackColor={{ true: c.accent, false: c.surfaceAlt }}
      thumbColor="#fff"
      ios_backgroundColor={c.surfaceAlt}
      {...({ activeThumbColor: '#fff' } as object)}
      {...props}
      style={[styles.middle, Platform.OS !== 'web' && layoutRTL() && styles.turned, style]}
    />
  );
}

const styles = StyleSheet.create({
  // On iPhone, React Native pins a switch to the top of its row (alignSelf: 'flex-start'), out of line with what's beside it.
  middle: { alignSelf: 'center' },
  // Right-to-left, a switch is on with its knob on the left. A browser does that, iPhone's own switch doesn't.
  turned: { transform: [{ scaleX: -1 }] },
});
