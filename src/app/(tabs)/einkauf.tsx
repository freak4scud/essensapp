import { useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Button, C, Card, Empty, H2, Input, Loading, Muted, Row, Screen } from '@/components/ui';
import { itemLabel, sendToBring, shareList, useLiveQuery } from '@/lib/api';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { ShoppingItem } from '@/lib/types';
import { AISLE_ORDER, guessAisle, parseIngredient } from '../../../supabase/functions/_shared/food';

export default function Einkauf() {
  const { family } = useSession();
  const familyId = family!.id;
  const [text, setText] = useState('');
  const [bringBusy, setBringBusy] = useState(false);

  const { data, loading, reload, setData } = useLiveQuery(
    async () => {
      const { data } = await supabase.from('shopping_items').select('*').eq('family_id', familyId).order('created_at');
      return (data ?? []) as ShoppingItem[];
    },
    [familyId],
    ['shopping_items'],
  );

  const open = useMemo(() => (data ?? []).filter((i) => !i.checked), [data]);
  const checked = useMemo(() => (data ?? []).filter((i) => i.checked), [data]);
  const groups = useMemo(() => {
    const g = new Map<string, ShoppingItem[]>();
    for (const i of open) g.set(i.category, [...(g.get(i.category) ?? []), i]);
    return [...g.entries()].sort((a, b) => AISLE_ORDER.indexOf(a[0]) - AISLE_ORDER.indexOf(b[0]));
  }, [open]);

  async function add() {
    const lines = text
      .split(/\n|,(?!\d)/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const rows = lines.map((l) => {
      const p = parseIngredient(l);
      return { family_id: familyId, name: p.name, amount: p.amount, unit: p.unit, category: guessAisle(p.name) };
    });
    const { error } = await supabase.from('shopping_items').insert(rows);
    if (error) return Alert.alert('Hoppla', errorText(error));
    setText('');
    reload();
  }

  async function toggle(item: ShoppingItem) {
    // sofort anzeigen, dann speichern
    setData((d) => (d ?? []).map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)));
    await supabase.from('shopping_items').update({ checked: !item.checked }).eq('id', item.id);
  }

  async function clearChecked() {
    await supabase.from('shopping_items').delete().eq('family_id', familyId).eq('checked', true);
    reload();
  }

  async function clearAll() {
    Alert.alert('Ganze Liste leeren?', 'Alle Einträge werden gelöscht.', [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Leeren',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('shopping_items').delete().eq('family_id', familyId);
          reload();
        },
      },
    ]);
  }

  async function bring() {
    setBringBusy(true);
    try {
      await sendToBring(familyId, open);
    } catch (e) {
      Alert.alert('Bring! nicht erreichbar', errorText(e) + '\n\nAlternativ kannst du die Liste teilen.');
    } finally {
      setBringBusy(false);
    }
  }

  return (
    <Screen>
      <Card>
        <Input
          value={text}
          onChangeText={setText}
          placeholder="Hinzufügen, z. B. 2 l Milch, Brot"
          onSubmitEditing={add}
          returnKeyType="done"
        />
        <Button title="Hinzufügen" onPress={add} />
      </Card>

      {open.length > 0 && (
        <Row>
          <Button style={{ flex: 1 }} title="An Bring! senden" onPress={bring} loading={bringBusy} />
          <Button style={{ flex: 1 }} variant="secondary" title="Teilen" onPress={() => shareList(open)} />
        </Row>
      )}

      {loading && !data ? (
        <Loading />
      ) : open.length === 0 && checked.length === 0 ? (
        <Empty emoji="🛒" text="Die Einkaufsliste ist leer. Im Wochenplan oder bei einem Rezept auf „Einkaufen“ tippen." />
      ) : (
        <>
          {groups.map(([cat, items]) => (
            <View key={cat} style={{ gap: 4 }}>
              <H2>{cat}</H2>
              <Card style={{ gap: 0, paddingVertical: 4 }}>
                {items.map((i, idx) => (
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
              <H2 right={<Button small variant="ghost" title="Erledigte löschen" onPress={clearChecked} />}>Im Wagen ({checked.length})</H2>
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
          <Button variant="ghost" title="Ganze Liste leeren" onPress={clearAll} />
          <Muted>
            „An Bring!“ öffnet die Bring!-App mit allen offenen Einträgen. Dort wählst du die Liste und tippst auf „Hinzufügen“.
          </Muted>
        </>
      )}
    </Screen>
  );
}
