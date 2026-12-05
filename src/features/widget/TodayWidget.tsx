import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, lineLimit, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { TodayWidgetProps } from './plan';

/**
 * Home-screen widget: what's left today. Runs in the widget's own runtime, so
 * everything it needs is in props and the constants are declared inside.
 */
const TodayWidget = (props: TodayWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#14120F' : '#F8F7F3';
  const text = dark ? '#F3EFE7' : '#1E1C19';
  const muted = dark ? '#A29D94' : '#6F6C66';
  const accent = dark ? '#5FB287' : '#2F4F40';
  const flame = dark ? '#E8613C' : '#C8553D';
  const small = env.widgetFamily === 'systemSmall';
  const items = small ? props.items.slice(0, 2) : props.items;

  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(bg, 'widget'), widgetURL('doit:///')]}>
      <HStack>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.day}</Text>
        <Spacer />
        {props.streak ? <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(flame), lineLimit(1)]}>{props.streak}</Text> : null}
      </HStack>
      <Text modifiers={[font({ size: small ? 20 : 22, weight: 'bold', design: 'serif' }), foregroundStyle(props.left ? text : accent), lineLimit(1)]}>{props.headline}</Text>
      {items.length === 0 && props.left === 0 ? <Text modifiers={[font({ size: 13 }), foregroundStyle(muted), lineLimit(2)]}>{props.empty}</Text> : null}
      {items.map((it, i) => (
        <HStack key={i} spacing={6}>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(accent)]}>○</Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(text), lineLimit(1)]}>{it.title}</Text>
          <Spacer />
          {it.time && !small ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{it.time}</Text> : null}
        </HStack>
      ))}
      {props.more ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), padding({ top: 2 }), lineLimit(1)]}>{props.more}</Text> : null}
      <Spacer />
    </VStack>
  );
};

const initial: TodayWidgetProps = {
  day: 'Today',
  left: 0,
  headline: 'Open Do It',
  items: [],
  more: '',
  empty: '',
  streak: '',
};

export default createWidget('TodayWidget', TodayWidget, initial);
