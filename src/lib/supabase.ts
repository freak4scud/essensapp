import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { t } from './i18n';

// Öffentliche Schlüssel (dürfen in der App stehen, Zugriff regeln die RLS-Policies).
// Lassen sich per .env überschreiben (EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_KEY).
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://yeaemmyhozynettiqztr.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_v58rgVxpnrVkaCf4KRO82Q_L899prLA';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Token nur im Vordergrund erneuern (Empfehlung von Supabase für React Native)
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function errorText(e: unknown): string {
  if (!e) return t('Unbekannter Fehler');
  if (typeof e === 'string') return e;
  const msg = (e as { message?: string }).message ?? String(e);
  const map: Record<string, string> = {
    'Invalid login credentials': 'E-Mail oder Passwort ist falsch.',
    'Email not confirmed': 'Bitte bestätige zuerst deine E-Mail-Adresse (Link in der Mail).',
    'User already registered': 'Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.',
  };
  return map[msg] ? t(map[msg]) : t(msg);
}
