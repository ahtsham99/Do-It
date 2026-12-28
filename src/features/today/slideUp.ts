import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Settings, type LayoutChangeEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { blockPresses, tap } from '@/components/ui/Pressable';

/** Out of sight above any phone's screen, shadow included: where it waits, and drops in from. */
const ABOVE = -320 - Number(Settings.get('dueAt') ?? 0); // TEST BUILD ONLY
/** Let go this far up (px) and it goes the rest of the way by itself. */
const FAR = 36;
/** Or after a shorter way, with a flick this fast (px/ms). */
const FLICK = 0.3;

/**
 * For a card at the top of the screen: it drops in, and can be slid back up out
 * of the way, like one of iPhone's own notifications. It stays under the finger;
 * let go, and it flies off the top at the finger's speed or drops back. Taps on
 * it and sideways swipes inside it keep working.
 *
 * It waits out of sight until its contents are in (`ready`). iPhone blurs the
 * top of a scroll view that's put on the screen while it's behind the clock, and
 * that blur stays: contents that came in half-way down couldn't be read.
 */
export function useSlideUp(onAway: () => void, ready: boolean) {
  // With Reduce Motion on, it's simply there.
  const still = useReducedMotion();
  const [y] = useState(() => new Animated.Value(still ? 0 : ABOVE));
  /** How far up it has to go to be out of sight. */
  const reach = useRef(-ABOVE);
  const latest = useRef(onAway);
  useEffect(() => {
    latest.current = onAway;
  });

  // Refs are only read inside the callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [card] = useState(() => {
    let moving = false;
    let leaving = false;
    // Where it was when the finger took hold of it. Caught while it's still moving, that's null until the animation has answered.
    let start: number | null = 0;
    /** How far the finger had gone before it counted as a slide. In a quick flick that's half of it. */
    let before = 0;
    const at = (dy: number) => (start ?? 0) + dy;

    const drop = (speed = 0) => {
      moving = true;
      Animated.spring(y, { toValue: 0, velocity: speed * 1000, stiffness: 260, damping: 27, mass: 1, useNativeDriver: true }).start(({ finished }) => {
        if (finished) moving = false;
      });
    };
    /** Off the top, from `up` px up, at least as fast as it was thrown. */
    const leave = (up = 0, speed = 0) => {
      if (leaving) return;
      leaving = true;
      tap();
      const duration = Math.max(110, Math.min(260, (2 * Math.max(0, reach.current - up)) / Math.max(speed, 1.4)));
      Animated.timing(y, { toValue: -reach.current, duration, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
        if (finished) latest.current();
      });
    };

    const pan = PanResponder.create({
      // Only a clear move up. A tap presses its buttons, a sideways swipe goes to the next alert.
      onMoveShouldSetPanResponder: (_, g) => {
        before = g.dy;
        return !leaving && g.dy < -6 && -g.dy > Math.abs(g.dx) * 1.2;
      },
      onPanResponderGrant: () => {
        blockPresses(true);
        start = 0;
        if (!moving) return;
        start = null;
        y.stopAnimation((v) => {
          start = v;
        });
      },
      onPanResponderTerminationRequest: () => false,
      // It follows the finger up. Pulled down, it hardly gives.
      onPanResponderMove: (_, g) => {
        if (start !== null) y.setValue(at(g.dy) > 0 ? at(g.dy) / 5 : at(g.dy));
      },
      onPanResponderRelease: (_, g) => {
        blockPresses(false);
        const up = -at(g.dy);
        const all = up - before;
        // Pushed back down at the end, it stays.
        if (g.vy < -FLICK ? all > 12 : all > FAR && g.vy < FLICK) leave(up, -g.vy);
        else drop(g.vy);
      },
      onPanResponderTerminate: () => {
        blockPresses(false);
        drop();
      },
    });
    return { pan, drop, leave };
  });

  useEffect(() => {
    if (ready && !still) card.drop();
  }, [card, ready, still]);

  return {
    panHandlers: card.pan.panHandlers,
    style: { transform: [{ translateY: y }] },
    /** Its size, for how far it has to go. `top`: the room above it. */
    measure: (e: LayoutChangeEvent, top: number) => {
      reach.current = top + e.nativeEvent.layout.height + 40;
    },
    /** Send it up without a finger (VoiceOver). */
    away: () => card.leave(),
  };
}
