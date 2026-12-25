import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { Countdown } from '@/store/types';
import { radius, space, useTheme } from '@/theme';

import { CountdownCard } from './CountdownCard';
import { layoutRTL, t } from '@/lib/i18n';

const PEEK = 12;
const SCALE = 0.05;

/**
 * Web version of the countdown stack. The browser's own scroll (with snap)
 * moves the cards, and each card's stack position is written straight to the
 * DOM inside the scroll handler — the same frame as the scroll — so cards
 * that stay put behind the top one don't jitter.
 */
export function CountdownStack({ items }: { items: Countdown[] }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const [index, setIndex] = useState(0);
  const scroller = useRef<HTMLElement | null>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const fades = useRef<(HTMLElement | null)[]>([]);
  const frame = useRef(0);

  const paint = useCallback(() => {
    const el = scroller.current;
    if (!el || !w) return;
    // Right-to-left, the cards run the other way and the browser counts the scroll down from 0.
    const dir = layoutRTL() ? -1 : 1;
    const x = el.scrollLeft * dir;
    cards.current.forEach((card, k) => {
      const fade = fades.current[k];
      if (!card || !fade) return;
      const p = x / w - k; // > 0: this card is sliding away; < 0: it waits behind
      if (p >= 0) {
        card.style.transform = 'translate3d(0,0,0)';
        fade.style.opacity = '1';
      } else {
        const depth = Math.min(3, -p);
        // Pin it under the top card (cancel the scroll), smaller and lower the further back it is.
        card.style.transform = `translate3d(${p * w * dir}px, ${depth * PEEK}px, 0) scale(${1 - depth * SCALE})`;
        fade.style.opacity = String(depth >= 3 ? 0 : 1 - depth * 0.28);
      }
    });
    const i = Math.round(x / w);
    setIndex((prev) => (prev === i ? prev : i));
  }, [w]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => paint(); // scroll events fire once per frame, before paint
    el.addEventListener('scroll', onScroll, { passive: true });
    frame.current = requestAnimationFrame(paint);
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame.current);
    };
  }, [paint, items.length]);

  if (items.length === 0) return null;
  if (items.length === 1) return <CountdownCard item={items[0]} hero />;

  return (
    <View style={{ gap: space.sm }}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <ScrollView
            ref={(r) => {
              const node = (r as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
              scroller.current = node ?? null;
            }}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[{ width: w }, styles.snapX]}>
            {items.map((item, k) => (
              <View
                key={item.id}
                ref={(r) => {
                  cards.current[k] = r as unknown as HTMLElement | null;
                }}
                style={[{ width: w, paddingBottom: PEEK * 2, position: 'relative', zIndex: items.length - k }, styles.card]}>
                {/* Page colour under each card: a pale card shows the page through it, not the text of the next one. */}
                <View style={[styles.under, { backgroundColor: c.bg }]}>
                  <View
                    ref={(r) => {
                      fades.current[k] = r as unknown as HTMLElement | null;
                    }}
                    style={styles.fill}>
                    <CountdownCard item={item} hero stacked next={k === 0} />
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
      <View style={styles.dots} accessibilityLabel={t('Countdown {n} of {total}', { n: index + 1, total: items.length })}>
        {items.map((it, k) => (
          <View key={it.id} style={[styles.dot, { backgroundColor: k === index ? c.text : c.outline, width: k === index ? 16 : 6 }]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  snapX: { scrollSnapType: 'x mandatory', overscrollBehaviorX: 'contain' } as object,
  card: { scrollSnapAlign: 'start', scrollSnapStop: 'always', willChange: 'transform', transformOrigin: 'center center' } as object,
  under: { flexGrow: 1, borderRadius: radius.xl },
  fill: { flexGrow: 1 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { height: 6, borderRadius: 3 },
});
