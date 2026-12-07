import { useCallback, type ReactNode } from 'react';
import { View, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';

import { registerSpot } from './tour';

/** Marks a control (no id: a plain View) the app tour can light up (see tour.ts). Lays out like a plain View. */
export function TourSpot({ id, children, style }: { id?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useCallback((node: HostInstance | null) => (node && id ? registerSpot(id, node) : undefined), [id]);
  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
