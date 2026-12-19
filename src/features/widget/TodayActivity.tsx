import { Background, Button, Circle, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  Animation,
  animation,
  background,
  buttonStyle,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  offset,
  opacity,
  padding,
  resizable,
  shadow,
  shapes,
  strikethrough,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

import type { TodayActivityProps } from './activity';

/**
 * The full-colour greeting card on the Lock Screen and in the Dynamic
 * Island: today's progress ring, the next few plans and today's reminders.
 * Tapping it opens Today. iOS doesn't let a Live Activity be swiped, so arrow
 * buttons page through the plans, and each circle ticks its plan off (iOS 17+).
 * A button's result is put on the card at once (see the expo-widgets patch);
 * ticks also wait in props.queue until the app next opens and applies them.
 */
const TodayActivity = (props: TodayActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  // Text is always white, whatever colour the app uses (dark text on light
  // colours looked broken next to the other cards).
  const fg = '#FFFFFF';
  const soft = '#FFFFFFCC';
  const faint = '#FFFFFF80';
  const ratio = props.total ? props.done / props.total : 0;
  // Pick the greeting and picture for this moment. The app times the parts to
  // the local sunrise and sunset and sets the next change as the card's stale
  // time, so iOS redraws it then and this runs again.
  const now = new Date();
  const t = now.getTime();
  const parts = props.parts ?? [];
  let i = -1;
  for (let j = 0; j < parts.length; j++) if (parts[j].at <= t) i = j;
  const part: { greeting: string; icon: string; art?: string } = i >= 0 ? parts[i] : { greeting: props.greeting, icon: '☀️' };
  // Same rule as sunDrop() in activity.ts (the widget can't import app code):
  // the sun climbs through the morning picture and sinks through the sunset one.
  let drop = 0;
  if (i >= 0 && (part.art === 'morning' || part.art === 'evening')) {
    let first = i;
    while (first > 0 && parts[first - 1].art === part.art) first--;
    let next = i + 1;
    while (next < parts.length && parts[next].art === part.art) next++;
    const from = parts[first].at;
    const to = next < parts.length ? parts[next].at : from;
    const k = to > from ? Math.min(1, Math.max(0, (t - from) / (to - from))) : 1;
    drop = part.art === 'morning' ? Math.round(50 * (1 - k)) : Math.round(30 * k);
  }
  const art = props.artDir && part.art ? `${props.artDir}${part.art}` : '';
  // Default look: the card takes the colour of the sky in its picture (same
  // values as SKY_TINT / SKY_RING in activity.ts). 'app' uses the app colour.
  // A top-to-bottom sky fills the whole card, and the picture fades into it.
  const skyFill: Record<string, [string, string]> = {
    morning: ['#4A86BC', '#B47E66'],
    afternoon: ['#2A70B0', '#4D95CE'],
    evening: ['#3A2C5E', '#9E4E68'],
    night: ['#0B1830', '#1B2F52'],
  };
  const sky = props.look !== 'app';
  const fill = skyFill[part.art ?? 'night'] ?? skyFill.night;
  // iOS shows the tint as a thin rim where the card meets its edge, so match the bottom of the sky.
  const bg = sky ? fill[1] : props.bg;
  const skyBg = sky ? [background({ type: 'linearGradient', colors: fill, startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } })] : [];
  const accent = sky ? '#FFD24A' : props.ring;
  const layer = (name: string, extra: ReturnType<typeof offset>[] = []) => (
    <Image uiImage={`${art}-${name}.png`} modifiers={[resizable(), frame({ width: 250, height: 190 }), ...extra]} />
  );
  const dim = props.endsAt && now.getTime() > props.endsAt ? 0.6 : 1;
  const all = props.rows ?? [];
  const queue = props.queue ?? [];
  // Pages of 3 plans; the arrows flip through them without opening the app.
  const per = 3;
  const pages = Math.max(1, Math.ceil(all.length / per));
  const page = Math.min(Math.max(0, props.page ?? 0), pages - 1);
  const start = page * per;
  const rows = all.slice(start, start + per);

  // A tap says what the plan should now be, so the app can apply it safely.
  // Ticked plans sink below the open ones, like on the Home Screen widget.
  const tap = (i: number) => {
    const r = all[i];
    const done = !r.done;
    const updated = { ...r, done };
    const rest = all.filter((_x: TodayActivityProps['rows'][number], j: number) => j !== i);
    const firstDone = rest.findIndex((x: TodayActivityProps['rows'][number]) => x.done);
    const next = done || firstDone < 0 ? [...rest.filter((x: TodayActivityProps['rows'][number]) => !x.done), updated, ...rest.filter((x: TodayActivityProps['rows'][number]) => x.done)] : [...rest.slice(0, firstDone), updated, ...rest.slice(firstDone)];
    const count = Math.min(props.total, Math.max(0, props.done + (done ? 1 : -1)));
    const tick = { k: 'task' as const, id: r.id, day: r.day, done, count: done ? 1 : 0, at: Date.now() };
    return {
      rows: next,
      done: count,
      allDone: props.total > 0 && count === props.total,
      queue: [...queue.filter((q: TodayActivityProps['queue'][number]) => !(q.id === r.id && q.day === r.day)), tick],
    };
  };
  const arrow = (d: -1 | 1) => {
    const can = d < 0 ? page > 0 : page < pages - 1;
    const icon = (
      <ZStack modifiers={[frame({ width: 24, height: 24 }), opacity(can ? 1 : 0.35)]}>
        <Circle modifiers={[foregroundStyle('#0A1E2D8C')]} />
        <Image systemName={d < 0 ? 'chevron.left' : 'chevron.right'} size={11} color="#FFFFFF" />
      </ZStack>
    );
    return can ? (
      <Button key={d < 0 ? 'prev' : 'next'} onPress={() => ({ page: page + d })} modifiers={[buttonStyle('plain')]}>
        {icon}
      </Button>
    ) : (
      icon
    );
  };

  const ring = (size: number, label: boolean, disc = false) => (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      {disc ? <Circle modifiers={[foregroundStyle('#0A1E2D8C')]} /> : null}
      <Gauge value={ratio} modifiers={[gaugeStyle('circularCapacity'), tint(accent)]} />
      {label ? <Text modifiers={[font({ family: 'Inter', size: size * 0.26, weight: 'bold' }), foregroundStyle(fg)]}>{props.allDone ? '✓' : `${props.done}/${props.total}`}</Text> : null}
    </ZStack>
  );

  const row = (r: TodayActivityProps['rows'][number], i: number) => (
    <HStack key={`r${r.id ?? i}`} spacing={8}>
      {r.id ? (
        <Button onPress={() => tap(start + i)} modifiers={[buttonStyle('plain')]}>
          <Text modifiers={[font({ family: 'Inter', size: 14, weight: 'bold' }), foregroundStyle(r.done ? faint : accent)]}>{r.done ? '✓' : '○'}</Text>
        </Button>
      ) : (
        <Text modifiers={[font({ family: 'Inter', size: 14, weight: 'bold' }), foregroundStyle(r.done ? faint : accent)]}>{r.done ? '✓' : '○'}</Text>
      )}
      {r.time ? <Text modifiers={[font({ family: 'Inter', size: 13, weight: 'semibold', design: 'rounded' }), foregroundStyle(soft), lineLimit(1)]}>{r.time}</Text> : null}
      <Text modifiers={[font({ family: 'Inter', size: 15, weight: r.done ? 'regular' : 'semibold' }), foregroundStyle(r.done ? faint : fg), strikethrough({ isActive: r.done, pattern: 'solid' }), lineLimit(1), ...(art ? [shadow({ radius: 2, y: 1, color: '#00000059' })] : [])]}>{r.title}</Text>
      <Spacer />
    </HStack>
  );

  // The arrows sit beside the last row, not on a line of their own: iOS caps
  // the card's height and cuts off anything below.
  const content = (
    <VStack alignment="leading" spacing={10} modifiers={[padding({ all: 16 })]}>
      <HStack alignment="top" spacing={12}>
        <VStack alignment="leading" spacing={3}>
          <Text modifiers={[font({ family: 'Inter', size: 19, weight: 'bold' }), foregroundStyle(fg), lineLimit(1), ...(art ? [shadow({ radius: 2, y: 1, color: '#00000059' })] : [])]}>{part.greeting}</Text>
          <Text modifiers={[font({ family: 'Inter', size: 13 }), foregroundStyle(soft), lineLimit(2), ...(art ? [shadow({ radius: 2, y: 1, color: '#00000059' })] : [])]}>{props.line}</Text>
        </VStack>
        <Spacer />
        {props.total ? ring(52, true, !!art) : null}
      </HStack>
      {rows.length ? (
        <HStack alignment="bottom" spacing={6}>
          <VStack alignment="leading" spacing={6} modifiers={art ? [frame({ maxWidth: 220, alignment: 'leading' })] : []}>{rows.map(row)}</VStack>
          <Spacer />
          {pages > 1 ? arrow(-1) : null}
          {pages > 1 ? (
            <Text modifiers={[font({ family: 'Inter', size: 12, weight: 'semibold', design: 'rounded' }), foregroundStyle(fg), padding({ horizontal: 7, vertical: 3 }), background('#0A1E2D8C', shapes.capsule())]}>{`${page + 1}/${pages}`}</Text>
          ) : null}
          {pages > 1 ? arrow(1) : null}
        </HStack>
      ) : null}
      {props.reminders ? <Text modifiers={[font({ family: 'Inter', size: 13, weight: 'medium' }), foregroundStyle(soft), lineLimit(1)]}>{props.reminders}</Text> : null}
    </VStack>
  );

  // The time-of-day picture sits on the right and fades out under the text
  // (the fade is drawn into the pictures). The sun is its own layer, behind
  // the hills, so iOS can slide it up or down when the card is redrawn.
  const banner = art ? (
    <Background alignment="bottomTrailing" modifiers={[...skyBg, activityBackgroundTint(bg), opacity(dim)]}>
      {content}
      <Background.Content>
        <ZStack modifiers={[frame({ width: 250, height: 190 })]}>
          {layer('sky')}
          {layer('body', [offset({ y: drop }), animation(Animation.easeInOut({ duration: 1.5 }), drop)])}
          {layer('hills')}
        </ZStack>
      </Background.Content>
    </Background>
  ) : (
    <VStack modifiers={[...skyBg, activityBackgroundTint(bg), opacity(dim)]}>{content}</VStack>
  );

  const next = all.find((r: TodayActivityProps['rows'][number]) => !r.done);
  return {
    banner,
    compactLeading: <Text modifiers={[font({ family: 'Inter', size: 14 })]}>{part.icon}</Text>,
    compactTrailing: <Text modifiers={[font({ family: 'Inter', size: 14, weight: 'bold' }), foregroundStyle(accent)]}>{props.total ? `${props.done}/${props.total}` : '🔔'}</Text>,
    minimal: props.total ? ring(22, false) : <Text>{part.icon}</Text>,
    expandedLeading: <Text modifiers={[font({ family: 'Inter', size: 15, weight: 'bold' }), lineLimit(1)]}>{part.greeting}</Text>,
    expandedTrailing: props.total ? ring(40, true) : null,
    expandedBottom: (
      <VStack alignment="leading" spacing={4}>
        {next ? <Text modifiers={[font({ family: 'Inter', size: 15, weight: 'semibold' }), lineLimit(1)]}>{next.time ? `${next.time}  ${next.title}` : next.title}</Text> : null}
        <Text modifiers={[font({ family: 'Inter', size: 13 }), foregroundStyle('#FFFFFFB3'), lineLimit(1)]}>{props.reminders || props.line}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity('TodayActivity', TodayActivity);
