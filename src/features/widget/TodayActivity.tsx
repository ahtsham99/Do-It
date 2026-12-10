import { Background, Circle, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  Animation,
  animation,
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
  strikethrough,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

import type { TodayActivityProps } from './activity';

/**
 * The full-colour greeting card on the Lock Screen and in the Dynamic
 * Island: today's progress ring, the next few plans and today's reminders.
 * Tapping it opens Today.
 */
const TodayActivity = (props: TodayActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  const fg = props.fg;
  const soft = props.fg === '#FFFFFF' ? '#FFFFFFCC' : '#0B0B0BB3';
  const faint = props.fg === '#FFFFFF' ? '#FFFFFF80' : '#0B0B0B80';
  const ratio = props.total ? props.done / props.total : 0;
  // Pick the greeting for the hour right now. iOS redraws the card when a new
  // part of the day starts (the app sets that as the card's stale time), so
  // this runs again then and "Good morning" becomes "Good afternoon".
  const now = new Date();
  const hour = now.getHours();
  let part: { greeting: string; icon: string; art?: string } = { greeting: props.greeting, icon: '☀️' };
  for (const p of props.parts ?? []) if (p.from <= hour) part = p;
  // Same rule as sunDrop() in activity.ts (the widget can't import app code):
  // the sun climbs from 5 to 12 and sinks from 17 to 20.
  const h = hour + now.getMinutes() / 60;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const drop = part.art === 'morning' ? Math.round(50 * (1 - clamp((h - 5) / 7))) : part.art === 'evening' ? Math.round(30 * clamp((h - 17) / 3)) : 0;
  const art = props.artDir && part.art ? `${props.artDir}${part.art}` : '';
  const layer = (name: string, extra: ReturnType<typeof offset>[] = []) => (
    <Image uiImage={`${art}-${name}.png`} modifiers={[resizable(), frame({ width: 250, height: 190 }), ...extra]} />
  );
  const dim = props.endsAt && now.getTime() > props.endsAt ? 0.6 : 1;
  const rows = props.rows ?? [];

  const ring = (size: number, label: boolean, disc = false) => (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      {disc ? <Circle modifiers={[foregroundStyle('#0A1E2D8C')]} /> : null}
      <Gauge value={ratio} modifiers={[gaugeStyle('circularCapacity'), tint(props.ring)]} />
      {label ? <Text modifiers={[font({ size: size * 0.26, weight: 'bold' }), foregroundStyle(fg)]}>{props.allDone ? '✓' : `${props.done}/${props.total}`}</Text> : null}
    </ZStack>
  );

  const row = (r: TodayActivityProps['rows'][number], i: number) => (
    <HStack key={`r${i}`} spacing={8}>
      <Text modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle(r.done ? faint : props.ring)]}>{r.done ? '✓' : '○'}</Text>
      {r.time ? <Text modifiers={[font({ size: 13, weight: 'semibold', design: 'rounded' }), foregroundStyle(soft), lineLimit(1)]}>{r.time}</Text> : null}
      <Text modifiers={[font({ size: 15, weight: r.done ? 'regular' : 'semibold' }), foregroundStyle(r.done ? faint : fg), strikethrough({ isActive: r.done, pattern: 'solid' }), lineLimit(1), ...(art ? [shadow({ radius: 2, y: 1, color: '#00000059' })] : [])]}>{r.title}</Text>
      <Spacer />
    </HStack>
  );

  const content = (
    <VStack alignment="leading" spacing={10} modifiers={[padding({ all: 16 })]}>
      <HStack alignment="top" spacing={12}>
        <VStack alignment="leading" spacing={3}>
          <Text modifiers={[font({ size: 19, weight: 'bold' }), foregroundStyle(fg), lineLimit(1)]}>{part.greeting}</Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(2)]}>{props.line}</Text>
        </VStack>
        <Spacer />
        {props.total ? ring(52, true, !!art) : null}
      </HStack>
      {rows.length ? <VStack alignment="leading" spacing={6} modifiers={art ? [frame({ maxWidth: 220, alignment: 'leading' })] : []}>{rows.map(row)}</VStack> : null}
      {props.more || props.reminders ? (
        <HStack spacing={8}>
          {props.reminders ? <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle(soft), lineLimit(1)]}>{props.reminders}</Text> : null}
          <Spacer />
          {props.more ? <Text modifiers={[font({ size: 12 }), foregroundStyle(faint)]}>{props.more}</Text> : null}
        </HStack>
      ) : null}
    </VStack>
  );

  // The time-of-day picture sits on the right and fades out under the text
  // (the fade is drawn into the pictures). The sun is its own layer, behind
  // the hills, so iOS can slide it up or down when the card is redrawn.
  const banner = art ? (
    <Background alignment="bottomTrailing" modifiers={[activityBackgroundTint(props.bg), opacity(dim)]}>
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
    <VStack modifiers={[activityBackgroundTint(props.bg), opacity(dim)]}>{content}</VStack>
  );

  const next = rows.find((r) => !r.done);
  return {
    banner,
    compactLeading: <Text modifiers={[font({ size: 14 })]}>{part.icon}</Text>,
    compactTrailing: <Text modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle(props.ring)]}>{props.total ? `${props.done}/${props.total}` : '🔔'}</Text>,
    minimal: props.total ? ring(22, false) : <Text>{part.icon}</Text>,
    expandedLeading: <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>{part.greeting}</Text>,
    expandedTrailing: props.total ? ring(40, true) : null,
    expandedBottom: (
      <VStack alignment="leading" spacing={4}>
        {next ? <Text modifiers={[font({ size: 15, weight: 'semibold' }), lineLimit(1)]}>{next.time ? `${next.time}  ${next.title}` : next.title}</Text> : null}
        <Text modifiers={[font({ size: 13 }), foregroundStyle('#FFFFFFB3'), lineLimit(1)]}>{props.reminders || props.line}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity('TodayActivity', TodayActivity);
