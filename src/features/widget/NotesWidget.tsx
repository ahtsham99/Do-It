import { AccessoryWidgetBackground, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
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
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#14120F' : '#F8F7F3';
  const text = dark ? '#F3EFE7' : '#1E1C19';
  const muted = dark ? '#A29D94' : '#6F6C66';
  const accent = dark ? '#5FB287' : '#2F4F40';
  const chip = dark ? '#24211D' : '#ECEAE3';
  const write = 'doit:///note?quick=1';
  const notes = props.notes ?? [];
  const latest = notes.length ? notes[0].title : '';

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(write)]}>
        <AccessoryWidgetBackground />
        <Image systemName="square.and.pencil" size={24} />
      </ZStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(write)]}>
        <HStack spacing={5}>
          <Image systemName="square.and.pencil" size={15} />
          <Text modifiers={[font({ size: 15, weight: 'semibold' }), lineLimit(1)]}>{props.newLabel}</Text>
        </HStack>
        {latest ? <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{latest}</Text> : null}
      </VStack>
    );
  }

  // Small: one tap anywhere and you're writing.
  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={4} modifiers={[containerBackground(bg, 'widget'), widgetURL(write)]}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.title}</Text>
        <Spacer />
        <Image systemName="square.and.pencil.circle.fill" size={40} color={accent} />
        <Text modifiers={[font({ size: 18, weight: 'bold' }), foregroundStyle(text), lineLimit(1)]}>{props.newLabel}</Text>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{latest || props.hint}</Text>
      </VStack>
    );
  }

  const rows = family === 'systemLarge' ? 7 : 2;
  const shown = notes.slice(0, rows);

  return (
    <VStack alignment="leading" spacing={family === 'systemLarge' ? 9 : 6} modifiers={[containerBackground(bg, 'widget'), widgetURL(write)]}>
      <HStack spacing={4}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.title}</Text>
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1)]}>{props.count ? String(props.count) : ''}</Text>
        <Spacer />
      </HStack>
      <Link destination={write}>
        <HStack spacing={8} modifiers={[padding({ horizontal: 12, vertical: 9 }), background(chip, shapes.roundedRectangle({ cornerRadius: 14 }))]}>
          <Image systemName="square.and.pencil" size={18} color={accent} />
          <Text modifiers={[font({ size: 16, weight: 'semibold' }), foregroundStyle(accent), lineLimit(1)]}>{props.newLabel}</Text>
          <Spacer />
        </HStack>
      </Link>
      {shown.map((n: NoteWidgetRow) => (
        <Link key={n.id} destination={`doit:///note?id=${n.id}`}>
          <HStack spacing={7}>
            <Image systemName={n.pinned ? 'pin.fill' : 'doc.text'} size={14} color={muted} />
            <Text modifiers={[font({ size: 14 }), foregroundStyle(text), lineLimit(1)]}>{n.title}</Text>
            <Spacer />
            {n.sub ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{n.sub}</Text> : null}
          </HStack>
        </Link>
      ))}
      {shown.length ? null : <Text modifiers={[font({ size: 13 }), foregroundStyle(muted), lineLimit(1)]}>{props.hint}</Text>}
      <Spacer />
    </VStack>
  );
};

const initial: NotesWidgetProps = { title: 'Notes', newLabel: 'New idea', hint: 'Tap and start typing', count: 0, notes: [] };

export default createWidget('NotesWidget', NotesWidget, initial);
