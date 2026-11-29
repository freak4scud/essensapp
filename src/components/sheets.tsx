import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Recipe } from '@/lib/types';
import { Button, C, CategoryBadge, Input, Muted, RecipeThumb, Row } from './ui';
import { t } from '@/lib/i18n';

export type SheetOption = { label: string; onPress: () => void; danger?: boolean };

/** Einfaches Auswahlmenü von unten (funktioniert auf iOS und Android gleich). */
export function ActionSheet({
  visible,
  title,
  options,
  onClose,
}: {
  visible: boolean;
  title?: string;
  options: SheetOption[];
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: '#0006', justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable
          style={{ backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 36, gap: 4 }}>
          {title ? <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 8, color: C.text }}>{title}</Text> : null}
          {options.map((o) => (
            <Pressable
              key={o.label}
              onPress={() => {
                onClose();
                o.onPress();
              }}
              style={({ pressed }) => ({
                paddingVertical: 14,
                opacity: pressed ? 0.6 : 1,
                borderBottomWidth: 1,
                borderBottomColor: C.border,
              })}>
              <Text style={{ fontSize: 16, color: o.danger ? C.danger : C.text }}>{o.label}</Text>
            </Pressable>
          ))}
          <Button title={t('Abbrechen')} variant="ghost" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Rezept auswählen (mit Suche) oder freien Text eingeben. */
export function RecipePicker({
  visible,
  recipes,
  onPick,
  onFreeText,
  onClose,
  title = 'Gericht wählen',
}: {
  visible: boolean;
  recipes: Recipe[];
  onPick: (r: Recipe) => void;
  onFreeText?: (text: string) => void;
  onClose: () => void;
  title?: string;
}) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? recipes.filter((r) => r.title.toLowerCase().includes(s) || r.tags.some((tag) => tag.includes(s))) : recipes;
  }, [q, recipes]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ padding: 16, gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 20, fontWeight: '700', color: C.text }}>{title}</Text>
            <Button title={t('Schließen')} variant="ghost" small onPress={onClose} />
          </Row>
          <Input value={q} onChangeText={setQ} placeholder={t('Suchen oder eigenes Gericht eintippen')} />
          {onFreeText && !q.trim() ? (
            <Row style={{ flexWrap: 'wrap' }}>
              {[t('🍲 Reste'), t('🍕 Auswärts / bestellen'), t('🥪 Abendbrot')].map((x) => (
                <Button key={x} small variant="secondary" title={x} onPress={() => onFreeText(x.slice(x.indexOf(' ') + 1))} />
              ))}
            </Row>
          ) : null}
          {onFreeText && q.trim() ? (
            <Button
              variant="secondary"
              title={t('„{q}“ ohne Rezept eintragen', { q: q.trim() })}
              onPress={() => {
                onFreeText(q.trim());
                setQ('');
              }}
            />
          ) : null}
        </View>
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 8 }}
          ListEmptyComponent={<Muted>{t('Keine Rezepte gefunden.')}</Muted>}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onPick(item);
                setQ('');
              }}
              style={({ pressed }) => ({
                backgroundColor: C.card,
                borderRadius: 14,
                padding: 10,
                flexDirection: 'row',
                gap: 12,
                alignItems: 'center',
                opacity: pressed ? 0.7 : 1,
                borderWidth: 1,
                borderColor: C.border,
              })}>
              <RecipeThumb uri={item.image_url} size={48} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontWeight: '600', color: C.text }} numberOfLines={2}>
                  {item.title}
                </Text>
                <CategoryBadge category={item.category} />
              </View>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}
