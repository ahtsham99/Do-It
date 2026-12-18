import { HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, frame, lineLimit, monospacedDigit, multilineTextAlignment, padding, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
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
  // The app's colours and font come in props.theme (see theme.ts); the
  // fallback is the app's original look, for before the app has run.
  const T = props.theme;
  const dark = T && T.mode !== 'system' ? T.mode === 'dark' : env.colorScheme === 'dark';
  const P = T
    ? dark
      ? T.dark
      : T.light
    : dark
      ? { bg: '#141414', card: '#1F1F1F', text: '#F4F3EE', muted: '#F4F3EE9E', faint: '#F4F3EE29', accent: '#287A53', onAccent: '#FFFFFF', flame: '#FF8A5C' }
      : { bg: '#F8F7F3', card: '#FFFFFF', text: '#1E1C19', muted: '#6F6C66', faint: '#E5E3DB', accent: '#2F4F40', onAccent: '#FFFFFF', flame: '#C8553D' };
  const family_ = T ? T.font || undefined : 'Inter';
  const f = (size: number, weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy') => font({ family: family_, size, weight });
  const bg = P.bg;
  const text = P.text;
  const muted = P.muted;
  const accent = P.accent;
  const chip = P.card;
  const running = props.status === 'running' && props.endsAt > Date.now();
  const start = (m: number) => `doit:///focus?widgetStart=${m}`;
  const tapUrl = props.status === 'idle' ? start(props.defaultMinutes) : 'doit:///focus';
  const timer = running ? { lower: new Date(props.startedAt || Date.now()), upper: new Date(props.endsAt) } : null;

  if (family === 'accessoryCircular') {
    return (
      <VStack spacing={2} modifiers={[widgetURL(tapUrl)]}>
        <Image systemName={timer ? 'timer' : 'play.fill'} size={timer ? 14 : 16} />
        {timer ? (
          <Text timerInterval={timer} countsDown={!props.countsUp} modifiers={[f(15, 'bold'), monospacedDigit(), multilineTextAlignment('center'), frame({ width: 56 })]} />
        ) : (
          <Text modifiers={[f(20, 'bold')]}>{String(props.defaultMinutes)}</Text>
        )}
      </VStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(tapUrl)]}>
        <Text modifiers={[f(14, 'semibold'), lineLimit(1)]}>{props.label || props.title}</Text>
        {timer ? (
          <Text timerInterval={timer} countsDown={!props.countsUp} modifiers={[f(20, 'bold'), monospacedDigit()]} />
        ) : (
          <Text modifiers={[f(13), lineLimit(1)]}>{props.pausedLabel || props.tapToStart}</Text>
        )}
      </VStack>
    );
  }

  const small = family === 'systemSmall';
  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL(tapUrl)]}>
      <HStack spacing={6}>
        <Text modifiers={[f(small ? 15 : 17, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.title}</Text>
        <Spacer />
        <Image systemName={running ? 'timer' : 'play.circle.fill'} size={small ? 26 : 28} color={accent} />
      </HStack>
      {props.label ? <Text modifiers={[f(14, 'semibold'), foregroundStyle(muted), lineLimit(1)]}>{props.label}</Text> : null}
      <Spacer />
      {timer ? (
        <Text timerInterval={timer} countsDown={!props.countsUp} modifiers={[f(small ? 38 : 44, 'bold'), monospacedDigit(), foregroundStyle(accent)]} />
      ) : props.pausedLabel ? (
        <Text modifiers={[f(18, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.pausedLabel}</Text>
      ) : small ? (
        <VStack alignment="leading" spacing={0}>
          <Text modifiers={[f(46, 'bold'), foregroundStyle(accent)]}>{String(props.defaultMinutes)}</Text>
          <Text modifiers={[f(12, 'medium'), foregroundStyle(muted), lineLimit(2)]}>{props.tapToStart}</Text>
        </VStack>
      ) : (
        <HStack spacing={8}>
          {props.presets.map((p: { minutes: number; label: string }) => (
            <Link key={String(p.minutes)} destination={start(p.minutes)}>
              <Text
                modifiers={[
                  f(16, 'bold'),
                  foregroundStyle(p.minutes === props.defaultMinutes ? P.onAccent : accent),
                  padding({ horizontal: 16, vertical: 11 }),
                  background(p.minutes === props.defaultMinutes ? accent : chip, shapes.capsule()),
                ]}
              >
                {p.label}
              </Text>
            </Link>
          ))}
        </HStack>
      )}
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
