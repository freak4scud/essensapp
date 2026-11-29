import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, C, Card, Chip, Empty, H2, Input, Loading, Muted, Row, Screen } from '@/components/ui';
import {
  addRecipesToShopping,
  bringSync,
  DEFAULT_PANTRY,
  importRecipeFromUrl,
  rememberSite,
  itemLabel,
  saveRecipe,
  sendToBring,
  shareList,
  useLiveQuery,
} from '@/lib/api';
import { setChecked, loadShopping } from '@/lib/offline';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { Recipe, ShoppingItem } from '@/lib/types';
import { AISLE_ORDER, guessAisle, parseIngredient } from '../../../supabase/functions/_shared/food';
import { t } from '@/lib/i18n';

type BringStatus = { linked: boolean; listName: string | null; hasList: boolean };

export default function Einkauf() {
  const { family } = useSession();
  const familyId = family!.id;
  const [text, setText] = useState('');
  const [bringBusy, setBringBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [bringStatus, setBringStatus] = useState<BringStatus | null>(null);

  const { data, loading, reload, setData } = useLiveQuery(() => loadShopping(familyId), [familyId], ['shopping_items']);
  const items = useMemo(() => data?.items ?? [], [data]);
  const offline = !!data?.offline;

  useFocusEffect(
    useCallback(() => {
      bringSync<BringStatus>(familyId, 'status')
        .then(setBringStatus)
        .catch(() => setBringStatus(null));
    }, [familyId]),
  );

  const open = useMemo(() => items.filter((i) => !i.checked), [items]);
  const checked = useMemo(() => items.filter((i) => i.checked), [items]);
  const groups = useMemo(() => {
    const g = new Map<string, ShoppingItem[]>();
    for (const i of open) g.set(i.category, [...(g.get(i.category) ?? []), i]);
    return [...g.entries()].sort((a, b) => AISLE_ORDER.indexOf(a[0]) - AISLE_ORDER.indexOf(b[0]));
  }, [open]);
  const staples = (family!.staples ?? []).filter((s) => !open.some((i) => i.name.toLowerCase() === s.toLowerCase()));

  async function insertLines(lines: string[]) {
    if (!lines.length) return;
    const rows = lines.map((l) => {
      const p = parseIngredient(l);
      return { family_id: familyId, name: p.name, amount: p.amount, unit: p.unit, category: guessAisle(p.name) };
    });
    const { error } = await supabase.from('shopping_items').insert(rows);
    if (error)
      return Alert.alert(t('Hoppla'), offline ? t('Ohne Verbindung kann nichts hinzugefügt werden. Abhaken geht aber.') : errorText(error));
    reload();
  }

  /** Rezept-Link einfügen: Rezept laden, in der Sammlung speichern, Zutaten auf die Liste. */
  async function addFromLink(url: string) {
    const draft = await importRecipeFromUrl(url);
    const { data: existing } = await supabase
      .from('recipes')
      .select('*')
      .eq('family_id', familyId)
      .eq('source_url', draft.source_url ?? url)
      .maybeSingle();
    const recipe = (existing as Recipe | null) ?? (await saveRecipe(familyId, draft));
    if (!existing) rememberSite(familyId, draft.source_url ?? url);
    const n = await addRecipesToShopping(familyId, [{ recipe, servings: recipe.servings || 4 }], family!.pantry ?? DEFAULT_PANTRY);
    return { title: recipe.title, n, isNew: !existing };
  }

  async function add() {
    const parts = text
      .split(/\n|,(?!\d)|\s+(?=https?:\/\/)/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const links = parts.filter((p) => /^https?:\/\//i.test(p));
    const lines = parts.filter((p) => !/^https?:\/\//i.test(p));
    setAdding(true);
    try {
      const done: string[] = [];
      for (const url of links) {
        const r = await addFromLink(url);
        done.push(t('„{title}“: {n} Zutaten', { title: r.title, n: r.n }) + (r.isNew ? t(' (Rezept gespeichert)') : ''));
      }
      await insertLines(lines);
      setText('');
      reload();
      if (done.length) Alert.alert(t('Auf der Liste'), done.join('\n'));
    } catch (e) {
      Alert.alert(t('Link konnte nicht gelesen werden'), errorText(e));
    } finally {
      setAdding(false);
    }
  }

  async function toggle(item: ShoppingItem) {
    const next = items.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i));
    setData((d) => ({ items: next, offline: d?.offline ?? false }));
    const ok = await setChecked(familyId, next, item.id, !item.checked);
    if (!ok) setData({ items: next, offline: true });
  }

  async function clearChecked() {
    await supabase.from('shopping_items').delete().eq('family_id', familyId).eq('checked', true);
    reload();
  }

  async function clearAll() {
    Alert.alert(t('Ganze Liste leeren?'), t('Alle Einträge werden gelöscht.'), [
      { text: t('Abbrechen'), style: 'cancel' },
      {
        text: t('Leeren'),
        style: 'destructive',
        onPress: async () => {
          await supabase.from('shopping_items').delete().eq('family_id', familyId);
          reload();
        },
      },
    ]);
  }

  async function bringDeeplink() {
    setBringBusy(true);
    try {
      await sendToBring(familyId, open);
    } catch (e) {
      Alert.alert(t('Bring! nicht erreichbar'), errorText(e) + '\n\n' + t('Alternativ kannst du die Liste teilen.'));
    } finally {
      setBringBusy(false);
    }
  }

  async function bringDirect() {
    setBringBusy(true);
    try {
      const r = await bringSync<{ ok: number; total: number; listName: string | null }>(familyId, 'push', {
        items: open.map((i) => {
          const spec = itemLabel(i).replace(i.name, '').trim();
          return { name: i.name, spec };
        }),
      });
      const done = () =>
        Alert.alert(
          t('Erledigt'),
          t('{ok} von {total} Einträgen sind in deiner Bring!-Liste „{list}“. Sollen sie hier als erledigt markiert werden?', {
            ok: r.ok,
            total: r.total,
            list: r.listName ?? '',
          }),
          [
            { text: t('Nein'), style: 'cancel' },
            {
              text: t('Ja'),
              onPress: async () => {
                await supabase
                  .from('shopping_items')
                  .update({ checked: true })
                  .in(
                    'id',
                    open.map((i) => i.id),
                  );
                reload();
              },
            },
          ],
        );
      done();
    } catch (e) {
      Alert.alert(t('Bring! hat nicht geklappt'), errorText(e) + '\n\n' + t('Du kannst stattdessen „Über Bring!-Link“ nutzen.'));
    } finally {
      setBringBusy(false);
    }
  }

  const direct = bringStatus?.linked && bringStatus.hasList;

  return (
    <Screen>
      {offline && (
        <Card style={{ backgroundColor: '#FFF4E5', borderColor: '#F5C27A' }}>
          <Text style={{ color: C.text }}>
            {t('📴 Keine Verbindung. Du siehst die zuletzt geladene Liste. Abhaken wird gemerkt und später übertragen.')}
          </Text>
        </Card>
      )}

      <Card>
        <Input
          value={text}
          onChangeText={setText}
          placeholder={t('z. B. 2 l Milch, Brot oder Rezept-Link einfügen')}
          onSubmitEditing={add}
          returnKeyType="done"
        />
        <Button title={t('Hinzufügen')} onPress={add} loading={adding} />
        <Muted style={{ fontSize: 13 }}>{t('Tipp: Einen Link von Chefkoch & Co. einfügen, dann landen alle Zutaten auf der Liste.')}</Muted>
        {staples.length > 0 && (
          <>
            <Muted style={{ fontSize: 13 }}>{t('Immer wieder gebraucht (tippen zum Hinzufügen):')}</Muted>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {staples.map((s) => (
                <Chip key={s} label={`+ ${s}`} onPress={() => insertLines([s])} />
              ))}
            </View>
          </>
        )}
      </Card>

      {open.length > 0 && (
        <View style={{ gap: 8 }}>
          {direct ? (
            <Button
              title={t('🛒 Direkt in Bring! („{list}“)', { list: bringStatus!.listName ?? t('Liste') })}
              onPress={bringDirect}
              loading={bringBusy}
            />
          ) : null}
          <Row>
            <Button
              style={{ flex: 1 }}
              variant={direct ? 'secondary' : 'primary'}
              title={direct ? t('Über Bring!-Link') : t('An Bring! senden')}
              onPress={bringDeeplink}
              loading={!direct && bringBusy}
            />
            <Button style={{ flex: 1 }} variant="secondary" title={t('Teilen')} onPress={() => shareList(open)} />
          </Row>
        </View>
      )}

      {loading && !data ? (
        <Loading />
      ) : open.length === 0 && checked.length === 0 ? (
        <Empty emoji="🛒" text={t('Die Einkaufsliste ist leer. Im Wochenplan oder bei einem Rezept auf „Einkaufen“ tippen.')} />
      ) : (
        <>
          {groups.map(([cat, list]) => (
            <View key={cat} style={{ gap: 4 }}>
              <H2>{t(cat)}</H2>
              <Card style={{ gap: 0, paddingVertical: 4 }}>
                {list.map((i, idx) => (
                  <Pressable
                    key={i.id}
                    onPress={() => toggle(i)}
                    style={{
                      flexDirection: 'row',
                      gap: 10,
                      alignItems: 'center',
                      paddingVertical: 11,
                      borderTopWidth: idx ? 1 : 0,
                      borderTopColor: C.border,
                    }}>
                    <Text style={{ fontSize: 20, color: C.primary }}>○</Text>
                    <Text style={{ fontSize: 16, color: C.text, flex: 1 }}>{itemLabel(i)}</Text>
                  </Pressable>
                ))}
              </Card>
            </View>
          ))}
          {checked.length > 0 && (
            <View style={{ gap: 4 }}>
              <H2 right={<Button small variant="ghost" title={t('Erledigte löschen')} onPress={clearChecked} />}>
                {t('Im Wagen ({n})', { n: checked.length })}
              </H2>
              <Card style={{ gap: 0, paddingVertical: 4 }}>
                {checked.map((i, idx) => (
                  <Pressable
                    key={i.id}
                    onPress={() => toggle(i)}
                    style={{
                      flexDirection: 'row',
                      gap: 10,
                      alignItems: 'center',
                      paddingVertical: 9,
                      borderTopWidth: idx ? 1 : 0,
                      borderTopColor: C.border,
                    }}>
                    <Text style={{ fontSize: 20, color: C.green }}>✓</Text>
                    <Text style={{ fontSize: 15, color: C.muted, textDecorationLine: 'line-through', flex: 1 }}>{itemLabel(i)}</Text>
                  </Pressable>
                ))}
              </Card>
            </View>
          )}
          <Button variant="ghost" title={t('Ganze Liste leeren')} onPress={clearAll} />
          <Muted>
            {direct
              ? t('„Direkt in Bring!“ schreibt alle offenen Einträge in eure verbundene Bring!-Liste.')
              : t(
                  '„An Bring!“ öffnet die Bring!-App mit allen offenen Einträgen. Dort wählst du die Liste und tippst auf „Hinzufügen“. Unter Familie kannst du Bring! auch direkt verbinden.',
                )}
          </Muted>
          {!bringStatus?.linked && (
            <Button variant="ghost" small title={t('Bring! direkt verbinden ›')} onPress={() => router.navigate('/familie')} />
          )}
        </>
      )}
    </Screen>
  );
}
