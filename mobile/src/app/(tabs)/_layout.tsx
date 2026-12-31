import { Redirect } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import {  Pressable, StyleSheet, View  } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabIcon, type TabIconName } from '@/components/tab-icons';
import { T } from '@/components/ui';
import { useAppStore } from '@/store/app-store';
import { colors, MAX_WIDTH } from '@/theme';

const ITEMS: { name: string; label: string; icon: TabIconName }[] = [
  { name: 'index', label: '홈', icon: 'home' },
  { name: 'lock', label: '잠금', icon: 'lock' },
  { name: 'stats', label: '기록', icon: 'records' },
  { name: 'settings', label: '설정', icon: 'settings' },
];

/** Idle tabs: grey, still readable at 11pt. */
const IDLE = '#8A8E95';

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  const tab = (item: (typeof ITEMS)[number]) => {
    const active = current === item.name;
    const route = state.routes.find((r) => r.name === item.name);
    return (
      <Pressable
        key={item.name}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={item.label}
        onPress={() => route && navigateToTab(route.key)}
        style={styles.item}
      >
        <TabIcon name={item.icon} active={active} color={active ? colors.ink : IDLE} />
        <T maxFontSizeMultiplier={1.15} style={[styles.label, { color: active ? colors.ink : IDLE }]}>{item.label}</T>
      </Pressable>
    );
  };
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.row}>
        {ITEMS.map(tab)}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useAppStore((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: '홈' }} />
      <Tabs.Screen name="lock" options={{ title: '잠금' }} />
      <Tabs.Screen name="stats" options={{ title: '기록' }} />
      <Tabs.Screen name="settings" options={{ title: '설정' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.paper, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 8 },
  item: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 4 },
  label: { fontSize: 11, fontWeight: '700' },
});
