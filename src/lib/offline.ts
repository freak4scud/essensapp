import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from './supabase';
import type { ShoppingItem } from './types';

/**
 * Offline-Einkaufsliste: Im Supermarkt ist der Empfang oft schlecht.
 * Die Liste wird lokal zwischengespeichert, Abhaken wird in einer Warteschlange
 * gemerkt und beim nächsten Kontakt zum Server nachgeholt.
 */
type Pending = { id: string; checked: boolean };

const listKey = (familyId: string) => `shopping:list:${familyId}`;
const queueKey = (familyId: string) => `shopping:queue:${familyId}`;

async function readJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJSON(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Speicher voll oder nicht verfügbar: dann eben ohne Offline-Kopie
  }
}

export async function pendingCount(familyId: string) {
  return (await readJSON<Pending[]>(queueKey(familyId), [])).length;
}

/** Holt gemerkte Änderungen nach. Gibt zurück, wie viele noch offen sind. */
export async function flushQueue(familyId: string) {
  const queue = await readJSON<Pending[]>(queueKey(familyId), []);
  const left: Pending[] = [];
  for (const p of queue) {
    const { error } = await supabase.from('shopping_items').update({ checked: p.checked }).eq('id', p.id);
    if (error) left.push(p);
  }
  await writeJSON(queueKey(familyId), left);
  return left.length;
}

/** Lädt die Liste vom Server, sonst aus dem Zwischenspeicher. */
export async function loadShopping(familyId: string): Promise<{ items: ShoppingItem[]; offline: boolean }> {
  await flushQueue(familyId).catch(() => 0);
  try {
    const { data, error } = await supabase.from('shopping_items').select('*').eq('family_id', familyId).order('created_at');
    if (error) throw error;
    const items = (data ?? []) as ShoppingItem[];
    // noch nicht übertragene Haken über die Serverdaten legen
    const queue = await readJSON<Pending[]>(queueKey(familyId), []);
    const merged = items.map((i) => {
      const p = queue.find((q) => q.id === i.id);
      return p ? { ...i, checked: p.checked } : i;
    });
    await writeJSON(listKey(familyId), merged);
    return { items: merged, offline: false };
  } catch {
    return { items: await readJSON<ShoppingItem[]>(listKey(familyId), []), offline: true };
  }
}

/** Abhaken: sofort lokal, Server wenn möglich, sonst Warteschlange. */
export async function setChecked(familyId: string, items: ShoppingItem[], id: string, checked: boolean) {
  await writeJSON(listKey(familyId), items);
  try {
    const { error } = await supabase.from('shopping_items').update({ checked }).eq('id', id);
    if (error) throw error;
    return true;
  } catch {
    const queue = (await readJSON<Pending[]>(queueKey(familyId), [])).filter((q) => q.id !== id);
    await writeJSON(queueKey(familyId), [...queue, { id, checked }]);
    return false;
  }
}
