import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';

import { TAB_META, TabBar } from '@/components/TabBar';
import { liquidGlass } from '@/components/ui/Glass';
import { useSettings } from '@/store/hooks';
import { useTheme } from '@/theme';
import { t } from '@/lib/i18n';

export default function TabLayout() {
  const { c } = useTheme();
  const { onboarded } = useSettings();
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      // The 'shift' fade makes Liquid Glass on a screen go blank for good, so tabs switch at once there, like Apple's own.
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg }, animation: liquidGlass ? 'none' : 'shift' }}>
      {Object.entries(TAB_META).map(([name, meta]) => (
        <Tabs.Screen key={name} name={name} options={{ title: t(meta.title) }} />
      ))}
      {/* Settings, Countdowns and Your progress are pages that slide in over the tabs (app/_layout). */}
    </Tabs>
  );
}
