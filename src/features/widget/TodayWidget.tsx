import { Button, Capsule, Gauge, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { buttonStyle, containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, opacity, resizable, strikethrough, widgetAccentedRenderingMode, widgetURL } from '@expo/ui/swift-ui/modifiers';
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
  const flame = P.flame;
  const items = props.items ?? [];
  const queue = props.queue ?? [];
  const pick = (list: string[], n: number) => list[Math.max(0, Math.min(n, list.length - 1))] ?? '';
  const headline = pick(props.headlines ?? [], props.left);
  const short = pick(props.leftShort ?? [], props.left);

  // Lock Screen
  if (family === 'accessoryInline') {
    return <Text>{props.streak ? `${short} · ${props.streak}` : short}</Text>;
  }
  // Today's plans in all (leftShort has one entry per count, 0 to all) and still open.
  const total = Math.max(0, (props.leftShort ?? []).length - 1);
  const left = Math.min(Math.max(0, props.left ?? 0), total);
  if (family === 'accessoryCircular') {
    return (
      // See-through: an open ring of today's plans done, straight on the wallpaper.
      total ? (
        <Gauge
          value={(total - left) / total}
          modifiers={[gaugeStyle('circular'), widgetURL('doit:///')]}
          currentValueLabel={
            <VStack spacing={0}>
              <Text modifiers={[f(16, 'bold'), lineLimit(1), minimumScaleFactor(0.6)]}>{`${total - left}/${total}`}</Text>
              {props.doneLabel ? <Text modifiers={[f(9, 'semibold'), lineLimit(1), minimumScaleFactor(0.7)]}>{props.doneLabel}</Text> : null}
            </VStack>
          }
        >
          <Text>{props.doneLabel || ''}</Text>
        </Gauge>
      ) : (
        <VStack spacing={2} modifiers={[widgetURL('doit:///')]}>
          <Image systemName="checklist" size={24} />
        </VStack>
      )
    );
  }
  if (family === 'accessoryRectangular') {
    const next = items.filter((it: WidgetItem) => !it.done).slice(0, 2);
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL('doit:///')]}>
        <Text modifiers={[f(14, 'semibold'), lineLimit(1)]}>{headline}</Text>
        {next.map((it: WidgetItem, i: number) => (
          // Emoji turn into grey blobs on the Lock Screen, so a plain circle leads each row.
          <HStack key={i} spacing={5}>
            <Image systemName="circle" size={11} />
            <Text modifiers={[f(13), lineLimit(1)]}>{it.sub ? `${it.sub} ${it.title}` : it.title}</Text>
          </HStack>
        ))}
        {next.length === 0 && props.streak ? <Text modifiers={[f(13), lineLimit(1)]}>{props.streak}</Text> : null}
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

  // Progress: one segment per thing (up to a limit), filled in the app colour.
  const doneN = items.filter((it: WidgetItem) => it.done).length;
  const segs = Math.min(items.length, small ? 8 : 16);
  const lit = items.length ? Math.round((doneN / items.length) * segs) : 0;
  const arrow = (d: number) => (
    <Button onPress={() => flip(d)} modifiers={[buttonStyle('plain')]}>
      <Image systemName={d < 0 ? 'chevron.up.circle.fill' : 'chevron.down.circle.fill'} size={small ? 19 : 21} color={accent} />
    </Button>
  );
  // The icon picked for a row, before its title: a glossy picture, one of Apple's symbols or an emoji. All as wide, so the titles line up.
  const side = small ? 17 : 19;
  const sign = (it: WidgetItem) => {
    const look = [frame({ width: side, height: side }), opacity(it.done ? 0.5 : 1)];
    if (it.art) return <Image uiImage={it.art} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), ...look]} />;
    if (it.symbol) return <Image systemName={it.symbol as 'circle'} size={side - 4} color={text} modifiers={look} />;
    return it.icon ? <Text modifiers={[f(side - 4), lineLimit(1), minimumScaleFactor(0.7), ...look]}>{it.icon}</Text> : null;
  };

  return (
    <VStack alignment="leading" spacing={large ? 7 : 5} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL('doit:///')]}>
      <HStack spacing={5}>
        {small ? (
          <Text modifiers={[f(15, 'bold'), foregroundStyle(accent), lineLimit(1)]}>{short}</Text>
        ) : (
          <Text modifiers={[f(12, 'semibold'), foregroundStyle(muted), lineLimit(1)]}>{props.day}</Text>
        )}
        <Spacer />
        {props.streak && !small && pages === 1 ? <Text modifiers={[f(12, 'bold'), foregroundStyle(flame), lineLimit(1)]}>{`🔥 ${props.streak}`}</Text> : null}
        {pages > 1 ? arrow(-1) : null}
        {pages > 1 && !small ? <Text modifiers={[f(11, 'semibold'), foregroundStyle(muted)]}>{`${page + 1}/${pages}`}</Text> : null}
        {pages > 1 ? arrow(1) : null}
      </HStack>
      {small ? null : <Text modifiers={[f(large ? 22 : 20, 'bold'), foregroundStyle(props.left ? text : accent), lineLimit(1)]}>{headline}</Text>}
      {segs > 0 ? (
        <HStack spacing={3} modifiers={[frame({ height: 5 })]}>
          {Array.from({ length: segs }, (_x: unknown, n: number) => (
            <Capsule key={`seg${n}`} modifiers={[foregroundStyle(n < lit ? accent : P.faint)]} />
          ))}
        </HStack>
      ) : null}
      {shown.length === 0 ? <Text modifiers={[f(13), foregroundStyle(muted), lineLimit(2)]}>{props.empty}</Text> : null}
      {shown.map((it: WidgetItem, n: number) => (
        <Button key={`${it.k}:${it.id}`} onPress={() => tap(start + n)} modifiers={[buttonStyle('plain')]}>
          <HStack spacing={small ? 5 : 7}>
            <Image systemName={it.done ? 'checkmark.circle.fill' : it.target > 1 ? 'plus.circle' : 'circle'} size={small ? 17 : 19} color={accent} />
            {sign(it)}
            <Text modifiers={[f(small ? 13 : 14, 'medium'), foregroundStyle(it.done ? muted : text), strikethrough({ isActive: it.done, pattern: 'solid', color: muted }), lineLimit(1)]}>{it.title}</Text>
            <Spacer minLength={0} />
            {it.sub && !small ? <Text modifiers={[f(12, 'medium'), foregroundStyle(muted), lineLimit(1)]}>{it.sub}</Text> : null}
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
  doneLabel: 'done',
  items: [],
  moreLabel: '',
  empty: '',
  streak: '',
  queue: [],
};

export default createWidget('TodayWidget', TodayWidget, initial);
