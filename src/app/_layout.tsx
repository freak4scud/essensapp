import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { C } from '@/components/ui';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { ready, session, family } = useSession();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.primary,
        headerTitleStyle: { color: C.text },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: C.bg },
      }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !family}>
        <Stack.Screen name="familie-einrichten" options={{ title: 'Familie einrichten', headerBackVisible: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !!family}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="rezept/[id]" options={{ title: 'Rezept' }} />
        <Stack.Screen name="rezept/neu" options={{ title: 'Rezept hinzufügen', presentation: 'modal' }} />
        <Stack.Screen name="kochmodus/[id]" options={{ title: 'Kochmodus', presentation: 'fullScreenModal' }} />
        <Stack.Screen name="entdecken" options={{ title: 'Inspiration' }} />
        <Stack.Screen name="vorschlag" options={{ title: 'Wochenvorschlag' }} />
        <Stack.Screen name="profil" options={{ title: 'Mein Profil' }} />
        <Stack.Screen name="abstimmung/[id]" options={{ title: 'Abstimmung' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <RootStack />
    </SessionProvider>
  );
}
