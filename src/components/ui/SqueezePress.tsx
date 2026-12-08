import { useState, type ComponentProps } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { Press, tap } from './Pressable';

const HOLD_MS = 450;

/**
 * A Press for things with a long-press menu: while you hold, it slowly squeezes
 * in, and when the menu opens it pops back out, so the hold feels like it's
 * building to something. Without onLongPress it's a plain Press.
 */
export function SqueezePress({
  outerStyle,
  onLongPress,
  onPressIn,
  onPressOut,
  ...rest
}: ComponentProps<typeof Press> & { outerStyle?: StyleProp<ViewStyle> }) {
  const [scale] = useState(() => new Animated.Value(1));
  if (!onLongPress) return <Press onLongPress={onLongPress} onPressIn={onPressIn} onPressOut={onPressOut} {...rest} />;
  return (
    <Animated.View style={[outerStyle, { transform: [{ scale }] }]}>
      <Press
        {...rest}
        delayLongPress={HOLD_MS}
        onPressIn={(e) => {
          Animated.timing(scale, { toValue: 0.94, duration: HOLD_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          Animated.spring(scale, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
          onPressOut?.(e);
        }}
        onLongPress={(e) => {
          tap('medium');
          scale.stopAnimation();
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.04, duration: 110, useNativeDriver: true }),
            Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
          ]).start();
          onLongPress(e);
        }}
      />
    </Animated.View>
  );
}
