/* TEST BUILD ONLY, never merged: the widgets drawn by the iPhone's own SwiftUI, with the very data the Home Screen gets. */
import { Host } from '@expo/ui/swift-ui';
import { router } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui';
import HabitsReal from '@/features/widget/HabitsWidget';
import TodayReal from '@/features/widget/TodayWidget';

import HabitsView from './HabitsWidget';
import TodayView from './TodayWidget';

type Draw = (props: any, env: any) => ReactElement;
const SIZE = { systemSmall: [170, 170], systemMedium: [364, 170], systemLarge: [364, 382] } as const;

function One({ draw, props, family = 'systemSmall', mode = 'dark', side }: { draw: Draw; props: any; family?: keyof typeof SIZE; mode?: 'dark' | 'light'; side?: number }) {
  const [width, height] = side ? [side, side] : SIZE[family];
  const theme = { ...props.theme, mode };
  return (
    <View style={{ width, height, borderRadius: 26, backgroundColor: theme[mode]?.bg ?? '#888888', padding: 16 }}>
      <Host style={{ flex: 1 }} colorScheme={mode}>
        {draw({ ...props, theme }, { widgetFamily: family, colorScheme: mode, widgetRenderingMode: 'fullColor' })}
      </Host>
    </View>
  );
}

/** The same widget with other words in it. */
const named = (p: any, names: string[], extra: object = {}) => ({ ...p, items: p.items.map((it: any, i: number) => ({ ...it, title: names[i] ?? it.title })), ...extra });

export default function WidgetTest() {
  const [data, setData] = useState<any[] | null>(null);
  useEffect(() => {
    const id = setInterval(async () => {
      const lists = await Promise.all([TodayReal, HabitsReal].map((w: any) => w.getTimeline().catch(() => [])));
      if (lists.every((l) => l.length)) {
        setData(lists.map((l) => l[0].props));
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const [today, habits] = data ?? [];
  const Row = ({ children }: { children: ReactElement[] }) => <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#7A8CA6' }} contentContainerStyle={{ paddingTop: 60, paddingBottom: 60, paddingHorizontal: 19, gap: 12 }}>
      <Pressable onPress={() => router.replace('/')} accessibilityLabel="Open Today">
        <Text style={{ color: '#fff' }}>{data ? 'Open Today' : 'Waiting for the widgets'}</Text>
      </Pressable>
      {data ? (
        <>
          <Row>
            <One key="a" draw={TodayView} props={today} />
            <One key="b" draw={HabitsView} props={habits} />
          </Row>
          <Row>
            <One key="a" draw={TodayView} props={named(today, ['Call the dentist', 'Read 20 pages', 'Lunch with Mum'])} mode="light" />
            <One key="b" draw={HabitsView} props={named(habits, ['Stretch'], { title: 'Gewohnheiten' })} mode="light" />
          </Row>
          <Row>
            <One key="a" draw={TodayView} props={{ ...today, items: today.items.slice(4) }} side={158} />
            <One key="b" draw={HabitsView} props={{ ...habits, title: 'Habitudes', items: [...habits.items.slice(2), ...habits.items.slice(0, 2).map((it: any) => ({ ...it, done: true }))], total: 12 }} side={158} />
          </Row>
          <Row>
            <One key="a" draw={TodayView} props={today} side={148} mode="light" />
            <One key="b" draw={HabitsView} props={{ ...habits, items: habits.items.slice(0, 3), total: 3 }} side={148} mode="light" />
          </Row>
          <One draw={TodayView} props={today} family="systemMedium" />
          <One draw={HabitsView} props={habits} family="systemMedium" mode="light" />
          <One draw={TodayView} props={named(today, ['Groceries', 'Book flights', 'Quarterly planning meeting with the whole team'])} family="systemLarge" mode="light" />
        </>
      ) : null}
    </ScrollView>
  );
}
