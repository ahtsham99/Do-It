import { Button, Capsule, Gauge, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { buttonStyle, containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, opacity, resizable, strikethrough, widgetAccentedRenderingMode, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { HabitsWidgetProps, WidgetItem } from './plan';

/** Today's habits, each with a tap to check in (iOS 17+). Same rules as TodayWidget. */
const HabitsWidget = (props: HabitsWidgetProps, env: WidgetEnvironment) => {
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
  const total = Math.max(props.total ?? 0, items.length);
  const done = items.filter((it: WidgetItem) => it.done).length;

  if (family === 'accessoryCircular') {
    return (
      // See-through: an open ring straight on the wallpaper, no disc behind it.
      <Gauge
        value={total ? done / total : 0}
        modifiers={[gaugeStyle('circular'), widgetURL('doit:///habits')]}
        currentValueLabel={<Text modifiers={[f(16, 'bold'), lineLimit(1), minimumScaleFactor(0.6)]}>{`${done}/${total}`}</Text>}
      >
        <Text>{props.title}</Text>
      </Gauge>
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

  const segs = Math.min(total, small ? 8 : 16);
  const lit = total ? Math.round((done / total) * segs) : 0;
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
    <VStack alignment="leading" spacing={large ? 7 : 5} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL('doit:///habits')]}>
      <HStack spacing={5}>
        {/* No room for the title next to the arrows on the small one: it was cut to "Ha…". */}
        {small && pages > 1 ? null : <Text modifiers={[f(small ? 15 : 17, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.title}</Text>}
        <Text modifiers={[f(small ? 15 : 17, 'bold'), foregroundStyle(accent), lineLimit(1)]}>{total ? `${done}/${total}` : ''}</Text>
        <Spacer />
        {props.streak && !small && pages === 1 ? <Text modifiers={[f(12, 'bold'), foregroundStyle(flame), lineLimit(1)]}>{`🔥 ${props.streak}`}</Text> : null}
        {pages > 1 ? arrow(-1) : null}
        {pages > 1 && !small ? <Text modifiers={[f(11, 'semibold'), foregroundStyle(muted)]}>{`${page + 1}/${pages}`}</Text> : null}
        {pages > 1 ? arrow(1) : null}
      </HStack>
      {segs > 0 ? (
        <HStack spacing={3} modifiers={[frame({ height: 5 })]}>
          {Array.from({ length: segs }, (_x: unknown, n: number) => (
            <Capsule key={`seg${n}`} modifiers={[foregroundStyle(n < lit ? accent : P.faint)]} />
          ))}
        </HStack>
      ) : null}
      {props.streak && !small && pages > 1 ? <Text modifiers={[f(12, 'bold'), foregroundStyle(flame), lineLimit(1)]}>{`🔥 ${props.streak}`}</Text> : null}
      {shown.length === 0 ? <Text modifiers={[f(13), foregroundStyle(muted), lineLimit(3)]}>{props.empty}</Text> : null}
      {shown.map((it: WidgetItem, n: number) => (
        <Button key={it.id} onPress={() => tap(start + n)} modifiers={[buttonStyle('plain')]}>
          <HStack spacing={small ? 5 : 7}>
            <Image systemName={it.done ? 'checkmark.circle.fill' : it.target > 1 ? 'plus.circle' : 'circle'} size={small ? 17 : 19} color={accent} />
            {sign(it)}
            <Text modifiers={[f(small ? 13 : 14, 'medium'), foregroundStyle(it.done ? muted : text), strikethrough({ isActive: it.done, pattern: 'solid', color: muted }), lineLimit(1)]}>{it.title}</Text>
            <Spacer minLength={0} />
            {it.sub && !small ? <Text modifiers={[f(12, 'semibold'), foregroundStyle(muted), lineLimit(1)]}>{it.sub}</Text> : null}
          </HStack>
        </Button>
      ))}
      <Spacer />
    </VStack>
  );
};

const initial: HabitsWidgetProps = { title: 'Habits', empty: 'Open Do It', items: [], total: 0, streak: '', queue: [] };

export default createWidget('HabitsWidget', HabitsWidget, initial);
