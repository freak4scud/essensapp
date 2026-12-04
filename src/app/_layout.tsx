import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { C } from '@/components/ui';
import { SessionProvider, useSession } from '@/lib/session';
import { I18nProvider, t } from '@/lib/i18n';
import { useNutzung } from '@/lib/nutzung';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { ready, session, family } = useSession();
  useNutzung();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.primary,
        headerTitleStyle: { color: C.text, fontWeight: '700' },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: C.bg },
      }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !family}>
        <Stack.Screen name="familie-einrichten" options={{ title: t('Familie einrichten'), headerBackVisible: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !!family}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="rezept/[id]" options={{ title: t('Rezept') }} />
        <Stack.Screen name="rezept/neu" options={{ title: t('Neues Gericht'), presentation: 'modal' }} />
        <Stack.Screen name="kochmodus/[id]" options={{ title: t('Kochmodus'), presentation: 'fullScreenModal' }} />
        <Stack.Screen name="entdecken" options={{ title: t('Rezeptsuche') }} />
        <Stack.Screen name="vorschlag" options={{ title: t('Wochenvorschlag') }} />
        <Stack.Screen name="profil" options={{ title: t('Mein Profil') }} />
        <Stack.Screen name="abstimmung/[id]" options={{ title: t('Abstimmung') }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <I18nProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <RootStack />
      </SessionProvider>
    </I18nProvider>
  );
}
