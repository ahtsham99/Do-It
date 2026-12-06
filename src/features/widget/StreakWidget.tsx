import { AccessoryWidgetBackground, Circle, HStack, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, opacity, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { StreakWidgetProps } from './plan';

/** Your streak, best streak and this week. Turns over at midnight on its own. */
const StreakWidget = (props: StreakWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily;
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#14120F' : '#F8F7F3';
  const muted = dark ? '#A29D94' : '#6F6C66';
  const flame = dark ? '#E8613C' : '#C8553D';
  const missed = dark ? '#2E2A26' : '#E6E3DC';
  const url = 'doit:///streaks';
  const week = props.week ?? [];

  if (family === 'accessoryInline') {
    return <Text>{`🔥 ${props.line}`}</Text>;
  }
  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(url)]}>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text modifiers={[font({ size: 13 })]}>🔥</Text>
          <Text modifiers={[font({ size: 20, weight: 'bold' }), lineLimit(1)]}>{String(props.streak)}</Text>
        </VStack>
      </ZStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(url)]}>
        <Text modifiers={[font({ size: 20, weight: 'bold' }), lineLimit(1)]}>{`🔥 ${props.streak} ${props.unit}`}</Text>
        {props.best ? <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{props.best}</Text> : null}
      </VStack>
    );
  }

  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[containerBackground(bg, 'widget'), widgetURL(url)]}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.title}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 24 })]}>🔥</Text>
        <Text modifiers={[font({ size: 44, weight: 'bold', design: 'serif' }), foregroundStyle(flame), lineLimit(1)]}>{String(props.streak)}</Text>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{props.unit}</Text>
        {props.best ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{props.best}</Text> : null}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={8} modifiers={[containerBackground(bg, 'widget'), widgetURL(url)]}>
      <HStack>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.title}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{props.best}</Text>
      </HStack>
      <HStack spacing={8}>
        <Text modifiers={[font({ size: 24 })]}>🔥</Text>
        <Text modifiers={[font({ size: 40, weight: 'bold', design: 'serif' }), foregroundStyle(flame), lineLimit(1)]}>{String(props.streak)}</Text>
        <Text modifiers={[font({ size: 14 }), foregroundStyle(muted), lineLimit(1)]}>{props.unit}</Text>
        <Spacer />
      </HStack>
      <HStack>
        {week.flatMap((d: StreakWidgetProps['week'][number], i: number) => [
          i > 0 ? <Spacer key={`s${i}`} /> : null,
          <ZStack key={`d${i}`}>
            <Circle modifiers={[frame({ width: 26, height: 26 }), foregroundStyle(d.state === 0 ? missed : flame), opacity(d.state === -1 ? (d.today ? 0.28 : 0.12) : 1)]} />
            <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(d.state === 1 ? '#FFFFFF' : muted)]}>{d.letter}</Text>
          </ZStack>,
        ])}
      </HStack>
      <Spacer />
    </VStack>
  );
};

const initial: StreakWidgetProps = { title: 'Streak', streak: 0, best: '', unit: 'day streak', line: 'Open Do It', week: [] };

export default createWidget('StreakWidget', StreakWidget, initial);
