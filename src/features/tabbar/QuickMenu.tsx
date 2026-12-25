import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { GlassFill, liquidGlass } from '@/components/ui/Glass';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { tap } from '@/components/ui/Pressable';
import { screenLeft, t } from '@/lib/i18n';
import { radius, useTheme } from '@/theme';

export type QuickItem = {
  key: string;
  label: string;
  icon?: IconName;
  /** Small text on the right, e.g. a count. */
  detail?: string;
  /** Shows a tick: this is what's open now. */
  selected?: boolean;
  onPress: () => void;
};

export type QuickMenuSpec = {
  title?: string;
  items: QuickItem[];
  /** Where on screen the menu grows from, counted from the left in every language: the held tab or button. */
  anchorX: number;
  /** Gap between the bottom of the screen and the bottom of the menu. */
  bottom: number;
};

/**
 * The little menu that pops up when you press and hold a tab or the + button.
 * Keep holding and slide onto a choice, then let go to pick it; or let go first
 * and tap one. Tapping anywhere else closes it.
 */
type State = { spec: QuickMenuSpec; id: number; open: boolean } | null;
let setter: ((update: (s: State) => State) => void) | null = null;
let isOpen = false;
let nextId = 1;
// Drag-to-pick: the host listens while the finger that opened the menu is still down.
let dragHandler: { move: (x: number, y: number) => void; release: () => void } | null = null;

export function showQuickMenu(spec: QuickMenuSpec) {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  isOpen = true;
  const id = nextId++;
  setter?.(() => ({ spec, id, open: true }));
}
export function closeQuickMenu() {
  isOpen = false;
  dragHandler = null;
  // Stays on screen while it plays its closing animation.
  setter?.((s) => (s ? { ...s, open: false } : s));
}
/** The finger that opened the menu moved (page coordinates). */
export function dragQuickMenu(x: number, y: number) {
  dragHandler?.move(x, y);
}
/** The finger that opened the menu lifted. */
export function releaseQuickMenu() {
  dragHandler?.release();
}
// In a browser, lifting the finger that opened the menu also "clicks" whatever is
// under it now (the dimmed backdrop). That click must not close the menu.
let liftedAt = 0;
const backdropPress = () => {
  if (Date.now() - liftedAt < 400) return;
  closeQuickMenu();
};
export const quickMenuOpen = () => isOpen;

const WIDTH = 236;
const EDGE = 12;

export function QuickMenuHost() {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    setter = setState;
    return () => {
      setter = null;
    };
  }, []);
  const id = state?.id;
  const onGone = useCallback(() => setState((s) => (s && s.id === id && !s.open ? null : s)), [id]);
  if (!state) return null;
  return <Menu key={state.id} spec={state.spec} open={state.open} onGone={onGone} />;
}

function Menu({ spec, open, onGone }: { spec: QuickMenuSpec; open: boolean; onGone: () => void }) {
  const { c, dark } = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const p = useSharedValue(0);
  const [cardH, setCardH] = useState(0);
  const rows = useRef<{ y: number; h: number }[]>([]);
  const [hot, setHot] = useState<number | null>(null);
  const hotRef = useRef<number | null>(null);
  const moved = useRef(false);

  const left = Math.min(Math.max(spec.anchorX - WIDTH / 2, EDGE), W - WIDTH - EDGE);
  const originX = Math.min(Math.max(spec.anchorX - left, 24), WIDTH - 24);

  useEffect(() => {
    if (open) p.value = withSpring(1, { damping: 20, stiffness: 320, mass: 0.8 });
    else p.value = withTiming(0, { duration: 150, easing: Easing.in(Easing.quad) }, (done) => done && scheduleOnRN(onGone));
  }, [open, p, onGone]);

  const pick = (i: number) => {
    const item = spec.items[i];
    if (!item) return;
    tap();
    closeQuickMenu();
    item.onPress();
  };

  // Slide onto a row while still holding; let go on it to pick it.
  useEffect(() => {
    if (!open) return;
    const cardTop = H - spec.bottom - cardH;
    dragHandler = {
      move: (x, y) => {
        if (!cardH) return;
        const inside = x >= left - 24 && x <= left + WIDTH + 24;
        const local = y - cardTop;
        const i = inside ? rows.current.findIndex((r) => r && local >= r.y && local < r.y + r.h) : -1;
        const next = i >= 0 ? i : null;
        if (next !== null) moved.current = true;
        if (next !== hotRef.current) {
          hotRef.current = next;
          setHot(next);
          if (next !== null && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
        }
      },
      release: () => {
        liftedAt = Date.now();
        const i = hotRef.current;
        dragHandler = null;
        if (moved.current && i !== null) pick(i);
        else {
          // Let go without sliding: the menu stays open to tap.
          hotRef.current = null;
          setHot(null);
        }
      },
    };
    // In a browser, follow the finger (or held mouse button) on the page itself.
    let off = () => {};
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const tm = (e: TouchEvent) => e.touches[0] && dragHandler?.move(e.touches[0].clientX, e.touches[0].clientY);
      const pm = (e: PointerEvent) => e.pointerType === 'mouse' && e.buttons === 1 && dragHandler?.move(e.clientX, e.clientY);
      const up = () => dragHandler?.release();
      window.addEventListener('touchmove', tm);
      window.addEventListener('pointermove', pm);
      window.addEventListener('touchend', up);
      window.addEventListener('touchcancel', up);
      window.addEventListener('pointerup', up);
      off = () => {
        window.removeEventListener('touchmove', tm);
        window.removeEventListener('pointermove', pm);
        window.removeEventListener('touchend', up);
        window.removeEventListener('touchcancel', up);
        window.removeEventListener('pointerup', up);
      };
    }
    return () => {
      dragHandler = null;
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cardH, H, left, spec]);

  const backdrop = useAnimatedStyle(() => ({ opacity: p.value }));
  const card = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(p.value, [0, 1], [14, 0]) }, { scale: interpolate(p.value, [0, 1], [0.86, 1]) }],
  }));
  // Liquid Glass can't be faded with opacity (it pops), so on iOS 26+ only the rows fade and the glass materialises by itself.
  const fade = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.6, 1], [0, 1, 1], 'clamp') }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: dark ? 'rgba(0,0,0,0.45)' : 'rgba(20,24,22,0.18)' }, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={backdropPress} accessibilityRole="button" accessibilityLabel={t('Close')} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        onLayout={(e) => setCardH(e.nativeEvent.layout.height)}
        style={[
          styles.card,
          screenLeft(left),
          {
            bottom: spec.bottom,
            backgroundColor: liquidGlass ? undefined : c.surface,
            borderColor: liquidGlass ? 'transparent' : c.border,
            boxShadow: `0px 16px 40px ${dark ? 'rgba(0,0,0,0.5)' : 'rgba(30,28,25,0.18)'}`,
            transformOrigin: `${originX}px 100%`,
          },
          card,
          ...(liquidGlass ? [] : [fade]),
        ]}>
        {liquidGlass && <GlassFill radius={radius.xl} visible={open} fallbackColor={c.surface} />}
        <Animated.View style={liquidGlass ? [styles.inner, fade] : styles.inner}>
        {spec.title ? (
          <Text variant="small" tone="faint" style={styles.title} numberOfLines={1}>
            {spec.title}
          </Text>
        ) : null}
        {spec.items.map((item, i) => {
          const lit = hot === i;
          return (
            <Pressable
              key={item.key}
              onLayout={(e) => {
                rows.current[i] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
              }}
              onPress={() => pick(i)}
              onHoverIn={() => setHot(i)}
              onHoverOut={() => setHot((h) => (h === i ? null : h))}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: !!item.selected }}
              accessibilityLabel={item.label}
              style={({ pressed }) => [styles.row, (lit || pressed) && { backgroundColor: c.surfaceAlt }]}>
              {item.icon && (
                <View style={[styles.iconBox, { backgroundColor: item.selected ? c.accent : c.accentSoft }]}>
                  <Icon name={item.icon} size={17} color={item.selected ? c.accentText : c.accentInk} />
                </View>
              )}
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 15, fontWeight: item.selected ? '600' : '500' }}>
                {item.label}
              </Text>
              {item.detail ? (
                <Text variant="small" tone="faint">
                  {item.detail}
                </Text>
              ) : null}
              {item.selected && <Icon name="checkmark" size={18} color={c.accentInk} />}
            </Pressable>
          );
        })}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', width: WIDTH, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth },
  // Padding lives on the inner box so row positions (used for slide-to-pick) are measured from the card's edge.
  inner: { padding: 6 },
  title: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 10, paddingVertical: 9, borderRadius: radius.md },
  iconBox: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
