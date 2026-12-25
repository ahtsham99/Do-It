import { StyleSheet, Switch, type SwitchProps } from 'react-native';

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
      style={[styles.middle, style]}
    />
  );
}

const styles = StyleSheet.create({
  // On iPhone, React Native pins a switch to the top of its row (alignSelf: 'flex-start'), out of line with what's beside it.
  middle: { alignSelf: 'center' },
});
