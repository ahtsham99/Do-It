import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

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
 * Glass on a screen (tab bar, + button, top buttons). Liquid Glass stops drawing if it appears while a parent is
 * see-through, which happens during the tab switch fade and page pushes, and then can stay blank. So the glass is
 * hidden while the screen isn't focused and materialises again just after the screen has finished coming in.
 * Must be inside a screen; use GlassFill with `visible` elsewhere (the hold menu host).
 */
export function ScreenGlass(props: Parameters<typeof GlassFill>[0]) {
  const focused = useIsFocused();
  // Starts off too: a screen can first appear under a fade (opening animation, setup finishing).
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!liquidGlass) return;
    // Off as soon as the screen leaves; back on a little after the tab 'shift' fade (150ms) or page push ends.
    const id = setTimeout(() => setReady(focused), focused ? 380 : 0);
    return () => clearTimeout(id);
  }, [focused]);
  // Coming back from the background is the other moment it can go blank: build it again then too.
  const [gen, setGen] = useState(0);
  useEffect(() => {
    if (!liquidGlass) return;
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setGen((g) => g + 1));
    return () => sub.remove();
  }, []);
  if (!liquidGlass) return <GlassFill {...props} />;
  // Mounted fresh each time (rather than toggled), so it's always created while nothing above it is see-through.
  if (!((props.visible ?? true) && focused && ready)) return null;
  return <GlassFill key={gen} {...props} />;
}

/**
 * A glass background layer. Put it first inside a rounded, absolutely sized box; it fills the box.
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
}: {
  /** Liquid Glass only: animates the glass in and out the way iOS does (fading a glass view's opacity doesn't work). */
  visible?: boolean;
  radius: number;
  /** Colours the glass (the + button uses the app colour). */
  tint?: string;
  /** Glass that reacts to touch (wobbles and lights up), for buttons. */
  interactive?: boolean;
  /** More see-through glass, for small things over a colourful background. */
  clear?: boolean;
  fallback?: 'blur' | 'solid';
  fallbackColor: string;
  intensity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { dark } = useTheme();
  const box = [StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' as const }, style];
  if (liquidGlass) {
    return (
      <GlassView
        pointerEvents={interactive ? 'auto' : 'none'}
        glassEffectStyle={{ style: visible ? (clear ? 'clear' : 'regular') : 'none', animate: true }}
        colorScheme={dark ? 'dark' : 'light'}
        tintColor={tint}
        isInteractive={interactive}
        style={box}
      />
    );
  }
  if (fallback === 'blur') {
    return <BlurView pointerEvents="none" intensity={intensity} tint={dark ? 'dark' : 'light'} style={[box, { backgroundColor: fallbackColor }]} />;
  }
  return <View pointerEvents="none" style={[box, { backgroundColor: fallbackColor }]} />;
}
