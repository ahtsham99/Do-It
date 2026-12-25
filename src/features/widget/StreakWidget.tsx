import { Circle, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, opacity, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { StreakWidgetProps } from './plan';

/** Your streak, best streak and this week. Turns over at midnight on its own. */
const StreakWidget = (props: StreakWidgetProps, env: WidgetEnvironment) => {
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
  const muted = P.muted;
  const flame = P.flame;
  const missed = P.faint;
  const text = P.text;
  const accent = P.accent;
  const url = 'doit:///streaks';
  const week = props.week ?? [];

  if (family === 'accessoryInline') {
    return (
      <HStack spacing={4}>
        <Image systemName="flame.fill" size={13} />
        <Text>{props.line}</Text>
      </HStack>
    );
  }
  if (family === 'accessoryCircular') {
    return (
      <VStack spacing={1} modifiers={[widgetURL(url)]}>
        <Image systemName="flame.fill" size={18} />
        <Text modifiers={[f(24, 'bold'), lineLimit(1)]}>{String(props.streak)}</Text>
      </VStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={3} modifiers={[widgetURL(url)]}>
        <HStack spacing={4}>
          <Image systemName="flame.fill" size={14} />
          <Text modifiers={[f(15, 'bold'), lineLimit(1)]}>{`${props.streak} ${props.unit}`}</Text>
        </HStack>
        {week.length ? (
          <HStack spacing={5}>
            {week.map((d: StreakWidgetProps['week'][number], i: number) => (
              <Image
                key={`w${i}`}
                systemName={d.state === 1 ? 'circle.fill' : d.today ? 'circle.circle' : 'circle'}
                size={12}
                modifiers={[opacity(d.state === 0 && !d.today ? 0.5 : 1)]}
              />
            ))}
          </HStack>
        ) : null}
        {props.best ? <Text modifiers={[f(11), lineLimit(1), opacity(0.8)]}>{props.best}</Text> : null}
      </VStack>
    );
  }

  // This week: days you showed up are filled in the app colour.
  const dots = (size: number, letters: boolean) => (
    <HStack spacing={0}>
      {week.flatMap((d: StreakWidgetProps['week'][number], i: number) => [
        i > 0 ? <Spacer key={`s${i}`} /> : null,
        <ZStack key={`d${i}`}>
          <Circle modifiers={[frame({ width: size, height: size }), foregroundStyle(d.state === 1 ? accent : missed), opacity(d.state === -1 && !d.today ? 0.5 : 1)]} />
          {letters ? <Text modifiers={[f(11, 'bold'), foregroundStyle(d.state === 1 ? P.onAccent : d.today ? text : muted)]}>{d.letter}</Text> : null}
        </ZStack>,
      ])}
    </HStack>
  );

  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL(url)]}>
        <HStack spacing={4}>
          <Text modifiers={[f(15, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.title}</Text>
          <Spacer />
          <Text modifiers={[f(20)]}>🔥</Text>
        </HStack>
        <Spacer />
        <Text modifiers={[f(48, 'bold'), foregroundStyle(flame), lineLimit(1)]}>{String(props.streak)}</Text>
        <Text modifiers={[f(12, 'semibold'), foregroundStyle(muted), lineLimit(1)]}>{props.unit}</Text>
        <Spacer />
        {dots(13, false)}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL(url)]}>
      <HStack>
        <Text modifiers={[f(17, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.title}</Text>
        <Spacer />
        <Text modifiers={[f(12, 'semibold'), foregroundStyle(muted), lineLimit(1)]}>{props.best}</Text>
      </HStack>
      <HStack spacing={8}>
        <Text modifiers={[f(26)]}>🔥</Text>
        <Text modifiers={[f(42, 'bold'), foregroundStyle(flame), lineLimit(1)]}>{String(props.streak)}</Text>
        <Text modifiers={[f(14, 'semibold'), foregroundStyle(muted), lineLimit(1)]}>{props.unit}</Text>
        <Spacer />
      </HStack>
      <Spacer />
      {dots(28, true)}
    </VStack>
  );
};

const initial: StreakWidgetProps = { title: 'Streak', streak: 0, best: '', unit: 'day streak', line: 'Open Do It', week: [] };

export default createWidget('StreakWidget', StreakWidget, initial);
