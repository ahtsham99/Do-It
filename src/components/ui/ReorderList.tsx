import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, PanResponder, View, type GestureResponderEvent } from 'react-native';

import { blockPresses, tap } from './Pressable';

const HOLD_MS = 350;
const SLOP = 8;

type Props = {
  ids: string[];
  gap: number;
  onReorder: (ids: string[]) => void;
  onDragging?: (dragging: boolean) => void;
  setActive: (id: string | null) => void;
};

/** The drag itself: plain mutable state, outside React's render. */
class Drag {
  props: Props = { ids: [], gap: 0, onReorder: () => {}, setActive: () => {} };
  heights = new Map<string, number>();
  shifts = new Map<string, Animated.Value>();
  lift = new Animated.Value(0);
  /** 0 resting, 1 picked up: the lifted card grows a little and casts a shadow. */
  pick = new Animated.Value(0);
  armed: string | null = null;
  from = -1;
  to = -1;
  timer: ReturnType<typeof setTimeout> | null = null;
  x = 0;
  y = 0;
  resetAfterRender = false;

  sync(props: Props) {
    this.props = props;
  }

  shiftFor(id: string) {
    let v = this.shifts.get(id);
    if (!v) this.shifts.set(id, (v = new Animated.Value(0)));
    return v;
  }

  reset() {
    this.lift.setValue(0);
    this.pick.setValue(0);
    this.shifts.forEach((v) => v.setValue(0));
    this.armed = null;
    this.from = this.to = -1;
    this.props.setActive(null);
  }

  /** After a drop the list re-renders in its new order; only then take the offsets away, so nothing jumps. */
  afterRender() {
    if (!this.resetAfterRender) return;
    this.resetAfterRender = false;
    this.reset();
  }

  cancelHold() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  holdStart(id: string, e: GestureResponderEvent) {
    if (this.armed || this.props.ids.length < 2) return;
    this.x = e.nativeEvent.pageX;
    this.y = e.nativeEvent.pageY;
    this.cancelHold();
    this.timer = setTimeout(() => {
      this.timer = null;
      const from = this.props.ids.indexOf(id);
      if (from < 0 || this.armed) return;
      this.armed = id;
      this.from = this.to = from;
      tap('medium');
      blockPresses(true);
      this.props.setActive(id);
      this.props.onDragging?.(true);
      Animated.spring(this.pick, { toValue: 1, friction: 6, tension: 180, useNativeDriver: false }).start();
    }, HOLD_MS);
  }

  holdMove(e: GestureResponderEvent) {
    if (!this.timer) return;
    if (Math.abs(e.nativeEvent.pageX - this.x) > SLOP || Math.abs(e.nativeEvent.pageY - this.y) > SLOP) this.cancelHold();
  }

  holdEnd(id: string) {
    this.cancelHold();
    // Lifted, then let go without moving it anywhere: put it back.
    if (this.armed === id && this.to === this.from) this.drop();
  }

  private h(id: string) {
    return this.heights.get(id) ?? 0;
  }

  move(dy: number) {
    const { ids, gap } = this.props;
    const { from, armed } = this;
    if (!armed || from < 0) return;
    this.lift.setValue(dy);
    let top = 0;
    const tops = ids.map((id) => {
      const at = top;
      top += this.h(id) + gap;
      return at;
    });
    const centre = tops[from] + this.h(armed) / 2 + dy;
    // Its new place: after every other item whose middle it has passed.
    let to = 0;
    ids.forEach((id, j) => {
      if (j !== from && tops[j] + this.h(id) / 2 < centre) to++;
    });
    if (to === this.to) return;
    this.to = to;
    tap('light');
    const size = this.h(armed) + gap;
    ids.forEach((id, j) => {
      if (j === from) return;
      const target = from < to && j > from && j <= to ? -size : from > to && j >= to && j < from ? size : 0;
      // Neighbours glide out of the way with a soft spring, not a snap.
      Animated.spring(this.shiftFor(id), { toValue: target, friction: 9, tension: 170, useNativeDriver: false }).start();
    });
  }

  drop() {
    const { from, to, armed } = this;
    if (!armed) return;
    this.armed = null;
    blockPresses(false);
    this.props.onDragging?.(false);
    const { ids, gap, onReorder } = this.props;
    Animated.spring(this.pick, { toValue: 0, friction: 7, tension: 160, useNativeDriver: false }).start();
    if (from < 0 || to < 0 || from === to) {
      Animated.spring(this.lift, { toValue: 0, friction: 8, tension: 170, useNativeDriver: false }).start(() => this.reset());
      return;
    }
    // Slide into the gap, then save the new order.
    let dist = 0;
    for (let j = Math.min(from, to); j <= Math.max(from, to); j++) if (j !== from) dist += this.h(ids[j]) + gap;
    tap('light');
    Animated.spring(this.lift, { toValue: to > from ? dist : -dist, friction: 9, tension: 200, overshootClamping: true, useNativeDriver: false }).start(() => {
      const next = [...ids];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      this.resetAfterRender = true;
      onReorder(next);
    });
  }
}

/**
 * A vertical list you can rearrange: press and hold an item until it lifts
 * (with a little buzz), then drag it up or down and let go.
 *
 * Plain React Native touch handling (no extra native code). While an item is
 * lifted, `onDragging(true)` lets the screen stop scrolling, so the drag and
 * the scroll don't fight. A quick tap or a swipe still reaches the item.
 */
export function ReorderList<T extends { id: string }>({
  items,
  gap,
  renderItem,
  onReorder,
  onDragging,
}: {
  items: T[];
  gap: number;
  renderItem: (item: T) => ReactNode;
  /** The ids in their new order. */
  onReorder: (ids: string[]) => void;
  onDragging?: (dragging: boolean) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const [drag] = useState(() => new Drag());
  const key = items.map((i) => i.id).join('|');

  useLayoutEffect(() => {
    drag.sync({ ids: key ? key.split('|') : [], gap, onReorder, onDragging, setActive });
  }, [drag, key, gap, onReorder, onDragging]);
  useLayoutEffect(() => {
    drag.afterRender();
  }, [drag, key]);

  return (
    <View style={{ gap }}>
      {items.map((item) => (
        <Row key={item.id} id={item.id} drag={drag} lifted={active === item.id}>
          {renderItem(item)}
        </Row>
      ))}
    </View>
  );
}

function Row({ id, drag, lifted, children }: { id: string; drag: Drag; lifted: boolean; children: ReactNode }) {
  const [responder] = useState(() =>
    PanResponder.create({
      // Once lifted, take the touch from the card (and from the scroll view).
      onStartShouldSetPanResponderCapture: () => drag.armed === id,
      onMoveShouldSetPanResponderCapture: () => drag.armed === id,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderMove: (_, g) => drag.move(g.dy),
      onPanResponderRelease: () => drag.drop(),
      onPanResponderTerminate: () => drag.drop(),
    }),
  );
  const [offset] = useState(() => drag.shiftFor(id));
  return (
    <Animated.View
      {...responder.panHandlers}
      onTouchStart={(e) => drag.holdStart(id, e)}
      onTouchMove={(e) => drag.holdMove(e)}
      onTouchEnd={() => drag.holdEnd(id)}
      onTouchCancel={() => drag.holdEnd(id)}
      onLayout={(e) => drag.heights.set(id, e.nativeEvent.layout.height)}
      style={{
        zIndex: lifted ? 10 : 0,
        transform: [
          { translateY: lifted ? drag.lift : offset },
          { scale: lifted ? drag.pick.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) : 1 },
        ],
        opacity: lifted ? 0.97 : 1,
        // Picked up: a soft shadow under the card (iOS) / elevation (Android).
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowRadius: 18,
        shadowOpacity: lifted ? drag.pick.interpolate({ inputRange: [0, 1], outputRange: [0, 0.18] }) : 0,
        elevation: lifted ? 8 : 0,
      }}>
      {children}
    </Animated.View>
  );
}
