import { AccessoryWidgetBackground, Button, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { buttonStyle, containerBackground, font, foregroundStyle, lineLimit, strikethrough, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { TodayWidgetProps, WidgetItem } from './plan';

/**
 * Today: what's left, with a circle to tick each one off (iOS 17+).
 * Runs in the widget's own runtime: everything it needs is in props and the
 * constants and helpers are declared inside. A tap updates the widget at once
 * and queues the change; the app picks the queue up the next time it opens.
 */
const TodayWidget = (props: TodayWidgetProps, env: WidgetEnvironment) => {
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
  const pick = (list: string[], n: number) => list[Math.max(0, Math.min(n, list.length - 1))] ?? '';
  const headline = pick(props.headlines ?? [], props.left);
  const short = pick(props.leftShort ?? [], props.left);

  // Lock Screen
  if (family === 'accessoryInline') {
    return <Text>{props.streak ? `${short} · ${props.streak}` : short}</Text>;
  }
  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL('doit:///')]}>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text modifiers={[font({ size: props.left ? 22 : 20, weight: 'bold' })]}>{props.left ? String(props.left) : '✓'}</Text>
          <Image systemName="checklist" size={11} />
        </VStack>
      </ZStack>
    );
  }
  if (family === 'accessoryRectangular') {
    const next = items.filter((it: WidgetItem) => !it.done).slice(0, 2);
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL('doit:///')]}>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), lineLimit(1)]}>{headline}</Text>
        {next.map((it: WidgetItem, i: number) => (
          <Text key={i} modifiers={[font({ size: 13 }), lineLimit(1)]}>{`${it.icon ? it.icon + ' ' : '○ '}${it.title}`}</Text>
        ))}
        {next.length === 0 && props.streak ? <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{props.streak}</Text> : null}
      </VStack>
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

  // A tap says what the item should now be, so the app can apply it safely.
  // Ticked rows sink to the bottom; unticked ones go back above the ticked ones.
  const tap = (i: number) => {
    const it = items[i];
    const target = Math.max(1, it.target || 1);
    const count = target > 1 ? (it.count >= target ? 0 : it.count + 1) : it.done ? 0 : 1;
    const done = count >= target;
    const updated = { ...it, done, count, sub: target > 1 ? `${count}/${target}` : it.sub };
    const rest = items.filter((_x: WidgetItem, j: number) => j !== i);
    const firstDone = rest.findIndex((x: WidgetItem) => x.done);
    const next =
      done && !it.done
        ? [...rest, updated]
        : !done && it.done
          ? firstDone < 0
            ? [...rest, updated]
            : [...rest.slice(0, firstDone), updated, ...rest.slice(firstDone)]
          : items.map((x: WidgetItem, j: number) => (j === i ? updated : x));
    const left = props.left + (it.done ? 1 : 0) - (done ? 1 : 0);
    return { items: next, left, queue: [...queue, { k: it.k, id: it.id, day: it.day, done, count, at: Date.now() }].slice(-200) };
  };

  return (
    <VStack alignment="leading" spacing={large ? 7 : 5} modifiers={[containerBackground(bg, 'widget'), widgetURL('doit:///')]}>
      <HStack spacing={4}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(small ? (props.left ? text : accent) : muted), lineLimit(1)]}>{small ? short : props.day}</Text>
        <Spacer />
        {props.streak && !small && pages === 1 ? <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(flame), lineLimit(1)]}>{props.streak}</Text> : null}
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
      {small ? null : (
        <Text modifiers={[font({ size: 21, weight: 'bold', design: 'serif' }), foregroundStyle(props.left ? text : accent), lineLimit(1)]}>{headline}</Text>
      )}
      {shown.length === 0 ? <Text modifiers={[font({ size: 13 }), foregroundStyle(muted), lineLimit(2)]}>{props.empty}</Text> : null}
      {shown.map((it: WidgetItem, n: number) => (
        <Button key={`${it.k}:${it.id}`} onPress={() => tap(start + n)} modifiers={[buttonStyle('plain')]}>
          <HStack spacing={7}>
            <Image systemName={it.done ? 'checkmark.circle.fill' : it.target > 1 ? 'plus.circle' : 'circle'} size={small ? 17 : 18} color={accent} />
            <Text modifiers={[font({ size: small ? 13 : 14 }), foregroundStyle(it.done ? muted : text), strikethrough({ isActive: it.done, pattern: 'solid', color: muted }), lineLimit(1)]}>
              {it.icon ? `${it.icon} ${it.title}` : it.title}
            </Text>
            <Spacer />
            {it.sub && !small ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{it.sub}</Text> : null}
          </HStack>
        </Button>
      ))}
      <Spacer />
    </VStack>
  );
};

const initial: TodayWidgetProps = {
  day: 'Today',
  left: 0,
  headlines: ['Open Do It'],
  leftShort: ['Do It'],
  items: [],
  moreLabel: '',
  empty: '',
  streak: '',
  queue: [],
};

export default createWidget('TodayWidget', TodayWidget, initial);
