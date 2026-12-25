import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, opacity, padding, resizable, shapes, widgetAccentedRenderingMode, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { CountdownWidgetProps } from './plan';

/** Days left to your next countdowns. Turns over at midnight on its own. */
const CountdownWidget = (props: CountdownWidgetProps, env: WidgetEnvironment) => {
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
  const items = props.items ?? [];
  const first = items[0];
  const url = 'doit:///countdowns';

  if (family === 'accessoryInline') {
    return (
      <HStack spacing={4}>
        <Image systemName="hourglass" size={12} />
        <Text>{first ? `${first.title} · ${first.big} ${first.small}` : props.empty}</Text>
      </HStack>
    );
  }
  if (family === 'accessoryCircular') {
    return (
      <VStack spacing={1} modifiers={[widgetURL(url)]}>
        <Image systemName="hourglass" size={14} />
        <Text modifiers={[f(22, 'bold'), lineLimit(1), minimumScaleFactor(0.6)]}>{first ? first.big : '–'}</Text>
        {first ? <Text modifiers={[f(10, 'semibold'), lineLimit(1)]}>{first.small}</Text> : null}
      </VStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(url)]}>
        <HStack spacing={4}>
          <Image systemName="hourglass" size={12} />
          <Text modifiers={[f(14, 'semibold'), lineLimit(1)]}>{first ? first.title : props.empty}</Text>
        </HStack>
        {first ? <Text modifiers={[f(20, 'bold'), lineLimit(1)]}>{`${first.big} ${first.small}`}</Text> : null}
      </VStack>
    );
  }

  // A glossy icon is a picture in its own colours, also on a tinted Home Screen.
  const picture = (file: string, size: number) => <Image uiImage={file} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), frame({ width: size, height: size })]} />;

  // Each countdown keeps the colour picked for it, whatever the app colour.
  const tint = (c: CountdownWidgetProps['items'][number]) => (dark && c.colorDark ? c.colorDark : c.color) || P.accent;
  const ink = (c: CountdownWidgetProps['items'][number]) => (c.color ? (dark && c.inkDark ? c.inkDark : c.ink) : P.onAccent) || '#FFFFFF';

  // Small: the whole widget is the countdown's own colour.
  if (family === 'systemSmall' || !first) {
    const fill = first ? tint(first) : bg;
    const fg = first ? ink(first) : text;
    return (
      <VStack alignment="leading" spacing={2} modifiers={[containerBackground(fill, 'widget'), widgetURL(url)]}>
        <HStack>
          {first && first.art ? (
            picture(first.art, 34)
          ) : first && first.symbol ? (
            <Image systemName={first.symbol as 'hourglass'} size={22} color={fg} />
          ) : (
            <Text modifiers={[f(24)]}>{first ? first.icon : '⏳'}</Text>
          )}
          <Spacer />
        </HStack>
        <Spacer />
        <Text modifiers={[f(46, 'bold'), foregroundStyle(first ? fg : muted), lineLimit(1)]}>{first ? first.big : ''}</Text>
        <Text modifiers={[f(12, 'semibold'), foregroundStyle(fg), opacity(0.8), lineLimit(1)]}>{first ? first.small : ''}</Text>
        <Text modifiers={[f(15, 'bold'), foregroundStyle(fg), lineLimit(2)]}>{first ? first.title : props.empty}</Text>
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={7} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL(url)]}>
      {items.map((c: CountdownWidgetProps['items'][number], i: number) => (
        <HStack key={i} spacing={10}>
          {c.art ? (
            picture(c.art, 28)
          ) : c.symbol ? (
            <Image systemName={c.symbol as 'hourglass'} size={18} color={text} modifiers={[frame({ width: 28 })]} />
          ) : (
            <Text modifiers={[f(20), frame({ width: 28 })]}>{c.icon}</Text>
          )}
          <VStack alignment="leading" spacing={0}>
            <Text modifiers={[f(15, 'bold'), foregroundStyle(text), lineLimit(1)]}>{c.title}</Text>
            <Text modifiers={[f(12, 'medium'), foregroundStyle(muted), lineLimit(1)]}>{c.small}</Text>
          </VStack>
          <Spacer />
          <Text modifiers={[f(20, 'bold'), monospacedDigit(), foregroundStyle(ink(c)), lineLimit(1), padding({ horizontal: 12, vertical: 4 }), background(tint(c), shapes.capsule())]}>{c.big}</Text>
        </HStack>
      ))}
      <Spacer />
    </VStack>
  );
};

const initial: CountdownWidgetProps = { items: [], empty: 'Open Do It' };

export default createWidget('CountdownWidget', CountdownWidget, initial);
