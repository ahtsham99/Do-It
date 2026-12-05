import { Button, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { buttonStyle, containerBackground, font, foregroundStyle, lineLimit, padding, strikethrough, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { RemindersWidgetProps, WidgetItem } from './plan';

/** Open reminders, each with a tap to check it off (iOS 17+). Same rules as TodayWidget. */
const RemindersWidget = (props: RemindersWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily;
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#14120F' : '#F8F7F3';
  const text = dark ? '#F3EFE7' : '#1E1C19';
  const muted = dark ? '#A29D94' : '#6F6C66';
  const accent = dark ? '#5FB287' : '#2F4F40';
  const items = props.items ?? [];
  const queue = props.queue ?? [];
  const small = family === 'systemSmall';
  const large = family === 'systemLarge';
  const shown = items.slice(0, large ? 8 : small ? 3 : 4);
  const open = Math.max(0, (props.open ?? 0) - items.filter((it: WidgetItem) => it.done).length);
  const more = open - shown.filter((it: WidgetItem) => !it.done).length;

  const tap = (i: number) => {
    const it = items[i];
    const done = !it.done;
    const next = items.map((x: WidgetItem, j: number) => (j === i ? { ...x, done, count: done ? 1 : 0 } : x));
    return { items: next, queue: [...queue, { k: it.k, id: it.id, day: it.day, done, count: done ? 1 : 0, at: Date.now() }].slice(-200) };
  };

  return (
    <VStack alignment="leading" spacing={large ? 8 : 5} modifiers={[containerBackground(bg, 'widget'), widgetURL('doit:///reminders')]}>
      <HStack>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.title}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{open ? String(open) : ''}</Text>
      </HStack>
      {shown.length === 0 ? <Text modifiers={[font({ size: 13 }), foregroundStyle(muted), lineLimit(3)]}>{props.empty}</Text> : null}
      {shown.map((it: WidgetItem, i: number) => (
        <Button key={it.id} onPress={() => tap(i)} modifiers={[buttonStyle('plain')]}>
          <HStack spacing={7}>
            <Image systemName={it.done ? 'checkmark.circle.fill' : 'circle'} size={small ? 16 : 18} color={accent} />
            <Text modifiers={[font({ size: small ? 13 : 14 }), foregroundStyle(it.done ? muted : text), strikethrough({ isActive: it.done, pattern: 'solid', color: muted }), lineLimit(1)]}>
              {it.title}
            </Text>
            <Spacer />
            {it.sub && !small ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{it.sub}</Text> : null}
          </HStack>
        </Button>
      ))}
      {more > 0 ? (
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), padding({ top: 1 }), lineLimit(1)]}>{(props.moreLabel ?? '').replace('{n}', String(more))}</Text>
      ) : null}
      <Spacer />
    </VStack>
  );
};

const initial: RemindersWidgetProps = { title: 'Reminders', empty: 'Open Do It', moreLabel: '', open: 0, items: [], queue: [] };

export default createWidget('RemindersWidget', RemindersWidget, initial);
