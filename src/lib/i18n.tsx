// Mehrsprachigkeit: Deutsch ist die Ausgangssprache. Der deutsche Text ist zugleich der Schlüssel,
// fehlt eine Übersetzung, erscheint der deutsche Text.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import en from '@/i18n/en.json';
import es from '@/i18n/es.json';
import fr from '@/i18n/fr.json';

export type Lang = 'de' | 'en' | 'es' | 'fr';
export const LANGS: { key: Lang; label: string; flag: string }[] = [
  { key: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { key: 'en', label: 'English', flag: '🇬🇧' },
  { key: 'es', label: 'Español', flag: '🇪🇸' },
  { key: 'fr', label: 'Français', flag: '🇫🇷' },
];
const DICTS: Record<Exclude<Lang, 'de'>, Record<string, string>> = { en, es, fr };
const KEY = 'essensplan-lang';

function deviceLang(): Lang {
  try {
    const l = Intl.DateTimeFormat().resolvedOptions().locale.slice(0, 2).toLowerCase();
    return (['de', 'en', 'es', 'fr'] as string[]).includes(l) ? (l as Lang) : 'de';
  } catch {
    return 'de';
  }
}

let current: Lang = deviceLang();

export function getLang() {
  return current;
}

/** Locale für Datums- und Zahlenformate */
export function locale() {
  return { de: 'de-DE', en: 'en-GB', es: 'es-ES', fr: 'fr-FR' }[current];
}

/** Übersetzen. Platzhalter wie {n} werden ersetzt. */
export function t(text: string, vars?: Record<string, string | number | null | undefined>) {
  let out = current === 'de' ? text : (DICTS[current][text] ?? text);
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v ?? ''));
  return out;
}

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: current, setLang: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => (v && ['de', 'en', 'es', 'fr'].includes(v) ? (v as Lang) : deviceLang()))
      .catch(() => deviceLang())
      .then((l) => {
        current = l;
        setLangState(l);
      });
  }, []);
  if (!lang) return null;
  const setLang = (l: Lang) => {
    current = l;
    AsyncStorage.setItem(KEY, l).catch(() => {});
    setLangState(l);
  };
  // key: bei Sprachwechsel wird alles neu aufgebaut, damit jeder Text die neue Sprache nutzt
  return (
    <Ctx.Provider value={{ lang, setLang }} key={lang}>
      {children}
    </Ctx.Provider>
  );
}

export const useI18n = () => useContext(Ctx);

/** Objekt, dessen Texte beim Lesen übersetzt werden (für Konstanten wie MEAL_LABELS). */
export function localized<T extends Record<string, string>>(o: T): T {
  const out = {} as T;
  for (const k of Object.keys(o)) Object.defineProperty(out, k, { get: () => t(o[k]), enumerable: true });
  return out;
}

/** Liste von Texten, die beim Lesen übersetzt werden. */
export function localizedList(list: string[]): string[] {
  return new Proxy(list, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      return typeof prop === 'string' && /^\d+$/.test(prop) && typeof v === 'string' ? t(v) : v;
    },
  });
}

/** Objekte, deren angegebene Textfelder beim Lesen übersetzt werden. */
export function localizedFields<T extends object>(list: T[], fields: (keyof T)[]): T[] {
  return list.map((item) => {
    const copy = { ...item };
    for (const f of fields) {
      const v = item[f];
      if (typeof v === 'string') Object.defineProperty(copy, f, { get: () => t(v), enumerable: true });
    }
    return copy;
  });
}
