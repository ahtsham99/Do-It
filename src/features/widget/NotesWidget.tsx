import { HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, lineLimit, padding, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { NoteWidgetRow, NotesWidgetProps } from './plan';

/**
 * Notes, for catching an idea fast. The big button (and, on the small and Lock
 * Screen sizes, the whole widget) opens a new note with the keyboard already
 * up, so you can type straight away. iPhone widgets can't take typing
 * themselves. Your latest notes sit underneath; tapping one opens it.
 * Same rules as TodayWidget: no imports or outside constants in here.
 */
const NotesWidget = (props: NotesWidgetProps, env: WidgetEnvironment) => {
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
  const write = 'doit:///note?quick=1';
  const notes = props.notes ?? [];
  const latest = notes.length ? notes[0].title : '';

  if (family === 'accessoryCircular') {
    return (
      <VStack spacing={2} modifiers={[widgetURL(write)]}>
        <Image systemName="square.and.pencil" size={22} />
        <Text modifiers={[f(11, 'semibold'), lineLimit(1)]}>{props.short || props.newLabel}</Text>
      </VStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(write)]}>
        <HStack spacing={5}>
          <Image systemName="square.and.pencil" size={15} />
          <Text modifiers={[f(15, 'semibold'), lineLimit(1)]}>{props.newLabel}</Text>
        </HStack>
        {latest ? <Text modifiers={[f(13), lineLimit(1)]}>{latest}</Text> : null}
      </VStack>
    );
  }

  // Small: one tap anywhere and you're writing.
  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={4} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL(write)]}>
        <HStack>
          <Text modifiers={[f(15, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.title}</Text>
          <Spacer />
        </HStack>
        <Spacer />
        <Image systemName="square.and.pencil.circle.fill" size={44} color={accent} />
        <Text modifiers={[f(18, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.newLabel}</Text>
        <Text modifiers={[f(12), foregroundStyle(muted), lineLimit(1)]}>{latest || props.hint}</Text>
      </VStack>
    );
  }

  const rows = family === 'systemLarge' ? 7 : 2;
  const shown = notes.slice(0, rows);

  return (
    <VStack alignment="leading" spacing={family === 'systemLarge' ? 9 : 6} modifiers={[containerBackground(P.shade ? { type: 'linearGradient', colors: P.shade, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.7, y: 1 } } : bg, 'widget'), widgetURL(write)]}>
      <HStack spacing={4}>
        <Text modifiers={[f(17, 'bold'), foregroundStyle(text), lineLimit(1)]}>{props.title}</Text>
        <Text modifiers={[f(17, 'bold'), foregroundStyle(accent), lineLimit(1)]}>{props.count ? String(props.count) : ''}</Text>
        <Spacer />
      </HStack>
      <Link destination={write}>
        <HStack spacing={8} modifiers={[padding({ horizontal: 12, vertical: 9 }), background(accent, shapes.roundedRectangle({ cornerRadius: 14 }))]}>
          <Image systemName="square.and.pencil" size={18} color={P.onAccent} />
          <Text modifiers={[f(16, 'bold'), foregroundStyle(P.onAccent), lineLimit(1)]}>{props.newLabel}</Text>
          <Spacer />
        </HStack>
      </Link>
      {shown.map((n: NoteWidgetRow) => (
        <Link key={n.id} destination={`doit:///note?id=${n.id}`}>
          <HStack spacing={7}>
            <Image systemName={n.pinned ? 'pin.fill' : 'doc.text'} size={14} color={n.pinned ? accent : muted} />
            <Text modifiers={[f(14, 'medium'), foregroundStyle(text), lineLimit(1)]}>{n.title}</Text>
            <Spacer />
            {n.sub ? <Text modifiers={[f(12), foregroundStyle(muted), lineLimit(1)]}>{n.sub}</Text> : null}
          </HStack>
        </Link>
      ))}
      {shown.length ? null : <Text modifiers={[f(13), foregroundStyle(muted), lineLimit(1)]}>{props.hint}</Text>}
      <Spacer />
    </VStack>
  );
};

const initial: NotesWidgetProps = { title: 'Notes', newLabel: 'New idea', short: 'Note', hint: 'Tap and start typing', count: 0, notes: [] };

export default createWidget('NotesWidget', NotesWidget, initial);
