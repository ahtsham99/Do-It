import { AccessoryWidgetBackground, HStack, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, frame, lineLimit, monospacedDigit, padding, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { FocusWidgetProps } from './plan';

/**
 * Focus: start a session in one tap (opens the app, which runs the timer),
 * and a live countdown while one is running. Small widgets can only be one
 * link, so the small size starts your usual length.
 */
const FocusWidget = (props: FocusWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily;
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#14120F' : '#F8F7F3';
  const text = dark ? '#F3EFE7' : '#1E1C19';
  const muted = dark ? '#A29D94' : '#6F6C66';
  const accent = dark ? '#5FB287' : '#2F4F40';
  const chip = dark ? '#24211D' : '#ECEAE3';
  const running = props.status === 'running' && props.endsAt > Date.now();
  const start = (m: number) => `doit:///focus?widgetStart=${m}`;
  const tapUrl = props.status === 'idle' ? start(props.defaultMinutes) : 'doit:///focus';
  const timer = running ? { lower: new Date(props.startedAt || Date.now()), upper: new Date(props.endsAt) } : null;

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(tapUrl)]}>
        <AccessoryWidgetBackground />
        {timer ? (
          <Text timerInterval={timer} countsDown={!props.countsUp} modifiers={[font({ size: 13, weight: 'semibold' }), monospacedDigit(), frame({ width: 50 })]} />
        ) : (
          <Text modifiers={[font({ size: 13, weight: 'semibold' })]}>{String(props.defaultMinutes)}</Text>
        )}
      </ZStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(tapUrl)]}>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), lineLimit(1)]}>{props.label || props.title}</Text>
        {timer ? (
          <Text timerInterval={timer} countsDown={!props.countsUp} modifiers={[font({ size: 20, weight: 'bold' }), monospacedDigit()]} />
        ) : (
          <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{props.pausedLabel || props.tapToStart}</Text>
        )}
      </VStack>
    );
  }

  const small = family === 'systemSmall';
  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(bg, 'widget'), widgetURL(tapUrl)]}>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.title}</Text>
      {props.label ? <Text modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle(text), lineLimit(1)]}>{props.label}</Text> : null}
      {timer ? (
        <Text timerInterval={timer} countsDown={!props.countsUp} modifiers={[font({ size: small ? 32 : 36, weight: 'bold', design: 'rounded' }), monospacedDigit(), foregroundStyle(accent)]} />
      ) : props.pausedLabel ? (
        <Text modifiers={[font({ size: 16, weight: 'semibold' }), foregroundStyle(text), lineLimit(1)]}>{props.pausedLabel}</Text>
      ) : small ? (
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 34, weight: 'bold', design: 'rounded' }), foregroundStyle(accent)]}>{String(props.defaultMinutes)}</Text>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(2)]}>{props.tapToStart}</Text>
        </VStack>
      ) : (
        <HStack spacing={8}>
          {props.presets.map((p: { minutes: number; label: string }) => (
            <Link key={String(p.minutes)} destination={start(p.minutes)}>
              <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(accent), padding({ horizontal: 12, vertical: 8 }), background(chip, shapes.capsule())]}>{p.label}</Text>
            </Link>
          ))}
        </HStack>
      )}
      <Spacer />
    </VStack>
  );
};

const initial: FocusWidgetProps = {
  status: 'idle',
  endsAt: 0,
  startedAt: 0,
  title: 'Focus',
  label: '',
  pausedLabel: '',
  presets: [],
  defaultMinutes: 25,
  tapToStart: 'Open Do It',
};

export default createWidget('FocusWidget', FocusWidget, initial);
