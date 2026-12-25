/* TEST BUILD ONLY, never merged: the widgets drawn by the iPhone's own SwiftUI, with the very data the Home Screen gets. */
import { Host, HStack, Image, VStack } from '@expo/ui/swift-ui';
import { frame } from '@expo/ui/swift-ui/modifiers';
import { router } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui';
import CountdownReal from '@/features/widget/CountdownWidget';
import HabitsReal from '@/features/widget/HabitsWidget';
import TodayReal from '@/features/widget/TodayWidget';
import { SYMBOLS } from '@/features/widget/widgetIcon';

import CountdownView from './CountdownWidget';
import HabitsView from './HabitsWidget';
import TodayView from './TodayWidget';

type Draw = (props: any, env: any) => ReactElement;
const SIZE = { systemSmall: [170, 170], systemMedium: [364, 170], systemLarge: [364, 382] } as const;

function One({ draw, props, family, mode }: { draw: Draw; props: any; family: keyof typeof SIZE; mode: 'dark' | 'light' }) {
  const [width, height] = SIZE[family];
  const theme = { ...props.theme, mode };
  const bg = theme[mode]?.bg ?? '#888888';
  return (
    <View style={{ width, height, borderRadius: 26, backgroundColor: bg, padding: 16 }}>
      <Host style={{ flex: 1 }} colorScheme={mode}>
        {draw({ ...props, theme }, { widgetFamily: family, colorScheme: mode, widgetRenderingMode: 'fullColor' })}
      </Host>
    </View>
  );
}

const names = [...new Set(Object.values(SYMBOLS))];
const rows = Array.from({ length: Math.ceil(names.length / 12) }, (_, i) => names.slice(i * 12, i * 12 + 12));

export default function WidgetTest() {
  const [data, setData] = useState<any[] | null>(null);
  useEffect(() => {
    const id = setInterval(async () => {
      const lists = await Promise.all([TodayReal, HabitsReal, CountdownReal].map((w: any) => w.getTimeline().catch(() => [])));
      if (lists.every((l) => l.length)) {
        setData(lists.map((l) => l[0].props));
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const [today, habits, countdown] = data ?? [];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#7A8CA6' }} contentContainerStyle={{ paddingTop: 64, paddingBottom: 60, paddingHorizontal: 19, gap: 14 }}>
      <Pressable onPress={() => router.replace('/')} accessibilityLabel="Open Today">
        <Text style={{ color: '#fff' }}>{data ? 'Open Today' : 'Waiting for the widgets'}</Text>
      </Pressable>
      {data
        ? (['dark', 'light'] as const).map((mode) => (
            <View key={mode} style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <One draw={TodayView} props={today} family="systemSmall" mode={mode} />
                <One draw={HabitsView} props={habits} family="systemSmall" mode={mode} />
              </View>
              <One draw={TodayView} props={today} family="systemMedium" mode={mode} />
              <One draw={HabitsView} props={habits} family="systemMedium" mode={mode} />
              <One draw={CountdownView} props={countdown} family="systemMedium" mode={mode} />
              <One draw={TodayView} props={today} family="systemLarge" mode={mode} />
              <One draw={CountdownView} props={countdown} family="systemSmall" mode={mode} />
            </View>
          ))
        : null}
      <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 10 }}>
        <Host style={{ height: rows.length * 34 }} colorScheme="light">
          <VStack spacing={6}>
            {rows.map((row, i) => (
              <HStack key={i} spacing={3}>
                {row.map((n) => (
                  <Image key={n} systemName={n as 'circle'} size={18} color="#1E1C19" modifiers={[frame({ width: 26, height: 28 })]} />
                ))}
              </HStack>
            ))}
          </VStack>
        </Host>
      </View>
      {data ? <Text style={{ color: '#fff', fontSize: 11 }}>{JSON.stringify(today.items?.slice(0, 3)).slice(0, 900)}</Text> : null}
    </ScrollView>
  );
}
