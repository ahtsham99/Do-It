import { Animated } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

/** The Do It mark, on the same 1024 grid and geometry as scripts/generate-icons.py. */
export const LOGO_ORANGE = '#E8613C';
export const TICK_PATH = 'M318.5 520.6 L460.4 658.2 L727 374.4';
/** Length of the tick stroke, for drawing it with a dash offset. */
export const TICK_LENGTH = 588;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** `draw` runs 0 → 1 as the tick draws itself; leave it out for a finished mark. */
export function LogoMark({ size, draw }: { size: number; draw?: Animated.Value }) {
  const offset = draw ? draw.interpolate({ inputRange: [0, 1], outputRange: [TICK_LENGTH + 60, 0] }) : 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Circle cx={512} cy={512} r={430} fill={LOGO_ORANGE} />
      <AnimatedPath
        d={TICK_PATH}
        stroke="#FFFFFF"
        strokeWidth={86}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={`${TICK_LENGTH} ${TICK_LENGTH * 2}`}
        strokeDashoffset={offset}
      />
    </Svg>
  );
}
