import { useContext, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';

import { ScreenScroll } from '@/components/ui/Screen';
import { radius } from '@/theme';

import { clearSpotlight, getSpotHole, hideSpotHole, isSpotlit, showSpotHole, useSpotlight, type SpotlightTarget } from './spotlight';

/** Give up waiting for the page to stop scrolling after this long, and light it where it is. */
const SETTLE_MAX = 1600;

/**
 * Wraps a plan or reminder row. When a tapped notification points at it, the
 * page scrolls to it, then the rest of the screen dims and the row gets the
 * app tour's green outline for a moment (drawn by SpotlightHost).
 */
export function Spotlight({ target, children, inset = -4, rounded = radius.md }: { target: SpotlightTarget; children: ReactNode; inset?: number; rounded?: number }) {
  const s = useSpotlight();
  const lit = isSpotlit(s, target);
  const seq = lit ? s!.seq : null;
  const box = useRef<ComponentRef<typeof View>>(null);
  const scroll = useContext(ScreenScroll);

  useEffect(() => {
    if (seq == null) return;
    let timer: ReturnType<typeof setTimeout>;
    let last: number | null = null;
    const began = Date.now();
    // Once the row has stopped moving (the page scrolls to it), light it up.
    const look = () => {
      const node = box.current;
      if (!node) return clearSpotlight(seq);
      node.measureInWindow((x, y, w, h) => {
        if (!(w > 0 && h > 0)) {
          if (Date.now() - began > SETTLE_MAX) clearSpotlight(seq);
          else timer = setTimeout(look, 80);
          return;
        }
        const still = last != null && Math.abs(last - y) < 1;
        last = y;
        if (!still && Date.now() - began < SETTLE_MAX) {
          timer = setTimeout(look, 80);
          return;
        }
        const pad = -inset;
        showSpotHole({ x: x - pad, y: y - pad, w: w + pad * 2, h: h + pad * 2, r: rounded + pad, seq });
      });
    };
    // Let the page lay out (it may have just switched day, tab or list) before scrolling.
    const reveal = setTimeout(() => {
      scroll?.reveal(box.current);
      timer = setTimeout(look, 160);
    }, 350);
    return () => {
      clearTimeout(reveal);
      clearTimeout(timer);
      if (getSpotHole()?.seq === seq) hideSpotHole(true);
    };
  }, [seq, scroll, inset, rounded]);

  return (
    <View ref={box} collapsable={false}>
      {children}
    </View>
  );
}
