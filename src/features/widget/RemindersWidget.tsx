import { Button, HStack, Image, Link, Rectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { buttonStyle, containerBackground, font, foregroundStyle, frame, lineLimit, strikethrough, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { RemindersWidgetProps, WidgetItem } from './plan';

/**
 * Open reminders, each with a tap to check it off (iOS 17+), and empty lines
 * underneath: tapping one opens a new reminder with the keyboard already up.
 * (iPhone widgets can't take typing themselves.) Same rules as TodayWidget.
 */
const RemindersWidget = (props: RemindersWidgetProps, env: WidgetEnvironment) => {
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
  const rule = P.faint;
  const accent = P.accent;
  const add = 'doit:///reminder?quick=1';
  const items = props.items ?? [];
  const queue = props.queue ?? [];
  const small = family === 'systemSmall';
  const large = family === 'systemLarge';
  const open = items.filter((it: WidgetItem) => !it.done).length + Math.max(0, (props.open ?? 0) - items.length);

  // Lock Screen: one tap opens a new reminder with the keyboard up.
  if (family === 'accessoryCircular') {
    return (
      <VStack spacing={2} modifiers={[widgetURL(add)]}>
        <Image systemName="bell" size={22} />
        <Text modifiers={[f(11, 'semibold'), lineLimit(1)]}>{props.short || props.newLabel}</Text>
      </VStack>
    );
  }
  if (family === 'accessoryRectangular') {
    const next = items.find((it: WidgetItem) => !it.done);
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(add)]}>
        <HStack spacing={5}>
          <Image systemName="bell" size={15} />
          <Text modifiers={[f(15, 'semibold'), lineLimit(1)]}>{props.newLabel || props.title}</Text>
        </HStack>
        {next ? <Text modifiers={[f(13), lineLimit(1)]}>{next.sub ? `${next.sub} · ${next.title}` : next.title}</Text> : null}
      </VStack>
    );
  }

  // Pages of rows: the arrows flip through them without opening the app.
  const per = large ? 8 : 3;
  const pages = Math.max(1, Math.ceil(items.length / per));
  const page = Math.min(Math.max(0, props.page ?? 0), pages - 1);
  const start = page * per;
  const shown = items.slice(start, start + per);
  const blanks = Array.from({ length: Math.max(0, per - shown.length) }, (_x: unknown, n: number) => n);
  const flip = (d: number) => ({ page: (page + d + pages) % pages });

  // Ticked reminders sink to the bottom; unticked ones go back above the ticked ones.
  const tap = (i: number) => {
    const it = items[i];
    const done = !it.done;
    const updated = { ...it, done, count: done ? 1 : 0 };
    const rest = items.filter((_x: WidgetItem, j: number) => j !== i);
    const firstDone = rest.findIndex((x: WidgetItem) => x.done);
    const next = done ? [...rest, updated] : firstDone < 0 ? [...rest, updated] : [...rest.slice(0, firstDone), updated, ...rest.slice(firstDone)];
    return { items: next, queue: [...queue, { k: it.k, id: it.id, day: it.day, done, count: done ? 1 : 0, at: Date.now() }].slice(-200) };
  };

  // Small widgets can only open one link, so the whole widget is "new reminder".
  const blankLine = (
    <HStack spacing={7}>
      <Image systemName="circle.dashed" size={small ? 17 : 18} color={rule} />
      <VStack spacing={0}>
        <Spacer />
        <Rectangle modifiers={[frame({ height: 1 }), foregroundStyle(rule)]} />
      </VStack>
    </HStack>
  );

  return (
    <VStack alignment="leading" spacing={large ? 8 : 5} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL(add)]}>
      <HStack spacing={4}>
        <Text modifiers={[f(small ? 13 : 17, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.title}</Text>
        <Text modifiers={[f(small ? 13 : 17, 'bold'), foregroundStyle(accent), lineLimit(1)]}>{open ? String(open) : ''}</Text>
        <Spacer />
        {pages > 1 ? (
          <Button onPress={() => flip(-1)} modifiers={[buttonStyle('plain')]}>
            <Image systemName="chevron.up.circle.fill" size={small ? 19 : 21} color={accent} />
          </Button>
        ) : null}
        {pages > 1 && !small ? <Text modifiers={[f(11, 'semibold'), foregroundStyle(muted)]}>{`${page + 1}/${pages}`}</Text> : null}
        {pages > 1 ? (
          <Button onPress={() => flip(1)} modifiers={[buttonStyle('plain')]}>
            <Image systemName="chevron.down.circle.fill" size={small ? 19 : 21} color={accent} />
          </Button>
        ) : null}
        {small ? null : (
          <Link destination={add}>
            <Image systemName="plus.circle.fill" size={24} color={accent} />
          </Link>
        )}
      </HStack>
      {shown.map((it: WidgetItem, n: number) => (
        <Button key={it.id} onPress={() => tap(start + n)} modifiers={[buttonStyle('plain')]}>
          <HStack spacing={7}>
            <Image systemName={it.done ? 'checkmark.circle.fill' : 'circle'} size={small ? 17 : 19} color={accent} />
            <Text modifiers={[f(small ? 13 : 14, 'medium'), foregroundStyle(it.done ? muted : text), strikethrough({ isActive: it.done, pattern: 'solid', color: muted }), lineLimit(1)]}>
              {it.title}
            </Text>
            <Spacer />
            {it.sub && !small ? <Text modifiers={[f(12), foregroundStyle(muted), lineLimit(1)]}>{it.sub}</Text> : null}
          </HStack>
        </Button>
      ))}
      {blanks.map((n: number) =>
        small ? (
          <VStack key={`blank${n}`}>{blankLine}</VStack>
        ) : (
          <Link key={`blank${n}`} destination={add}>
            {blankLine}
          </Link>
        )
      )}
      <Spacer />
    </VStack>
  );
};

const initial: RemindersWidgetProps = { title: 'Reminders', empty: 'Open Do It', moreLabel: '', open: 0, newLabel: 'New reminder', short: 'Reminder', items: [], queue: [] };

export default createWidget('RemindersWidget', RemindersWidget, initial);
