import DateTimePicker from '@react-native-community/datetimepicker';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui';
import { dateLocale } from '@/lib/i18n';

const DAY = new Date(2026, 11, 25, 9, 5);
const IDS = [undefined, dateLocale(), 'en_GB@calendar=gregorian', 'en_US@calendar=gregorian', 'ar@calendar=gregorian;numbers=latn', 'ur@calendar=gregorian;numbers=latn', 'de_DE@calendar=gregorian', 'hi_IN@calendar=gregorian', 'ja_JP@calendar=gregorian', 'ru_RU@calendar=gregorian'];
const WEEKS = ['en_GB@calendar=gregorian', 'en_GB@calendar=gregorian;fw=sun', 'ar@calendar=gregorian;numbers=latn', 'ar@calendar=gregorian;fw=mon;numbers=latn'];

/** TEST BUILD ONLY: what iPhone's date picker makes of a locale. */
export default function DatesTest() {
  return (
    <ScrollView style={{ backgroundColor: '#fff' }} contentContainerStyle={{ paddingTop: 70, paddingHorizontal: 16, paddingBottom: 60, gap: 8 }}>
      {IDS.map((id, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: '#ccc' }}>
          <Text color="#000" style={{ fontSize: 10, flex: 1 }}>
            {id ?? 'none'}
          </Text>
          <View style={{ backgroundColor: '#ffd400' }}>
            <DateTimePicker value={DAY} mode="date" display="compact" locale={id} themeVariant="light" />
          </View>
        </View>
      ))}
      {[undefined, dateLocale(), 'de_DE@calendar=gregorian'].map((id, i) => (
        <View key={i}>
          <Text color="#000" style={{ fontSize: 10 }}>
            {`wheel ${id ?? 'none'}`}
          </Text>
          <DateTimePicker value={DAY} mode="countdown" display="spinner" locale={id} themeVariant="light" style={{ height: 110 }} />
        </View>
      ))}
      {WEEKS.map((id) => (
        <View key={id}>
          <Text color="#000" style={{ fontSize: 10 }}>
            {id}
          </Text>
          <DateTimePicker value={DAY} mode="date" display="inline" locale={id} themeVariant="light" />
        </View>
      ))}
    </ScrollView>
  );
}
