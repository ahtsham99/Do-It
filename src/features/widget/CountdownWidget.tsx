import { AccessoryWidgetBackground, HStack, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, lineLimit, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { CountdownWidgetProps } from './plan';

/** Days left to your next countdowns. Turns over at midnight on its own. */
const CountdownWidget = (props: CountdownWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily;
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#14120F' : '#F8F7F3';
  const text = dark ? '#F3EFE7' : '#1E1C19';
  const muted = dark ? '#A29D94' : '#6F6C66';
  const items = props.items ?? [];
  const first = items[0];
  const url = 'doit:///countdowns';

  if (family === 'accessoryInline') {
    return <Text>{first ? `${first.icon} ${first.title} · ${first.big} ${first.small}` : props.empty}</Text>;
  }
  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(url)]}>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text modifiers={[font({ size: 12 })]}>{first ? first.icon : '⏳'}</Text>
          <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(1)]}>{first ? first.big : '–'}</Text>
        </VStack>
      </ZStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(url)]}>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), lineLimit(1)]}>{first ? `${first.icon} ${first.title}` : props.empty}</Text>
        {first ? <Text modifiers={[font({ size: 20, weight: 'bold' }), lineLimit(1)]}>{`${first.big} ${first.small}`}</Text> : null}
      </VStack>
    );
  }

  if (family === 'systemSmall' || !first) {
    return (
      <VStack alignment="leading" spacing={4} modifiers={[containerBackground(bg, 'widget'), widgetURL(url)]}>
        <Text modifiers={[font({ size: 22 })]}>{first ? first.icon : '⏳'}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 40, weight: 'bold', design: 'serif' }), foregroundStyle(first ? first.color : muted), lineLimit(1)]}>{first ? first.big : ''}</Text>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{first ? first.small : ''}</Text>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle(text), lineLimit(2)]}>{first ? first.title : props.empty}</Text>
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={8} modifiers={[containerBackground(bg, 'widget'), widgetURL(url)]}>
      {items.map((c: CountdownWidgetProps['items'][number], i: number) => (
        <HStack key={i} spacing={10}>
          <Text modifiers={[font({ size: 20 })]}>{c.icon}</Text>
          <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(text), lineLimit(1)]}>{c.title}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 22, weight: 'bold', design: 'serif' }), foregroundStyle(c.color)]}>{c.big}</Text>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{c.small}</Text>
        </HStack>
      ))}
      <Spacer />
    </VStack>
  );
};

const initial: CountdownWidgetProps = { items: [], empty: 'Open Do It' };

export default createWidget('CountdownWidget', CountdownWidget, initial);
