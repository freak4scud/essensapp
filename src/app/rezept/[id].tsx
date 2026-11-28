import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { ActionSheet, type SheetOption } from '@/components/sheets';
import { Button, C, Card, CategoryBadge, H2, Input, Loading, Muted, Row, Screen, Stars } from '@/components/ui';
import { ALLERGEN_BY_KEY, allergensOf, personAllergens } from '@/lib/allergens';
import { addRecipesToShopping, itemLabel, rateRecipe, useLiveQuery } from '@/lib/api';
import { addDays, formatDayMonth, toISODate, WEEKDAYS } from '@/lib/dates';
import { fitsMeal, MEAL_LABELS, MEAL_ORDER, MEAL_SHORT, type Meal } from '@/lib/planner';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { Rating, Recipe } from '@/lib/types';

export default function RezeptDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { family, userId, members } = useSession();
  const familyId = family!.id;
  const [servings, setServings] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ title: string; options: SheetOption[] } | null>(null);
  const [comment, setComment] = useState('');

  const { data, loading, reload } = useLiveQuery(
    async () => {
      const [r, ratings, eaten] = await Promise.all([
        supabase.from('recipes').select('*').eq('id', id).single(),
        supabase.from('ratings').select('*').eq('recipe_id', id),
        supabase.from('meal_plan_entries').select('day').eq('recipe_id', id).order('day', { ascending: false }).limit(1),
      ]);
      return { recipe: r.data as Recipe, ratings: (ratings.data ?? []) as Rating[], lastEaten: eaten.data?.[0]?.day as string | undefined };
    },
    [id],
    ['ratings'],
  );

  const recipe = data?.recipe;
  const myRating = data?.ratings.find((r) => r.user_id === userId);
  useEffect(() => {
    if (myRating?.comment != null) setComment(myRating.comment);
  }, [myRating?.comment]);

  if (loading && !data) return <Loading />;
  if (!recipe) return <Muted>Rezept nicht gefunden.</Muted>;

  const portions = servings ?? recipe.servings;
  const factor = portions / (recipe.servings || 1);
  const allergens = allergensOf(recipe);
  const conflicts = members.map((m) => ({ m, hits: personAllergens(m).filter((k) => allergens.includes(k)) })).filter((x) => x.hits.length);
  const avg = data!.ratings.length ? data!.ratings.reduce((s, r) => s + r.stars, 0) / data!.ratings.length : 0;

  async function rate(stars: number) {
    try {
      await rateRecipe(familyId, recipe!.id, stars);
      reload();
    } catch (e) {
      Alert.alert('Hoppla', errorText(e));
    }
  }

  async function saveComment() {
    if (!myRating) return;
    await supabase
      .from('ratings')
      .update({ comment: comment.trim() || null })
      .eq('recipe_id', recipe!.id)
      .eq('user_id', userId!);
  }

  async function toShopping() {
    try {
      const n = await addRecipesToShopping(familyId, [{ recipe: recipe!, servings: portions }], family!.pantry);
      Alert.alert('Erledigt', `${n} Zutaten für ${portions} Portionen auf die Einkaufsliste gesetzt.`);
    } catch (e) {
      Alert.alert('Hoppla', errorText(e));
    }
  }

  async function planAt(d: string, meal: Meal) {
    const { error } = await supabase
      .from('meal_plan_entries')
      .upsert(
        { family_id: familyId, day: d, meal, recipe_id: recipe!.id, title: recipe!.title, servings: portions },
        { onConflict: 'family_id,day,meal' },
      );
    if (error) return Alert.alert('Hoppla', errorText(error));
    await supabase.from('wishes').update({ fulfilled: true }).eq('family_id', familyId).eq('recipe_id', recipe!.id);
    Alert.alert('Eingeplant', `${recipe!.title} am ${formatDayMonth(d)} (${MEAL_LABELS[meal]}).`);
  }

  function planIt() {
    const today = new Date();
    const enabled = MEAL_ORDER.filter((m) => family!.meals_enabled.includes(m));
    const fitting = enabled.filter((m) => fitsMeal(recipe!, m));
    const meals = fitting.length ? fitting : enabled.length ? enabled : (['abend'] as Meal[]);
    const options: SheetOption[] = Array.from({ length: 10 }, (_, i) => {
      const d = toISODate(addDays(today, i));
      const wd = WEEKDAYS[(addDays(today, i).getDay() + 6) % 7];
      return {
        label: `${i === 0 ? 'Heute' : i === 1 ? 'Morgen' : wd}, ${formatDayMonth(d)}`,
        onPress: () => {
          if (meals.length === 1) return planAt(d, meals[0]);
          setSheet({ title: 'Welche Mahlzeit?', options: meals.map((m) => ({ label: MEAL_SHORT[m], onPress: () => planAt(d, m) })) });
        },
      };
    });
    setSheet({ title: 'Wann gibt es das?', options });
  }

  async function wish() {
    const { error } = await supabase.from('wishes').insert({ family_id: familyId, recipe_id: recipe!.id, title: recipe!.title });
    if (error) return Alert.alert('Hoppla', errorText(error));
    Alert.alert('Gewünscht', 'Dein Wunsch steht jetzt auf der Wunschliste.');
  }

  function more() {
    setSheet({
      title: recipe!.title,
      options: [
        { label: '✏️ Gericht anpassen', onPress: () => router.push({ pathname: '/rezept/neu', params: { id: recipe!.id } }) },
        ...(recipe!.source_url ? [{ label: '🌐 Original öffnen', onPress: () => Linking.openURL(recipe!.source_url!) }] : []),
        {
          label: '🗑 Rezept löschen',
          danger: true,
          onPress: () =>
            Alert.alert('Rezept löschen?', 'Bewertungen gehen dabei verloren.', [
              { text: 'Abbrechen', style: 'cancel' },
              {
                text: 'Löschen',
                style: 'destructive',
                onPress: async () => {
                  await supabase.from('recipes').delete().eq('id', recipe!.id);
                  router.back();
                },
              },
            ]),
        },
      ],
    });
  }

  return (
    <Screen padded={false}>
      <Stack.Screen options={{ title: '', headerRight: () => <Button small variant="ghost" title="•••" onPress={more} /> }} />
      {recipe.image_url ? <Image source={{ uri: recipe.image_url }} style={{ width: '100%', height: 220 }} contentFit="cover" /> : null}
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={{ fontSize: 24, fontWeight: '700', color: C.text }}>{recipe.title}</Text>
        <Row style={{ flexWrap: 'wrap' }}>
          <CategoryBadge category={recipe.category} />
          {recipe.total_minutes ? <Muted>⏱ {recipe.total_minutes} Min.</Muted> : null}
          {recipe.source_name ? <Muted>· {recipe.source_name}</Muted> : null}
          {data!.lastEaten ? <Muted>· zuletzt {formatDayMonth(data!.lastEaten)}</Muted> : null}
        </Row>
        {recipe.description ? <Muted>{recipe.description}</Muted> : null}

        <Row>
          <Button style={{ flex: 1 }} title="📅 Einplanen" onPress={planIt} />
          <Button style={{ flex: 1 }} variant="secondary" title="🛒 Einkaufen" onPress={toShopping} />
        </Row>
        <Row>
          <Button style={{ flex: 1 }} variant="secondary" title="💭 Wünschen" onPress={wish} />
          <Button style={{ flex: 1 }} variant="secondary" title="👩‍🍳 Kochmodus" onPress={() => router.push(`/kochmodus/${recipe.id}`)} />
        </Row>
        <Button
          variant="secondary"
          title="✏️ Gericht anpassen"
          onPress={() => router.push({ pathname: '/rezept/neu', params: { id: recipe.id } })}
        />

        <Card style={conflicts.length ? { borderColor: '#F5A97A', backgroundColor: '#FFF4EC' } : undefined}>
          <H2 right={<Muted style={{ fontSize: 12 }}>{recipe.allergens ? 'festgelegt' : 'automatisch erkannt'}</Muted>}>Allergene</H2>
          {allergens.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {allergens.map((k) => (
                <View
                  key={k}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12,
                    backgroundColor: C.card,
                    borderWidth: 1,
                    borderColor: C.border,
                  }}>
                  <Text style={{ color: C.text, fontSize: 13 }}>
                    {ALLERGEN_BY_KEY[k].emoji} {ALLERGEN_BY_KEY[k].label}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Muted>✅ Keine der 14 Hauptallergene erkannt.</Muted>
          )}
          {conflicts.map(({ m, hits }) => (
            <Text key={m.id} style={{ color: '#B4501E', fontWeight: '600' }}>
              ⚠️ {m.avatar_emoji} {m.display_name}: {hits.map((k) => ALLERGEN_BY_KEY[k].short).join(', ')}
            </Text>
          ))}
          <Muted style={{ fontSize: 12 }}>
            Hilfe, keine Garantie. Bei echten Allergien Packungsangaben prüfen. Unter „Gericht anpassen“ korrigierbar.
          </Muted>
        </Card>

        <Card>
          <H2 right={avg ? <Muted>Ø {avg.toFixed(1).replace('.', ',')}</Muted> : undefined}>Bewertungen</H2>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: C.text, fontWeight: '600' }}>Deine Bewertung</Text>
            <Stars value={myRating?.stars ?? 0} onChange={rate} size={28} />
          </Row>
          {myRating ? (
            <Input value={comment} onChangeText={setComment} onBlur={saveComment} placeholder="Notiz, z. B. „nächstes Mal weniger Salz“" />
          ) : null}
          {members
            .filter((m) => m.id !== userId)
            .map((m) => {
              const r = data!.ratings.find((x) => x.user_id === m.id);
              return (
                <View key={m.id} style={{ gap: 2 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ color: C.text }}>
                      {m.avatar_emoji} {m.display_name}
                    </Text>
                    {r ? <Stars value={r.stars} size={16} /> : <Muted>noch nicht bewertet</Muted>}
                  </Row>
                  {r?.comment ? <Muted>„{r.comment}“</Muted> : null}
                </View>
              );
            })}
        </Card>

        <Card>
          <H2
            right={
              <Row>
                <Button small variant="secondary" title="–" onPress={() => setServings(Math.max(1, portions - 1))} />
                <Text style={{ fontWeight: '700', color: C.text }}>{portions} Port.</Text>
                <Button small variant="secondary" title="+" onPress={() => setServings(portions + 1)} />
              </Row>
            }>
            Zutaten
          </H2>
          {recipe.ingredients.map((ing, i) => (
            <Text key={i} style={{ color: C.text, fontSize: 15, paddingVertical: 2 }}>
              • {itemLabel({ name: ing.name, unit: ing.unit, amount: ing.amount != null ? ing.amount * factor : null })}
            </Text>
          ))}
        </Card>

        {recipe.nutrition && Object.keys(recipe.nutrition).length ? (
          <Card>
            <H2>Nährwerte pro Portion</H2>
            <Muted>
              {[
                recipe.nutrition.calories && `${recipe.nutrition.calories} kcal`,
                recipe.nutrition.protein && `${recipe.nutrition.protein} g Eiweiß`,
                recipe.nutrition.carbs && `${recipe.nutrition.carbs} g Kohlenhydrate`,
                recipe.nutrition.fat && `${recipe.nutrition.fat} g Fett`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Muted>
          </Card>
        ) : null}

        {recipe.steps.length ? (
          <Card>
            <H2>Zubereitung</H2>
            {recipe.steps.map((s, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 4 }}>
                <Text style={{ fontWeight: '700', color: C.primary }}>{i + 1}.</Text>
                <Text style={{ flex: 1, color: C.text, fontSize: 15, lineHeight: 21 }}>{s}</Text>
              </View>
            ))}
          </Card>
        ) : null}
      </View>
      <ActionSheet visible={!!sheet} title={sheet?.title} options={sheet?.options ?? []} onClose={() => setSheet(null)} />
    </Screen>
  );
}
