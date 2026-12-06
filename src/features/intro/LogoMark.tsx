import { Animated } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

/** The Do It mark, on the same 1024 grid and geometry as scripts/generate-icons.py. */
export const LOGO_BG = '#24453A';
export const LOGO_SUN = '#EF8A3B';
const TICK_COLOR = '#FFF6E8';
const SUN = { cx: 500, cy: 360, r: 210 };
/** The sun starts fully below the bottom step's base (y 830), where it is clipped away. */
const SUN_START_CY = 830 + SUN.r + 10;
const TICK_PATH = 'M388 348 L452 412 L568 280';
/** Length of the tick stroke, for drawing it with a dash offset. */
const TICK_LENGTH = 267;
const STEPS = [
  { d: 'M540 416 A56 56 0 0 1 596 360 H774 A56 56 0 0 1 830 416 V740 A90 90 0 0 1 740 830 H540 Z', fill: '#B9DDA6' },
  { d: 'M370 576 A56 56 0 0 1 426 520 H830 V740 A90 90 0 0 1 740 830 H370 Z', fill: '#86BE7D' },
  { d: 'M194 736 A56 56 0 0 1 250 680 H830 V740 A90 90 0 0 1 740 830 H250 A56 56 0 0 1 194 774 Z', fill: '#5A9A63' },
];

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The app icon as a rounded tile. `rise` runs 0 → 1 as the sun comes up from
 * behind the steps; then `draw` runs 0 → 1 as the tick draws itself. Leave both out
 * for the finished mark.
 */
export function LogoMark({ size, rise, draw }: { size: number; rise?: Animated.Value; draw?: Animated.Value }) {
  const sunY = rise ? rise.interpolate({ inputRange: [0, 1], outputRange: [SUN_START_CY, SUN.cy] }) : SUN.cy;
  const offset = draw ? draw.interpolate({ inputRange: [0, 1], outputRange: [TICK_LENGTH + 40, 0] }) : 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Defs>
        <ClipPath id="doit-sky">
          <Rect x={0} y={0} width={1024} height={830} />
        </ClipPath>
      </Defs>
      <Rect x={0} y={0} width={1024} height={1024} rx={230} fill={LOGO_BG} />
      <G clipPath="url(#doit-sky)">
        <AnimatedCircle cx={SUN.cx} cy={sunY} r={SUN.r} fill={LOGO_SUN} />
      </G>
      {/* Draw the tick only once the sun is up: until then the dash hides it. */}
      <AnimatedPath
        d={TICK_PATH}
        stroke={TICK_COLOR}
        strokeWidth={58}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={`${TICK_LENGTH} ${TICK_LENGTH * 2}`}
        strokeDashoffset={offset}
      />
      {STEPS.map((s) => (
        <Path key={s.fill} d={s.d} fill={s.fill} />
      ))}
    </Svg>
  );
}
