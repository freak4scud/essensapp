// Nutzungsstatistik für den Wochenbericht (Tabelle nutzung_besuche/nutzung_seiten, siehe
// supabase/migrations/20261204200000_nutzungsstatistik.sql). Ohne IP, ohne Cookie: die Besuchs-ID ist eine
// Zufallszahl, die nur im Speicher lebt. Gemeldet wird beim Öffnen, bei jedem Seitenwechsel und etwa jede Minute,
// solange die App im Vordergrund ist. Fehler werden verschluckt: die Statistik darf die App nie stören.
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Dimensions, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

const zufallsId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

const art = Platform.OS === 'web' ? 'web' : 'app';
function geraet(): 'handy' | 'tablet' | 'pc' {
  const { width, height } = Dimensions.get('window');
  const kurz = Math.min(width, height);
  if (Platform.OS === 'web') {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
    if (/Mobi|iPhone|Android/i.test(ua)) return 'handy';
    return 'pc';
  }
  return kurz >= 600 ? 'tablet' : 'handy';
}

let besuchId = zufallsId();
let letzteSeite: string | null = null;

async function melden(seite: string | null = null) {
  try {
    const p = { p_id: besuchId, p_app: 'essensplan', p_art: art, p_seite: seite, p_geraet: geraet() };
    const { data, error } = await supabase.rpc('nutzung_melden', p);
    if (!error && data === false) {
      besuchId = zufallsId();
      await supabase.rpc('nutzung_melden', { ...p, p_id: besuchId, p_seite: seite ?? letzteSeite });
    }
  } catch {
    /* Statistik darf nie stören */
  }
}

/** Einmal im Root-Layout aufrufen. */
export function useNutzung() {
  const pfad = usePathname();

  useEffect(() => {
    if (!pfad || pfad === letzteSeite) return;
    letzteSeite = pfad;
    melden(pfad);
  }, [pfad]);

  useEffect(() => {
    let aktiv = AppState.currentState === 'active';
    const takt = setInterval(() => {
      const sichtbar = Platform.OS === 'web' ? typeof document === 'undefined' || document.visibilityState === 'visible' : aktiv;
      if (sichtbar) melden();
    }, 60_000);
    const sub = AppState.addEventListener('change', (s) => {
      const vorher = aktiv;
      aktiv = s === 'active';
      if (aktiv && !vorher) melden(letzteSeite);
    });
    return () => {
      clearInterval(takt);
      sub.remove();
    };
  }, []);
}
