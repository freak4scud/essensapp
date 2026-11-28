import { Tabs } from 'expo-router/tabs';
import { Text } from 'react-native';

import { C } from '@/components/ui';

function icon(emoji: string) {
  return ({ focused }: { focused: boolean }) => <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.muted,
        headerStyle: { backgroundColor: C.bg },
        headerTitleStyle: { color: C.text, fontWeight: '700' },
        sceneStyle: { backgroundColor: C.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Woche', tabBarIcon: icon('📅') }} />
      <Tabs.Screen name="rezepte" options={{ title: 'Rezepte', tabBarIcon: icon('📖') }} />
      <Tabs.Screen name="wuensche" options={{ title: 'Wünsche', tabBarIcon: icon('💭') }} />
      <Tabs.Screen name="einkauf" options={{ title: 'Einkauf', tabBarIcon: icon('🛒') }} />
      <Tabs.Screen name="familie" options={{ title: 'Familie', tabBarIcon: icon('👨‍👩‍👧') }} />
    </Tabs>
  );
}
