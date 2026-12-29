import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

/**
 * Prüft, ob es eine neuere Version der App gibt.
 * Die Webseite legt dafür bei jedem Bau eine version.json ab (scripts/build-web.mjs):
 *   android  Version der APK, die dort zum Download liegt
 *   web      Kennung der Web-App (ändert sich nur, wenn sich die App ändert)
 */
const SITE = 'https://freak4scud.github.io/essensapp';
const APK_URL = `${SITE}/downloads/essensplan.apk`;
const CHECK_EVERY = 10 * 60 * 1000;

type VersionInfo = { android?: string | null; web?: string | null };

/** Vergleicht Versionen wie 1.10.0 und 1.9.3 Zahl für Zahl. */
export function isNewer(latest: string, current: string) {
  const a = latest.split('.').map(Number);
  const b = current.split('.').map(Number);
  if ([...a, ...b].some(Number.isNaN)) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

/** Kennung der gerade laufenden Web-App (steht als Meta-Angabe in der Seite). */
function runningBuild() {
  return document.querySelector('meta[name="app-build"]')?.getAttribute('content');
}

async function checkForUpdate() {
  // Web-App: version.json liegt eine Ebene über /app, egal auf welcher Domain
  const web = Platform.OS === 'web';
  const base = web ? window.location.origin + (process.env.EXPO_BASE_URL ?? '').replace(/\/app$/, '') : SITE;
  const res = await fetch(`${base}/version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`version.json: ${res.status}`);
  const info = (await res.json()) as VersionInfo;
  if (web) {
    const running = runningBuild();
    return !!info.web && !!running && info.web !== running;
  }
  const current = Constants.expoConfig?.version;
  return Platform.OS === 'android' && !!info.android && !!current && isNewer(info.android, current);
}

/** true, sobald eine neue Version bereitsteht. Prüft beim Start und bei jeder Rückkehr in die App. */
export function useUpdateAvailable() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (__DEV__) return;
    let alive = true;
    let last = 0;
    const check = () => {
      if (Date.now() - last < CHECK_EVERY) return;
      last = Date.now();
      checkForUpdate()
        .then((v) => alive && setAvailable(v))
        // offline: Stand behalten, bei der nächsten Rückkehr erneut versuchen
        .catch(() => (last = 0));
    };
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return available;
}

/** Web-App: neu laden. Android: neue APK laden, Android installiert sie über die alte Version. */
export async function startUpdate() {
  if (Platform.OS === 'web') window.location.reload();
  else await Linking.openURL(APK_URL);
}
