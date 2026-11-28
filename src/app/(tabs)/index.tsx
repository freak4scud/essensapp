import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { ActionSheet, RecipePicker, type SheetOption } from '@/components/sheets';
import { Button, C, CATEGORY_STYLE, Card, H2, Loading, Muted, RecipeThumb, Row, Screen } from '@/components/ui';
import { addRecipesToShopping, fetchRecipes, loadPlannerInput, useLiveQuery } from '@/lib/api';
import { addDays, formatDayMonth, fromISODate, startOfWeek, toISODate, WEEKDAYS, weekDays, weekLabel } from '@/lib/dates';
import { fitsMeal, MEAL_LABELS, MEAL_ORDER, MEAL_SHORT, suggestWeek, weekBalance, weekStats, type Meal } from '@/lib/planner';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { PlanEntry, Rating, Recipe } from '@/lib/types';

type Poll = { id: string; day: string; meal: Meal; recipe_ids: string[]; closed: boolean };
type Template = { id: string; name: string; entries: { weekday: number; meal: Meal; recipe_id: string | null; title: string }[] };

export default function Woche() {
  const { family, members, memberName, userId } = useSession();
  const familyId = family!.id;
  const meals = MEAL_ORDER.filter((m) => (family!.meals_enabled ?? ['abend']).includes(m));
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const days = useMemo(() => weekDays(monday), [monday]);
  const [picker, setPicker] = useState<{ day: string; meal: Meal } | null>(null);
  const [menu, setMenu] = useState<{ title: string; options: SheetOption[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const today = toISODate(new Date());
  const yesterday = toISODate(addDays(new Date(), -1));

  const { data, loading, reload } = useLiveQuery(
    async () => {
      const nextMonday = toISODate(addDays(startOfWeek(new Date()), 7));
      const [entries, recipes, polls, templates, myRatings, nextWeek] = await Promise.all([
        supabase
          .from('meal_plan_entries')
          .select('*')
          .eq('family_id', familyId)
          .gte('day', [days[0], yesterday].sort()[0])
          .lte('day', days[6]),
        fetchRecipes(familyId),
        supabase.from('polls').select('*').eq('family_id', familyId).eq('closed', false),
        supabase.from('week_templates').select('*').eq('family_id', familyId).order('created_at', { ascending: false }),
        supabase.from('ratings').select('recipe_id, user_id, stars').eq('user_id', userId!),
        supabase.from('meal_plan_entries').select('id', { count: 'exact', head: true }).eq('family_id', familyId).gte('day', nextMonday),
      ]);
      return {
        entries: (entries.data ?? []) as PlanEntry[],
        recipes,
        polls: (polls.data ?? []) as Poll[],
        templates: (templates.data ?? []) as Template[],
        myRatings: (myRatings.data ?? []) as Rating[],
        nextWeekCount: nextWeek.count ?? 0,
      };
    },
    [familyId, days[0]],
    ['meal_plan_entries', 'polls'],
  );

  const recipesById = useMemo(() => new Map((data?.recipes ?? []).map((r) => [r.id, r])), [data]);
  const weekEntries = (data?.entries ?? []).filter((e) => e.day >= days[0] && e.day <= days[6]);
  const entryOf = (day: string, meal: Meal) => weekEntries.find((e) => e.day === day && e.meal === meal);
  const pollOf = (day: string, meal: Meal) => data?.polls.find((p) => p.day === day && p.meal === meal);
  const mainPlanned = weekEntries
    .filter((e) => e.meal !== 'fruehstueck' && e.recipe_id)
    .map((e) => recipesById.get(e.recipe_id!))
    .filter(Boolean) as Recipe[];
  const balance = weekBalance(mainPlanned, family!.balance);
  const stats = weekStats(
    weekEntries
      .filter((e) => e.recipe_id && recipesById.get(e.recipe_id))
      .map((e) => ({ recipe: recipesById.get(e.recipe_id!)!, servings: e.servings })),
  );

  // Erinnerungen in der App
  const reminders: { text: string; action?: () => void; actionLabel?: string }[] = [];
  if (data) {
    for (const e of data.entries.filter((x) => x.day === today && x.cook_id === userId)) {
      reminders.push({
        text: `👩‍🍳 Du kochst heute (${MEAL_LABELS[e.meal as Meal]}): ${e.title}`,
        action: e.recipe_id ? () => router.push(`/kochmodus/${e.recipe_id}`) : undefined,
        actionLabel: 'Kochmodus',
      });
    }
    for (const e of data.entries.filter((x) => x.day === yesterday && x.recipe_id && x.meal !== 'fruehstueck')) {
      if (!data.myRatings.some((r) => r.recipe_id === e.recipe_id))
        reminders.push({
          text: `⭐ Wie war gestern „${e.title}“?`,
          action: () => router.push(`/rezept/${e.recipe_id}`),
          actionLabel: 'Bewerten',
        });
    }
    const wd = new Date().getDay();
    if ((wd === 0 || wd >= 5) && data.nextWeekCount === 0)
      reminders.push({
        text: '📅 Für nächste Woche ist noch nichts geplant.',
        action: () => router.push({ pathname: '/vorschlag', params: { week: toISODate(addDays(startOfWeek(new Date()), 7)) } }),
        actionLabel: 'Vorschlagen',
      });
    for (const p of data.polls)
      reminders.push({
        text: `🗳 Abstimmung für ${formatDayMonth(p.day)} läuft`,
        action: () => router.push(`/abstimmung/${p.id}`),
        actionLabel: 'Abstimmen',
      });
  }

  async function setEntry(day: string, meal: Meal, recipe: Recipe | null, title?: string) {
    const { error } = await supabase.from('meal_plan_entries').upsert(
      {
        family_id: familyId,
        day,
        meal,
        recipe_id: recipe?.id ?? null,
        title: recipe?.title ?? title ?? 'Gericht',
        servings: Math.max(members.length, 2),
      },
      { onConflict: 'family_id,day,meal' },
    );
    if (error) Alert.alert('Hoppla', errorText(error));
    if (recipe) await supabase.from('wishes').update({ fulfilled: true }).eq('family_id', familyId).eq('recipe_id', recipe.id);
    reload();
  }

  async function startPoll(day: string, meal: Meal) {
    try {
      const input = await loadPlannerInput(familyId, members, memberName);
      const options: Recipe[] = [];
      for (let i = 0; i < 3; i++) {
        const [s] = suggestWeek({ ...input, slots: [{ day, meal }], alreadyPlanned: mainPlanned, exclude: options.map((r) => r.id) });
        if (s.recipe) options.push(s.recipe);
      }
      if (options.length < 2) return Alert.alert('Zu wenige Rezepte', 'Für eine Abstimmung braucht es mindestens 2 passende Rezepte.');
      const { data: poll, error } = await supabase
        .from('polls')
        .insert({ family_id: familyId, day, meal, recipe_ids: options.map((r) => r.id) })
        .select('id')
        .single();
      if (error) throw error;
      router.push(`/abstimmung/${poll.id}`);
    } catch (e) {
      Alert.alert('Hoppla', errorText(e));
    }
  }

  function openEmpty(day: string, meal: Meal) {
    const poll = pollOf(day, meal);
    if (poll) return router.push(`/abstimmung/${poll.id}`);
    setMenu({
      title: `${WEEKDAYS[days.indexOf(day)]}, ${MEAL_LABELS[meal]}`,
      options: [
        { label: '📖 Gericht auswählen', onPress: () => setPicker({ day, meal }) },
        { label: '🗳 Familie abstimmen lassen (3 Vorschläge)', onPress: () => startPoll(day, meal) },
      ],
    });
  }

  function openMenu(entry: PlanEntry) {
    const meal = entry.meal as Meal;
    const options: SheetOption[] = [];
    if (entry.recipe_id) options.push({ label: '📖 Rezept ansehen', onPress: () => router.push(`/rezept/${entry.recipe_id}`) });
    options.push({ label: '🔁 Anderes Gericht', onPress: () => setPicker({ day: entry.day, meal }) });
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
    setMenu({ title: `${WEEKDAYS[days.indexOf(entry.day)]}, ${MEAL_LABELS[meal]}: ${entry.title}`, options });
  }

  async function shopWeek() {
    const items = weekEntries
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

  function templatesMenu() {
    const options: SheetOption[] = [
      {
        label: '💾 Diese Woche als Vorlage speichern',
        onPress: async () => {
          if (!weekEntries.length) return Alert.alert('Leere Woche', 'Plane zuerst ein paar Gerichte.');
          const name = `Woche ${weekLabel(monday).split(' –')[0]}`;
          const entries = weekEntries.map((e) => ({
            weekday: days.indexOf(e.day),
            meal: e.meal,
            recipe_id: e.recipe_id,
            title: e.title,
          }));
          const { error } = await supabase.from('week_templates').insert({ family_id: familyId, name, entries });
          if (error) return Alert.alert('Hoppla', errorText(error));
          Alert.alert('Gespeichert', `„${name}“ kannst du später mit einem Tipp wieder einplanen.`);
          reload();
        },
      },
      ...(data?.templates ?? []).map((t) => ({
        label: `📋 ${t.name} einfügen (${t.entries.length} Gerichte)`,
        onPress: () =>
          Alert.alert('Vorlage einfügen?', 'Schon geplante Mahlzeiten an denselben Tagen werden ersetzt.', [
            { text: 'Abbrechen', style: 'cancel' },
            {
              text: 'Einfügen',
              onPress: async () => {
                const rows = t.entries.map((e) => ({
                  family_id: familyId,
                  day: days[e.weekday],
                  meal: e.meal,
                  recipe_id: e.recipe_id && recipesById.has(e.recipe_id) ? e.recipe_id : null,
                  title: e.title,
                  servings: Math.max(members.length, 2),
                }));
                const { error } = await supabase.from('meal_plan_entries').upsert(rows, { onConflict: 'family_id,day,meal' });
                if (error) Alert.alert('Hoppla', errorText(error));
                reload();
              },
            },
          ]),
      })),
      ...(data?.templates ?? []).map((t) => ({
        label: `🗑 Vorlage „${t.name}“ löschen`,
        danger: true,
        onPress: async () => {
          await supabase.from('week_templates').delete().eq('id', t.id);
          reload();
        },
      })),
    ];
    setMenu({ title: 'Wochenvorlagen', options });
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

      {reminders.map((r) => (
        <Card key={r.text} style={{ backgroundColor: C.primarySoft, borderColor: C.primarySoft }}>
          <Row>
            <Text style={{ flex: 1, color: C.text }}>{r.text}</Text>
            {r.action ? <Button small title={r.actionLabel ?? 'Öffnen'} onPress={r.action} /> : null}
          </Row>
        </Card>
      ))}

      <Row>
        <Button
          style={{ flex: 1 }}
          title="✨ Vorschlagen"
          onPress={() => router.push({ pathname: '/vorschlag', params: { week: days[0] } })}
        />
        <Button style={{ flex: 1 }} variant="secondary" title="🛒 Einkaufen" onPress={shopWeek} loading={busy} />
        <Button variant="secondary" title="📋" onPress={templatesMenu} />
      </Row>

      {loading && !data ? (
        <Loading />
      ) : (
        days.map((day, i) => {
          const isToday = day === today;
          return (
            <Card key={day} style={isToday ? { borderColor: C.primary, borderWidth: 2 } : undefined}>
              <Text style={{ fontWeight: '700', color: isToday ? C.primary : C.text }}>
                {WEEKDAYS[i]}{' '}
                <Text style={{ color: C.muted, fontWeight: '400' }}>
                  {fromISODate(day).getDate()}.{fromISODate(day).getMonth() + 1}.
                </Text>
                {isToday ? '  · heute' : ''}
              </Text>
              {meals.map((meal) => {
                const entry = entryOf(day, meal);
                const recipe = entry?.recipe_id ? recipesById.get(entry.recipe_id) : undefined;
                const poll = pollOf(day, meal);
                return (
                  <Pressable
                    key={meal}
                    onPress={() => (entry ? openMenu(entry) : openEmpty(day, meal))}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingVertical: 4,
                      opacity: pressed ? 0.6 : 1,
                    })}>
                    {meals.length > 1 ? <Text style={{ width: 78, color: C.muted, fontSize: 13 }}>{MEAL_SHORT[meal]}</Text> : null}
                    {entry ? (
                      <>
                        <RecipeThumb
                          uri={recipe?.image_url}
                          emoji={recipe ? CATEGORY_STYLE[recipe.category].emoji : '🍽️'}
                          size={meals.length > 1 ? 36 : 48}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: '600', color: C.text }} numberOfLines={2}>
                            {entry.title}
                          </Text>
                          <Muted style={{ fontSize: 13 }}>
                            {recipe ? CATEGORY_STYLE[recipe.category].label : 'ohne Rezept'}
                            {recipe?.total_minutes ? ` · ${recipe.total_minutes} Min.` : ''}
                            {entry.cook_id ? ` · 👩‍🍳 ${memberName(entry.cook_id)}` : ''}
                          </Muted>
                        </View>
                      </>
                    ) : poll ? (
                      <Text style={{ flex: 1, color: C.primary }}>🗳 Abstimmung läuft …</Text>
                    ) : (
                      <Muted style={{ flex: 1 }}>+ eintragen</Muted>
                    )}
                  </Pressable>
                );
              })}
            </Card>
          );
        })
      )}

      {weekEntries.length > 0 && (
        <Card>
          <H2>Ausgewogenheit</H2>
          <Muted>
            🥩 {balance.counts.redMeat} · 🍗 {balance.counts.meat - balance.counts.redMeat} · 🐟 {balance.counts.fish} · 🥕{' '}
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
          {stats.avgKcal ? (
            <Muted>
              Ø {stats.avgKcal} kcal und {stats.avgProtein} g Eiweiß pro Portion ({stats.withNutrition} von {stats.total} Gerichten mit
              Nährwerten)
            </Muted>
          ) : null}
          {stats.cost != null ? (
            <Muted>
              💶 ca. {stats.cost.toFixed(2).replace('.', ',')} € für {stats.withCost} von {stats.total} Gerichten
            </Muted>
          ) : null}
        </Card>
      )}

      <RecipePicker
        visible={!!picker}
        recipes={(() => {
          const all = data?.recipes ?? [];
          if (!picker) return all;
          const fit = all.filter((r) => fitsMeal(r, picker.meal));
          return fit.length ? [...fit, ...all.filter((r) => !fitsMeal(r, picker.meal))] : all;
        })()}
        title={picker ? `${WEEKDAYS[days.indexOf(picker.day)]}, ${MEAL_LABELS[picker.meal]}` : ''}
        onClose={() => setPicker(null)}
        onPick={(r) => {
          const p = picker!;
          setPicker(null);
          setEntry(p.day, p.meal, r);
        }}
        onFreeText={(t) => {
          const p = picker!;
          setPicker(null);
          setEntry(p.day, p.meal, null, t);
        }}
      />
      <ActionSheet visible={!!menu} title={menu?.title} options={menu?.options ?? []} onClose={() => setMenu(null)} />
    </Screen>
  );
}
