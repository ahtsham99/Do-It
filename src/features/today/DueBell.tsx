import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { GlassFill, liquidGlass } from '@/components/ui/Glass';
import { Icon } from '@/components/ui/Icon';
import { Press } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { t } from '@/lib/i18n';
import { cardShadow, useTheme } from '@/theme';

import { justRang, tuck, useWaiting } from './tucked';

/** iOS system red, like the numbers on the Home Screen. */
const RED = { light: '#FF3B30', dark: '#FF453A' };

/**
 * Stands in for Due now alerts that were slid up out of the way (see DueBanner),
 * with how many are waiting. Tap it and they come back down. Not there at all
 * when nothing is waiting.
 */
export function DueBell({
  look = 'solid',
}: {
  /** `glass`: with the glass buttons on Today. `bare`: just the bell, on the slim bar (which fades, and glass mustn't). */
  look?: 'solid' | 'glass' | 'bare';
}) {
  const n = useWaiting();
  return n ? <Bell n={n} look={look} /> : null;
}

function Bell({ n, look }: { n: number; look: 'solid' | 'glass' | 'bare' }) {
  const { c, dark } = useTheme();
  // It pops in and swings once, where the alert has just gone.
  const [rings] = useState(justRang);
  const pop = useSharedValue(rings ? 0.3 : 1);
  const swing = useSharedValue(0);
  useEffect(() => {
    if (!rings) return;
    pop.value = withSpring(1, { damping: 13, stiffness: 320, mass: 0.7 });
    const to = (v: number) => withTiming(v, { duration: 95 });
    swing.value = withDelay(120, withSequence(to(1), to(-0.85), to(0.6), to(-0.35), to(0.15), to(0)));
  }, [rings, pop, swing]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const swingStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * 18}deg` }] }));

  const glass = look === 'glass' && liquidGlass;
  const bare = look === 'bare';
  return (
    <Animated.View style={popStyle}>
      <Press
        onPress={() => tuck([])}
        hitSlop={bare ? 4 : 6}
        fade={!glass}
        accessibilityRole="button"
        accessibilityLabel={`${t('Due now')}, ${n}`}
        style={[styles.bell, !bare && (glass ? styles.glass : { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, ...cardShadow(c) })]}>
        {glass && <GlassFill radius={SIZE / 2} interactive fallbackColor={c.surface} />}
        <Animated.View style={[styles.swing, swingStyle]}>
          <Icon name="notifications" size={bare ? 21 : 18} color={c.text} />
        </Animated.View>
        <View pointerEvents="none" style={[styles.badge, bare ? styles.onIcon : styles.onEdge, { backgroundColor: dark ? RED.dark : RED.light }]}>
          <Text color="#FFFFFF" maxFontSizeMultiplier={1} style={styles.number}>
            {n > 99 ? '99+' : n}
          </Text>
        </View>
      </Press>
    </Animated.View>
  );
}

const SIZE = 36;
const styles = StyleSheet.create({
  bell: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  glass: { borderWidth: 1, borderColor: 'transparent' },
  // Swings from where it hangs.
  swing: { transformOrigin: 'top' },
  badge: { position: 'absolute', minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  onEdge: { top: -5, end: -5 },
  onIcon: { top: 1, end: 1 },
  number: { fontSize: 11, lineHeight: 14, fontWeight: '700', textAlign: 'center' },
});
