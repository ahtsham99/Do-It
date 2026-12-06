import { AccessoryWidgetBackground, Button, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { buttonStyle, containerBackground, font, foregroundStyle, gaugeStyle, lineLimit, strikethrough, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { HabitsWidgetProps, WidgetItem } from './plan';

/** Today's habits, each with a tap to check in (iOS 17+). Same rules as TodayWidget. */
const HabitsWidget = (props: HabitsWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily;
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#14120F' : '#F8F7F3';
  const text = dark ? '#F3EFE7' : '#1E1C19';
  const muted = dark ? '#A29D94' : '#6F6C66';
  const accent = dark ? '#5FB287' : '#2F4F40';
  const flame = dark ? '#E8613C' : '#C8553D';
  const items = props.items ?? [];
  const queue = props.queue ?? [];
  const total = Math.max(props.total ?? 0, items.length);
  const done = items.filter((it: WidgetItem) => it.done).length;

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL('doit:///habits')]}>
        <AccessoryWidgetBackground />
        <Gauge value={total ? done / total : 0} modifiers={[gaugeStyle('circularCapacity')]}>
          <Text modifiers={[font({ size: 15, weight: 'bold' })]}>{`${done}/${total}`}</Text>
        </Gauge>
      </ZStack>
    );
  }

  const small = family === 'systemSmall';
  const large = family === 'systemLarge';
  // Pages of rows: the arrows flip through them without opening the app.
  const per = large ? 8 : 3;
  const pages = Math.max(1, Math.ceil(items.length / per));
  const page = Math.min(Math.max(0, props.page ?? 0), pages - 1);
  const start = page * per;
  const shown = items.slice(start, start + per);
  const flip = (d: number) => ({ page: (page + d + pages) % pages });

  // Ticked habits sink to the bottom; unticked ones go back above the ticked ones.
  const tap = (i: number) => {
    const it = items[i];
    const target = Math.max(1, it.target || 1);
    const count = target > 1 ? (it.count >= target ? 0 : it.count + 1) : it.done ? 0 : 1;
    const nowDone = count >= target;
    const updated = { ...it, done: nowDone, count, sub: target > 1 ? `${count}/${target}` : it.sub };
    const rest = items.filter((_x: WidgetItem, j: number) => j !== i);
    const firstDone = rest.findIndex((x: WidgetItem) => x.done);
    const next =
      nowDone && !it.done
        ? [...rest, updated]
        : !nowDone && it.done
          ? firstDone < 0
            ? [...rest, updated]
            : [...rest.slice(0, firstDone), updated, ...rest.slice(firstDone)]
          : items.map((x: WidgetItem, j: number) => (j === i ? updated : x));
    return { items: next, queue: [...queue, { k: it.k, id: it.id, day: it.day, done: nowDone, count, at: Date.now() }].slice(-200) };
  };

  return (
    <VStack alignment="leading" spacing={large ? 8 : 5} modifiers={[containerBackground(bg, 'widget'), widgetURL('doit:///habits')]}>
      <HStack spacing={4}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.title}</Text>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(total && done === total ? accent : muted), lineLimit(1)]}>{total ? `${done}/${total}` : ''}</Text>
        <Spacer />
        {pages > 1 ? (
          <Button onPress={() => flip(-1)} modifiers={[buttonStyle('plain')]}>
            <Image systemName="chevron.up.circle.fill" size={20} color={muted} />
          </Button>
        ) : null}
        {pages > 1 ? <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(muted)]}>{`${page + 1}/${pages}`}</Text> : null}
        {pages > 1 ? (
          <Button onPress={() => flip(1)} modifiers={[buttonStyle('plain')]}>
            <Image systemName="chevron.down.circle.fill" size={20} color={muted} />
          </Button>
        ) : null}
      </HStack>
      {props.streak && !small ? <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(flame), lineLimit(1)]}>{props.streak}</Text> : null}
      {shown.length === 0 ? <Text modifiers={[font({ size: 13 }), foregroundStyle(muted), lineLimit(3)]}>{props.empty}</Text> : null}
      {shown.map((it: WidgetItem, n: number) => (
        <Button key={it.id} onPress={() => tap(start + n)} modifiers={[buttonStyle('plain')]}>
          <HStack spacing={7}>
            <Image systemName={it.done ? 'checkmark.circle.fill' : it.target > 1 ? 'plus.circle' : 'circle'} size={small ? 17 : 18} color={accent} />
            <Text modifiers={[font({ size: small ? 13 : 14 }), foregroundStyle(it.done ? muted : text), strikethrough({ isActive: it.done, pattern: 'solid', color: muted }), lineLimit(1)]}>
              {it.icon ? `${it.icon} ${it.title}` : it.title}
            </Text>
            <Spacer />
            {it.sub ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{it.sub}</Text> : null}
          </HStack>
        </Button>
      ))}
      <Spacer />
    </VStack>
  );
};

const initial: HabitsWidgetProps = { title: 'Habits', empty: 'Open Do It', items: [], total: 0, streak: '', queue: [] };

export default createWidget('HabitsWidget', HabitsWidget, initial);
