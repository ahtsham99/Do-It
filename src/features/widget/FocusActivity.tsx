import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  background,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  progressViewStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

import type { FocusActivityProps } from './focusActivity';

/**
 * The focus timer on the Lock Screen and in the Dynamic Island, like the
 * iPhone's Clock timer: what you're focusing on on the left, a big clock on
 * the right, and a bar that empties as the time runs out. iOS draws the clock
 * (a timer text), so it ticks every second without the app. Tapping the card
 * opens the Focus page, where pause and stop are.
 */
const FocusActivity = (props: FocusActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  const fg = '#FFFFFF';
  const soft = '#FFFFFFB3';
  const ring = props.ring;
  const now = Date.now();
  const paused = props.status === 'paused';
  const stopwatch = props.kind === 'stopwatch';
  // A timer that ran out before the app was opened again: say so, don't sit at 0:00.
  const over = !paused && !stopwatch && now >= props.to;
  const span = { lower: new Date(props.from), upper: new Date(props.to) };
  // The clock's width: iOS sizes a timer text for its longest value.
  const long = (stopwatch ? props.to - props.from : props.to - now) >= 3600000;

  const clock = (size: number, color: string, width?: number, weight: 'light' | 'semibold' = 'light') =>
    paused ? (
      <Text modifiers={[font({ size, weight }), monospacedDigit(), foregroundStyle(color), ...(width ? [frame({ width, alignment: 'trailing' })] : [])]}>{props.shown}</Text>
    ) : (
      <Text
        timerInterval={span}
        countsDown={!stopwatch}
        modifiers={[font({ size, weight }), monospacedDigit(), foregroundStyle(color), multilineTextAlignment('trailing'), ...(width ? [frame({ width, alignment: 'trailing' })] : [])]}
      />
    );

  // The bar empties as the time runs out (a stopwatch has no end, so no bar).
  const bar = stopwatch ? null : paused ? (
    <ProgressView value={props.progress} modifiers={[progressViewStyle('linear'), tint(ring)]} />
  ) : (
    <ProgressView timerInterval={span} countsDown modifiers={[progressViewStyle('linear'), tint(ring)]} />
  );

  const badge = (size: number) => (
    <Image systemName={(over ? 'checkmark.circle.fill' : paused ? 'pause.circle.fill' : props.icon) as 'timer'} size={size} color={ring} />
  );

  const banner = over ? (
    <HStack spacing={12} modifiers={[padding({ all: 18 }), background({ type: 'linearGradient', colors: props.bg, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.8, y: 1 } }), activityBackgroundTint(props.bg[1])]}>
      {badge(34)}
      <VStack alignment="leading" spacing={3}>
        <Text modifiers={[font({ size: 18, weight: 'bold' }), foregroundStyle(fg), lineLimit(1)]}>{props.doneTitle}</Text>
        <Text modifiers={[font({ size: 14 }), foregroundStyle(soft), lineLimit(2)]}>{props.doneLine}</Text>
      </VStack>
      <Spacer />
    </HStack>
  ) : (
    <VStack alignment="leading" spacing={12} modifiers={[padding({ horizontal: 18, vertical: 16 }), background({ type: 'linearGradient', colors: props.bg, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.8, y: 1 } }), activityBackgroundTint(props.bg[1])]}>
      <HStack alignment="center" spacing={10}>
        <VStack alignment="leading" spacing={4}>
          <HStack spacing={5}>
            {badge(13)}
            <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(ring), lineLimit(1)]}>{props.title}</Text>
          </HStack>
          <Text modifiers={[font({ size: 18, weight: 'semibold' }), foregroundStyle(fg), lineLimit(1)]}>{props.label}</Text>
          {props.round ? <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1)]}>{props.round}</Text> : null}
        </VStack>
        <Spacer />
        {clock(48, paused ? soft : fg, long ? 170 : 130)}
      </HStack>
      {bar}
    </VStack>
  );

  return {
    banner,
    compactLeading: badge(16),
    compactTrailing: over ? (
      <Image systemName="checkmark" size={14} color={ring} />
    ) : (
      clock(15, ring, long ? 64 : 48, 'semibold')
    ),
    minimal: badge(16),
    expandedLeading: (
      <VStack alignment="leading" spacing={4} modifiers={[padding({ leading: 4, top: 4 })]}>
        <HStack spacing={5}>
          {badge(15)}
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(ring), lineLimit(1)]}>{over ? props.doneTitle : props.title}</Text>
        </HStack>
        <Text modifiers={[font({ size: 16, weight: 'semibold' }), foregroundStyle(fg), lineLimit(1)]}>{props.label}</Text>
      </VStack>
    ),
    expandedTrailing: over ? null : <VStack modifiers={[padding({ trailing: 4, top: 4 })]}>{clock(34, paused ? soft : ring, long ? 130 : 100, 'semibold')}</VStack>,
    expandedBottom: (
      <VStack alignment="leading" spacing={6} modifiers={[padding({ horizontal: 4, bottom: 4 })]}>
        {props.round ? <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1)]}>{props.round}</Text> : null}
        {over ? <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1)]}>{props.doneLine}</Text> : bar}
      </VStack>
    ),
  };
};

export default createLiveActivity('FocusActivity', FocusActivity);
