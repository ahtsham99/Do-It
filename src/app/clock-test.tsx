/* TEST BUILD ONLY, never merged: iPhone's own time picker with different locale names, to see which clock each one gets. */
import DateTimePicker from '@react-native-community/datetimepicker';
import { getCalendars, getLocales } from 'expo-localization';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { DateTimeField } from '@/components/pickers';
import { clockLocale, deviceUses24h } from '@/lib/i18n';

const AT = new Date(2026, 11, 25, 20, 0);
const IDS = [undefined, 'en_GB@hours=h12', 'en_GB@hours=h23', 'en-GB-u-hc-h12', 'en-GB-u-hc-h23', 'en_US@hours=h12', 'en_US@hours=h23', 'en_US', 'en_GB', 'de_DE@hours=h12', 'de_DE@hours=h23', 'ja_JP@hours=h12', 'zh_TW@hours=h12', 'ko_KR@hours=h23', 'ar@hours=h12;numbers=latn', 'ar@hours=h23;numbers=latn', 'ur@hours=h12;numbers=latn', 'hi_IN@hours=h12'];
const line = { color: '#fff', fontSize: 12 } as const;

export default function ClockTest() {
  const [on, setOn] = useState(false);
  const [time, setTime] = useState('20:00');
  const go = (label: string, to: '/settings' | '/task' | '/countdown' | '/reminder' | '/widgets') => (
    <Pressable onPress={() => router.push(to)} style={{ backgroundColor: '#2F8A5F', padding: 8, borderRadius: 8 }}>
      <Text style={line}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#000' }} contentContainerStyle={{ paddingTop: 64, paddingHorizontal: 12, gap: 8, paddingBottom: 60 }}>
      <Text style={line}>
        {getLocales()[0]?.languageTag} region {getLocales()[0]?.regionCode} · phone 24h {String(getCalendars()[0]?.uses24hourClock)} · deviceUses24h {String(deviceUses24h())}
      </Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {go('Settings', '/settings')}
        {go('Plan', '/task')}
        {go('Countdown', '/countdown')}
        {go('Reminder', '/reminder')}
        {go('Widgets', '/widgets')}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Pressable onPress={() => setOn(!on)} style={{ backgroundColor: '#444', padding: 8, borderRadius: 8 }}>
          <Text style={line}>Switch (now {on ? 'on' : 'off'})</Text>
        </Pressable>
        <DateTimeField mode="time" value={time} onChange={setTime} use24h={on} />
        <Text style={line}>
          {clockLocale(on)} · {time}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
        {IDS.map((id) => (
          <View key={String(id)} style={{ width: '50%', alignItems: 'flex-start' }}>
            <Text style={line}>{id ?? 'none (before the fix)'}</Text>
            <DateTimePicker value={AT} mode="time" display="compact" locale={id} themeVariant="dark" onValueChange={() => {}} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
