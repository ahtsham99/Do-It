import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Keyboard, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/lib/i18n';
import { radius, space, useTheme } from '@/theme';

import { useEdgeSwipeBack } from './EdgeSwipeBack';
import { SHEET_SPRING, useKeyboardHeight, slowMotion } from './SheetScreen';

/** How long it takes to slide off after a tap (ms). A flick can be quicker, never slower. */
const LEAVE_MS = 240;

interface SheetProps {
  visible: boolean;
  /**
   * It's on its way out (tapped away, dragged down, swiped back): set `visible` to false.
   * Leave the sheet itself mounted. It takes its contents down once it has slid off.
   */
  onClose: () => void;
  /** It's on the screen, about to slide in. */
  onShow?: () => void;
  /** Its colour, which also shows behind the keyboard and the home indicator. */
  background: string;
  /** The tallest it gets while the keyboard is down, as a share of the screen. */
  most?: number;
  /** Room under the contents, above the home indicator or the keyboard. */
  foot?: number;
  style?: StyleProp<ViewStyle>;
  /** Mounted when it opens, taken down once it has closed, so a form starts afresh each time. */
  children: ReactNode;
}

/**
 * A sheet that slides up from the bottom, for pop-ups that belong to a page
 * (editors with a page of their own use SheetScreen).
 *
 * The page behind it goes dark in place, in step with the sheet: as it slides
 * in, while you drag it, and as it slides off. Don't use the `slide` of React
 * Native's own Modal for this. It moves everything inside it, so the dark part
 * comes up from the bottom of the screen with a hard edge, and goes back down
 * after the sheet has already gone.
 */
export function BottomSheet({
  onClosed,
  ...sheet
}: SheetProps & {
  /** It's off the screen: the time to open the next pop-up (iPhone shows one at a time) or to start typing on the page. */
  onClosed?: () => void;
}) {
  const [up, setUp] = useState(sheet.visible);
  // A new sheet each time, so one that's asked to stay open after all comes back in from the bottom.
  const [turn, setTurn] = useState(0);
  if (sheet.visible && !up) setUp(true);
  if (!up) return null;
  const gone = () => {
    setUp(false);
    setTurn(turn + 1);
    // A moment for iPhone to take this one down first.
    if (onClosed) setTimeout(onClosed, 50);
  };
  return <Sheet key={turn} {...sheet} onGone={gone} />;
}

/** For a view that takes any finger the views inside it don't want. */
const claim = () => true;

/** Inside a BottomSheet: a list says, as a finger lands on it, whether that finger is for the list (true) or may move the sheet. */
const KeepFinger = createContext<((keep: boolean) => void) | null>(null);

/** On its way out a sheet stays as it was: what you picked on it must not still tick a row or make it taller. */
const Contents = memo(
  function Contents({ children }: { leaving: boolean; children: ReactNode }) {
    return children;
  },
  (_, next) => next.leaving,
);

function Sheet({ visible, onClose, onShow, onGone, background, most = 0.88, foot = space.md, style, children }: SheetProps & { onGone: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  // 0 = just below the screen, 1 = in place. The sheet and the dark part are both
  // worked out from this one number, so they can't get out of step.
  const [at] = useState(() => new Animated.Value(0));
  const [tall] = useState(() => new Animated.Value(height));
  const [down] = useState(() => Animated.multiply(at.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), tall));
  const size = useRef(height);
  const opened = useRef(false);
  const arriving = useRef(false);
  const leaving = useRef(false);
  const listHasFinger = useRef(false);
  const keepFinger = useCallback((keep: boolean) => {
    listHasFinger.current = keep;
  }, []);

  // On its way out it keeps the room it made for the keyboard, which goes down in front of it.
  const kbNow = useKeyboardHeight();
  const [kb, setKb] = useState(kbNow);
  if (visible && kb !== kbNow) setKb(kbNow);

  /** Into place, carrying on at the finger's speed (px/ms, down is positive). */
  const arrive = (speed = 0) => {
    leaving.current = false;
    arriving.current = true;
    Animated.spring(at, { toValue: 1, velocity: (-speed * 1000) / size.current, ...SHEET_SPRING }).start(({ finished }) => {
      if (finished) arriving.current = false;
    });
  };
  /** Off the bottom, from `dragged` px down, at least as fast as it was thrown. */
  const leave = (speed = 0, dragged = 0) => {
    if (leaving.current) return;
    leaving.current = true;
    Keyboard.dismiss();
    const duration = speed > 0 ? Math.max(120, Math.min(LEAVE_MS, (2 * Math.max(0, size.current - dragged)) / speed)) : LEAVE_MS;
    Animated.timing(at, { toValue: 0, duration: duration * slowMotion.times, easing: speed > 0 ? Easing.out(Easing.quad) : Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished) latest.current.onGone();
    });
  };
  const shut = (speed?: number, dragged?: number) => {
    leave(speed, dragged);
    onClose();
  };

  const latest = useRef({ arrive, leave, shut, onClose, onGone });
  useEffect(() => {
    latest.current = { arrive, leave, shut, onClose, onGone };
  });

  // Closed by the page, or asked back while it was on its way out.
  useEffect(() => {
    if (!visible) latest.current.leave();
    else if (leaving.current) latest.current.arrive();
  }, [visible]);

  // It starts from just below the screen, so it needs its own height before it can move.
  const measure = (e: LayoutChangeEvent) => {
    size.current = e.nativeEvent.layout.height || height;
    tall.setValue(size.current);
    if (opened.current) return;
    opened.current = true;
    if (!leaving.current) arrive();
  };

  // Refs are only read inside the gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [drag] = useState(() => {
    // How far down it already was when the finger took hold of it. Caught while
    // it's still sliding in, that's null until the animation has answered.
    let start: number | null = 0;
    const far = (dy: number) => Math.max(0, (start ?? 0) + dy);
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => {
        listHasFinger.current = false;
        return false;
      },
      onMoveShouldSetPanResponder: (_, g) => !listHasFinger.current && !leaving.current && g.dy > 8 && g.dy > Math.abs(g.dx) * 1.2,
      onPanResponderGrant: () => {
        start = 0;
        if (!arriving.current) return;
        start = null;
        at.stopAnimation((v) => {
          start = (1 - v) * size.current;
        });
      },
      onPanResponderMove: (_, g) => {
        if (start !== null && !leaving.current) at.setValue(Math.max(0, 1 - far(g.dy) / size.current));
      },
      onPanResponderRelease: (_, g) => {
        if (leaving.current) return;
        const dragged = far(g.dy);
        const enough = dragged > Math.min(100, size.current * 0.4) || (dragged > 30 && g.vy > 0.8);
        // Pushing it back up at the end means it stays.
        if (enough && g.vy > -0.3) latest.current.shut(Math.max(g.vy, 1.2), dragged);
        else latest.current.arrive(g.vy);
      },
      // It had already stopped for the finger, but what's under the finger keeps it (a text field, iPhone's wheel).
      onPanResponderReject: () => {
        if (arriving.current) latest.current.arrive();
      },
      onPanResponderTerminate: () => {
        if (!leaving.current) latest.current.arrive();
      },
    });
  });

  // Swipe in from the edge: the sheet follows your finger sideways and slides off that way.
  const swipe = useEdgeSwipeBack({
    onBack: () => {
      leaving.current = true;
      onClose();
      onGone();
    },
  });
  // The same one through every redraw, or iPhone has to swap it for a new one in the middle of a slide.
  const dim = useMemo(() => Animated.multiply(at, swipe.progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })), [at, swipe.progress]);

  return (
    <Modal visible transparent animationType="none" onShow={onShow} onRequestClose={() => shut()}>
      {/* On its way out it takes no more taps: a second tap on a row would undo the first. */}
      <View {...swipe.panHandlers} style={{ flex: 1 }} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay, opacity: dim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => shut()} accessibilityRole="button" accessibilityLabel={t('Close')} />
        </Animated.View>
        <View {...drag.panHandlers} style={styles.place} pointerEvents="box-none">
          <Animated.View
            // On iPhone the Modal takes a finger that nothing inside it wants, and from then on nothing inside it
            // is asked again. So the sheet takes it first, and the drags around it (down, sideways) can have it from there.
            onStartShouldSetResponder={claim}
            onLayout={measure}
            style={[
              styles.sheet,
              { backgroundColor: background, maxHeight: kb ? height - insets.top - 10 : height * most, paddingBottom: foot + (kb || insets.bottom), transform: [{ translateY: down }, swipe.transform] },
              style,
            ]}>
            <KeepFinger.Provider value={keepFinger}>
              <Contents leaving={!visible}>{children}</Contents>
            </KeepFinger.Provider>
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * The part of a BottomSheet that scrolls. A pull down while it's at the top
 * moves the sheet, like iPhone's own sheets; further down it scrolls. Anywhere
 * else in the app it's a plain ScrollView.
 */
export function SheetScroll({
  pull = true,
  ...props
}: ScrollViewProps & {
  /** Off for a form, so that a pull on it never throws away what's typed in it. */
  pull?: boolean;
}) {
  const keepFinger = useContext(KeepFinger);
  const typing = useKeyboardHeight() > 0;
  const [away, setAway] = useState(false);
  if (!keepFinger) return <ScrollView {...props} />;
  // It only bounces away from the top: there, the sheet moves instead. While typing a pull is for putting the keyboard away.
  const loose = typing || away;
  return (
    <View
      style={styles.list}
      onStartShouldSetResponderCapture={() => {
        keepFinger(loose || !pull);
        return false;
      }}>
      <ScrollView {...(pull && { bounces: loose, alwaysBounceVertical: loose, scrollEventThrottle: 16, onScroll: (e) => setAway(e.nativeEvent.contentOffset.y !== 0) })} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  place: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 640, alignSelf: 'center', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, overflow: 'hidden' },
  list: { flexShrink: 1 },
});
