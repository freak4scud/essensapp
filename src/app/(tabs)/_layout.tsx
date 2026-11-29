import { Tabs } from 'expo-router/tabs';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import { C } from '@/components/ui';
import { t } from '@/lib/i18n';

type Name = ComponentProps<typeof MaterialCommunityIcons>['name'];
function icon(off: Name, on: Name) {
  return ({ focused, color }: { focused: boolean; color: unknown }) => (
    <MaterialCommunityIcons name={focused ? on : off} size={22} color={String(color)} />
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.muted,
        headerStyle: { backgroundColor: C.bg },
        headerTitleStyle: { color: C.text, fontWeight: '700' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: C.bg },
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.border },
        tabBarLabelStyle: { fontWeight: '600' },
      }}>
      <Tabs.Screen name="index" options={{ title: t('Woche'), tabBarIcon: icon('calendar-month-outline', 'calendar-month') }} />
      <Tabs.Screen name="rezepte" options={{ title: t('Rezepte'), tabBarIcon: icon('book-open-outline', 'book-open-variant') }} />
      <Tabs.Screen name="wuensche" options={{ title: t('Wünsche'), tabBarIcon: icon('heart-outline', 'heart') }} />
      <Tabs.Screen name="einkauf" options={{ title: t('Einkauf'), tabBarIcon: icon('cart-outline', 'cart') }} />
      <Tabs.Screen name="familie" options={{ title: t('Familie'), tabBarIcon: icon('account-group-outline', 'account-group') }} />
    </Tabs>
  );
}
