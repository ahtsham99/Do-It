import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { useTheme } from '@/theme';

/**
 * True when Apple's Liquid Glass (iOS 26+) can be drawn. Checked once.
 * Guarded so a build without the native module (or an early iOS 26 beta without the API) never crashes: it just falls back.
 */
export const liquidGlass: boolean = (() => {
  if (Platform.OS !== 'ios') return false;
  try {
    return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  } catch {
    return false;
  }
})();

/**
 * Glass on a screen (+ button, top buttons). Appears just after the screen has first come in, then stays.
 * Never fade a parent of it: Liquid Glass inside a see-through parent goes blank and stays blank, even after the parent
 * is solid again. That's why the tabs don't fade into each other when Liquid Glass is on (see app/(tabs)/_layout).
 * Must be inside a screen; use GlassFill with `visible` elsewhere (the hold menu host).
 */
export function ScreenGlass({ visible = true, ...props }: Parameters<typeof GlassFill>[0]) {
  const focused = useIsFocused();
  // Waits a moment the first time: a screen can first appear under a fade (opening animation, setup finishing).
  const [ready, setReady] = useState(!liquidGlass);
  useEffect(() => {
    if (ready || !focused) return;
    const id = setTimeout(() => setReady(true), 380);
    return () => clearTimeout(id);
  }, [focused, ready]);
  // Coloured glass (the + button) has a solid circle behind it until the glass has finished appearing. Otherwise its
  // icon shows on its own for half a second, each time a tab first opens or the keyboard closes.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => setSettled(true), 600);
    return () => clearTimeout(id);
  }, [ready]);
  const glass = <GlassFill {...props} visible={visible && ready} />;
  if (!liquidGlass || !props.tint || !visible) return glass;
  return (
    <>
      {/* Beside the glass, never around it, so fading it out is safe. */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: props.radius, backgroundColor: props.fallbackColor, opacity: settled ? 0 : 1, transitionProperty: 'opacity', transitionDuration: 250 },
        ]}
      />
      {glass}
    </>
  );
}

/**
 * A glass background layer. Put it first inside a rounded, absolutely sized box; it fills the box.
 * With `children` they're inside the glass: `interactive` glass swells and lights up under a finger on them, and they move along.
 * iOS 26+: Apple's Liquid Glass, following the app's own day/night theme (not the phone's).
 * Elsewhere: `fallback` decides: 'blur' is the frosted look DoIt had before, 'solid' is a plain fill.
 */
export function GlassFill({
  radius,
  tint,
  interactive = false,
  clear = false,
  fallback = 'blur',
  fallbackColor,
  intensity = 60,
  visible = true,
  style,
  children,
}: {
  /** Liquid Glass only: animates the glass in and out the way iOS does (fading a glass view's opacity doesn't work). */
  visible?: boolean;
  radius: number;
  /** Colours the glass (the + button uses the app colour). */
  tint?: string;
  /** Glass that reacts to touch (wobbles and lights up), for buttons. */
  interactive?: boolean;
  /** Liquid Glass only: see-through like a lens, bending what's behind it. Words on it need a strong colour behind them. */
  clear?: boolean;
  fallback?: 'blur' | 'solid';
  fallbackColor: string;
  intensity?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const { dark } = useTheme();
  const box = [StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' as const }, style];
  if (liquidGlass) {
    return (
      <GlassView
        pointerEvents={interactive ? 'auto' : 'none'}
        glassEffectStyle={{ style: !visible ? 'none' : clear ? 'clear' : 'regular', animate: true }}
        colorScheme={dark ? 'dark' : 'light'}
        tintColor={tint}
        isInteractive={interactive}
        style={box}>
        {children}
      </GlassView>
    );
  }
  const plain = { pointerEvents: interactive && children ? 'auto' : 'none', style: [box, { backgroundColor: fallbackColor }], children } as const;
  return fallback === 'blur' ? <BlurView intensity={intensity} tint={dark ? 'dark' : 'light'} {...plain} /> : <View {...plain} />;
}
