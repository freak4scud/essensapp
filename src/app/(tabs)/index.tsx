import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { ActionSheet, RecipePicker, type SheetOption } from '@/components/sheets';
import { Button, C, CATEGORY_STYLE, Card, H2, Loading, Muted, RecipeThumb, Row, Screen } from '@/components/ui';
import { addRecipesToShopping, fetchRecipes, useLiveQuery } from '@/lib/api';
import { addDays, formatDayMonth, startOfWeek, toISODate, WEEKDAYS, weekDays, weekLabel } from '@/lib/dates';
import { weekBalance } from '@/lib/planner';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { PlanEntry, Recipe } from '@/lib/types';

export default function Woche() {
  const { family, members, memberName } = useSession();
  const familyId = family!.id;
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const days = useMemo(() => weekDays(monday), [monday]);
  const [pickerDay, setPickerDay] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ title: string; options: SheetOption[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, reload } = useLiveQuery(
    async () => {
      const [entries, recipes] = await Promise.all([
        supabase.from('meal_plan_entries').select('*').eq('family_id', familyId).gte('day', days[0]).lte('day', days[6]),
        fetchRecipes(familyId),
      ]);
      return { entries: (entries.data ?? []) as PlanEntry[], recipes };
    },
    [familyId, days[0]],
    ['meal_plan_entries'],
  );

  const recipesById = useMemo(() => new Map((data?.recipes ?? []).map((r) => [r.id, r])), [data]);
  const entryOf = (day: string) => data?.entries.find((e) => e.day === day && e.meal === 'abend');
  const planned = (data?.entries ?? []).map((e) => (e.recipe_id ? recipesById.get(e.recipe_id) : undefined)).filter(Boolean) as Recipe[];
  const balance = weekBalance(planned);
  const today = toISODate(new Date());

  async function setEntry(day: string, recipe: Recipe | null, title?: string) {
    const { error } = await supabase.from('meal_plan_entries').upsert(
      {
        family_id: familyId,
        day,
        meal: 'abend',
        recipe_id: recipe?.id ?? null,
        title: recipe?.title ?? title ?? 'Gericht',
        servings: Math.max(members.length, 2),
      },
      { onConflict: 'family_id,day,meal' },
    );
    if (error) Alert.alert('Hoppla', errorText(error));
    // Wunsch zu diesem Rezept als erfüllt markieren
    if (recipe) await supabase.from('wishes').update({ fulfilled: true }).eq('family_id', familyId).eq('recipe_id', recipe.id);
    reload();
  }

  function openMenu(day: string, entry: PlanEntry) {
    const options: SheetOption[] = [];
    if (entry.recipe_id) options.push({ label: '📖 Rezept ansehen', onPress: () => router.push(`/rezept/${entry.recipe_id}`) });
    options.push({ label: '🔁 Anderes Gericht', onPress: () => setPickerDay(day) });
    options.push({
      label: '👩‍🍳 Wer kocht?',
      onPress: () =>
        setMenu({
          title: 'Wer kocht?',
          options: [
            ...members.map((m) => ({
              label: `${m.avatar_emoji} ${m.display_name}`,
              onPress: async () => {
                await supabase.from('meal_plan_entries').update({ cook_id: m.id }).eq('id', entry.id);
                reload();
              },
            })),
            {
              label: 'Niemand festgelegt',
              onPress: async () => {
                await supabase.from('meal_plan_entries').update({ cook_id: null }).eq('id', entry.id);
                reload();
              },
            },
          ],
        }),
    });
    options.push({
      label: '🗑 Entfernen',
      danger: true,
      onPress: async () => {
        await supabase.from('meal_plan_entries').delete().eq('id', entry.id);
        reload();
      },
    });
    setMenu({ title: `${WEEKDAYS[days.indexOf(day)]}: ${entry.title}`, options });
  }

  async function shopWeek() {
    const items = (data?.entries ?? [])
      .filter((e) => e.recipe_id && e.day >= today)
      .map((e) => ({ recipe: recipesById.get(e.recipe_id!)!, servings: e.servings }))
      .filter((x) => x.recipe);
    if (!items.length) return Alert.alert('Nichts zu tun', 'In dieser Woche sind ab heute keine Rezepte geplant.');
    setBusy(true);
    try {
      const n = await addRecipesToShopping(familyId, items, family!.pantry);
      Alert.alert(
        'Auf der Einkaufsliste',
        `${n} Zutaten aus ${items.length} Rezepten hinzugefügt. Was ihr laut Vorrat im Haus habt, habe ich weggelassen.`,
        [{ text: 'OK' }, { text: 'Zur Liste', onPress: () => router.push('/einkauf') }],
      );
    } catch (e) {
      Alert.alert('Hoppla', errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button small variant="ghost" title="‹ Vorher" onPress={() => setMonday(addDays(monday, -7))} />
        <Pressable onPress={() => setMonday(startOfWeek(new Date()))}>
          <Text style={{ fontWeight: '700', color: C.text }}>{weekLabel(monday)}</Text>
        </Pressable>
        <Button small variant="ghost" title="Nächste ›" onPress={() => setMonday(addDays(monday, 7))} />
      </Row>

      <Row>
        <Button
          style={{ flex: 1 }}
          title="✨ Woche vorschlagen"
          onPress={() => router.push({ pathname: '/vorschlag', params: { week: days[0] } })}
        />
        <Button style={{ flex: 1 }} variant="secondary" title="🛒 Einkaufen" onPress={shopWeek} loading={busy} />
      </Row>

      {loading && !data ? (
        <Loading />
      ) : (
        days.map((day, i) => {
          const entry = entryOf(day);
          const recipe = entry?.recipe_id ? recipesById.get(entry.recipe_id) : undefined;
          const isToday = day === today;
          return (
            <Card
              key={day}
              style={isToday ? { borderColor: C.primary, borderWidth: 2 } : undefined}
              onPress={() => (entry ? openMenu(day, entry) : setPickerDay(day))}>
              <Row>
                <View style={{ width: 54 }}>
                  <Text style={{ fontWeight: '700', color: isToday ? C.primary : C.text }}>{WEEKDAYS[i].slice(0, 2)}</Text>
                  <Muted>{formatDayMonth(day)}</Muted>
                </View>
                {entry ? (
                  <>
                    <RecipeThumb uri={recipe?.image_url} emoji={recipe ? CATEGORY_STYLE[recipe.category].emoji : '🍽️'} size={48} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '600', color: C.text }} numberOfLines={2}>
                        {entry.title}
                      </Text>
                      <Muted>
                        {recipe ? CATEGORY_STYLE[recipe.category].label : 'ohne Rezept'}
                        {recipe?.total_minutes ? ` · ${recipe.total_minutes} Min.` : ''}
                        {entry.cook_id ? ` · 👩‍🍳 ${memberName(entry.cook_id)}` : ''}
                      </Muted>
                    </View>
                  </>
                ) : (
                  <Muted style={{ flex: 1 }}>+ Gericht eintragen</Muted>
                )}
              </Row>
            </Card>
          );
        })
      )}

      {planned.length > 0 && (
        <Card>
          <H2>Ausgewogenheit</H2>
          <Muted>
            🥩 {balance.counts.redMeat} · 🍗 {planned.filter((r) => r.category === 'gefluegel').length} · 🐟 {balance.counts.fish} · 🥕{' '}
            {balance.counts.veg}
          </Muted>
          {balance.tips.length ? (
            balance.tips.map((t) => (
              <Text key={t} style={{ color: C.text }}>
                • {t}
              </Text>
            ))
          ) : (
            <Text style={{ color: C.green }}>Gute Mischung diese Woche 👍</Text>
          )}
        </Card>
      )}

      <RecipePicker
        visible={!!pickerDay}
        recipes={data?.recipes ?? []}
        title={pickerDay ? `${WEEKDAYS[days.indexOf(pickerDay)]}, ${formatDayMonth(pickerDay)}` : ''}
        onClose={() => setPickerDay(null)}
        onPick={(r) => {
          const d = pickerDay!;
          setPickerDay(null);
          setEntry(d, r);
        }}
        onFreeText={(t) => {
          const d = pickerDay!;
          setPickerDay(null);
          setEntry(d, null, t);
        }}
      />
      <ActionSheet visible={!!menu} title={menu?.title} options={menu?.options ?? []} onClose={() => setMenu(null)} />
    </Screen>
  );
}
