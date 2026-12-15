import { AccessoryWidgetBackground, HStack, Image, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { font, lineLimit, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { AddPlanWidgetProps } from './plan';

/**
 * Lock Screen "Add a plan": one tap opens a new plan for today with the
 * keyboard up. Shows how many plans are left today. Lock Screen widgets are
 * drawn in one tint by iOS, so no app colours here.
 * Same rules as TodayWidget: no imports or outside constants in here.
 */
const AddPlanWidget = (props: AddPlanWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily;
  const T = props.theme;
  const family_ = T ? T.font || undefined : undefined;
  const f = (size: number, weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy') => font({ family: family_, size, weight });
  const url = 'doit:///task?quick=1';

  if (family === 'accessoryInline') {
    return <Text modifiers={[widgetURL(url)]}>{`+ ${props.label}`}</Text>;
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(url)]}>
        <HStack spacing={5}>
          <Image systemName="plus.circle.fill" size={15} />
          <Text modifiers={[f(15, 'semibold'), lineLimit(1)]}>{props.label}</Text>
        </HStack>
        <Text modifiers={[f(13), lineLimit(1)]}>{props.next ? `${props.line} · ${props.next}` : props.line}</Text>
      </VStack>
    );
  }
  return (
    <ZStack modifiers={[widgetURL(url)]}>
      <AccessoryWidgetBackground />
      <VStack spacing={0}>
        <Image systemName="plus" size={18} />
        {props.left ? <Text modifiers={[f(12, 'semibold')]}>{String(props.left)}</Text> : null}
      </VStack>
    </ZStack>
  );
};

const initial: AddPlanWidgetProps = { label: 'Add a plan', left: 0, line: '', next: '' };

export default createWidget('AddPlanWidget', AddPlanWidget, initial);
