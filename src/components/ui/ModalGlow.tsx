import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

export interface GlowStop {
  offset: number;
  color: string;
  opacity: number;
}

/**
 * A full-screen radial glow for full-screen moments (modals). Centre and radii
 * are fractions of the screen. Sized in points from its own layout: a "100%"
 * SVG inside a Modal on iOS can keep the size it had at the modal's first
 * layout, which left a hard-edged plain strip down the right-hand side.
 */
export function ModalGlow({ id, stops, cx, cy, rx, ry }: { id: string; stops: GlowStop[]; cx: number; cy: number; rx: number; ry: number }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w, h } = size;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((o) => (o.w === width && o.h === height ? o : { w: width, h: height }));
      }}>
      {h > 0 && (
        <Svg width={w} height={h}>
          <Defs>
            <RadialGradient id={id} cx={w * cx} cy={h * cy} rx={w * rx} ry={h * ry} gradientUnits="userSpaceOnUse">
              {stops.map((s) => (
                <Stop key={s.offset} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity} />
              ))}
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}
