import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import { Button, C, CATEGORY_STYLE, Card, Empty, H2, Loading, Muted, RecipeThumb, Row, Screen } from '@/components/ui';
import { fetchRecipes } from '@/lib/api';
import { addDays, formatDayMonth, fromISODate, startOfWeek, toISODate, WEEKDAYS, weekDays } from '@/lib/dates';
import { allergyWords, BALANCE_RULES, parseWordList, suggestWeek, weekBalance, type PlannerInput, type Suggestion } from '@/lib/planner';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { PlanEntry, Recipe, Wish } from '@/lib/types';

export default function Vorschlag() {
  const params = useLocalSearchParams<{ week?: string }>();
  const { family, members, memberName } = useSession();
  const familyId = family!.id;
  const monday = useMemo(() => (params.week ? fromISODate(params.week) : startOfWeek(addDays(new Date(), 7))), [params.week]);
  const days = useMemo(() => weekDays(monday), [monday]);
  const today = toISODate(new Date());

  const [input, setInput] = useState<Omit<PlannerInput, 'days' | 'alreadyPlanned'> | null>(null);
  const [planned, setPlanned] = useState<PlanEntry[]>([]);
  const [fillAll, setFillAll] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [saving, setSaving] = useState(false);

  // Alles laden, was der Vorschlag braucht
  useEffect(() => {
    (async () => {
      const since = toISODate(addDays(new Date(), -90));
      const [recipes, ratings, wishes, votes, history, week] = await Promise.all([
        fetchRecipes(familyId),
        supabase.from('ratings').select('recipe_id, user_id, stars').eq('family_id', familyId),
        supabase.from('wishes').select('*').eq('family_id', familyId).eq('fulfilled', false),
        supabase.from('wish_votes').select('wish_id').eq('family_id', familyId),
        supabase
          .from('meal_plan_entries')
          .select('recipe_id, day')
          .eq('family_id', familyId)
          .gte('day', since)
          .not('recipe_id', 'is', null),
        supabase.from('meal_plan_entries').select('*').eq('family_id', familyId).gte('day', days[0]).lte('day', days[6]),
      ]);
      const r: PlannerInput['ratings'] = {};
      for (const x of ratings.data ?? []) (r[x.recipe_id] ??= []).push(x);
      const h: PlannerInput['history'] = {};
      for (const x of history.data ?? []) (h[x.recipe_id!] ??= []).push(x.day);
      setInput({
        recipes,
        ratings: r,
        history: h,
        wishes: ((wishes.data ?? []) as Wish[]).map((w) => ({
          recipe_id: w.recipe_id,
          title: w.title,
          wisher: memberName(w.user_id),
          votes: (votes.data ?? []).filter((v) => v.wish_id === w.id).length,
        })),
        dislikes: members.map((m) => ({ name: m.display_name, words: parseWordList(m.dislikes), allergies: allergyWords(m.allergies) })),
      });
      setPlanned((week.data ?? []) as PlanEntry[]);
    })().catch((e) => Alert.alert('Hoppla', errorText(e)));
  }, [familyId, days, members, memberName]);

  const recipesById = useMemo(() => new Map((input?.recipes ?? []).map((r) => [r.id, r])), [input]);
  const targetDays = useMemo(
    () => days.filter((d) => d >= today && (fillAll || !planned.some((p) => p.day === d && p.meal === 'abend'))),
    [days, today, planned, fillAll],
  );
  const keep = useMemo(
    () => (fillAll ? [] : (planned.map((p) => (p.recipe_id ? recipesById.get(p.recipe_id) : undefined)).filter(Boolean) as Recipe[])),
    [fillAll, planned, recipesById],
  );

  const generate = useCallback(() => {
    if (!input) return;
    setSuggestions(suggestWeek({ ...input, days: targetDays, alreadyPlanned: keep }));
  }, [input, targetDays, keep]);

  useEffect(generate, [generate]);

  function reroll(day: string) {
    if (!input) return;
    const others = suggestions.filter((s) => s.day !== day && s.recipe).map((s) => s.recipe!) as Recipe[];
    const current = suggestions.find((s) => s.day === day)?.recipe;
    const [next] = suggestWeek({
      ...input,
      days: [day],
      alreadyPlanned: [...keep, ...others],
      exclude: current ? [current.id] : [],
    });
    setSuggestions(suggestions.map((s) => (s.day === day ? next : s)));
  }

  async function accept() {
    const rows = suggestions
      .filter((s) => s.recipe)
      .map((s) => ({
        family_id: familyId,
        day: s.day,
        meal: 'abend',
        recipe_id: s.recipe!.id,
        title: s.recipe!.title,
        servings: Math.max(members.length, 2),
      }));
    if (!rows.length) return;
    setSaving(true);
    const { error } = await supabase.from('meal_plan_entries').upsert(rows, { onConflict: 'family_id,day,meal' });
    if (!error) {
      const ids = rows.map((r) => r.recipe_id);
      await supabase.from('wishes').update({ fulfilled: true }).eq('family_id', familyId).in('recipe_id', ids);
    }
    setSaving(false);
    if (error) return Alert.alert('Hoppla', errorText(error));
    router.back();
  }

  if (!input) return <Loading />;
  if (input.recipes.length < 3)
    return (
      <Screen>
        <Empty
          emoji="📖"
          text="Für einen Wochenvorschlag braucht die App ein paar Rezepte. Importiere ein paar Lieblingsgerichte oder hol dir Inspiration."
          action={<Button title="💡 Inspiration holen" onPress={() => router.replace('/entdecken')} />}
        />
      </Screen>
    );

  const balance = weekBalance([...keep, ...(suggestions.map((s) => s.recipe).filter(Boolean) as Recipe[])]);

  return (
    <Screen>
      <Muted>
        Woche ab {formatDayMonth(days[0])} Berücksichtigt werden eure Bewertungen, offene Wünsche, was es zuletzt gab, Abneigungen und eine
        ausgewogene Mischung (höchstens {BALANCE_RULES.maxRedMeat}× rotes Fleisch, mindestens {BALANCE_RULES.minFish}× Fisch und{' '}
        {BALANCE_RULES.minVeggie}× vegetarisch).
      </Muted>
      {planned.length > 0 && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ color: C.text, flex: 1 }}>Schon geplante Tage auch neu vorschlagen</Text>
          <Switch value={fillAll} onValueChange={setFillAll} trackColor={{ true: C.primary }} />
        </Row>
      )}

      {targetDays.length === 0 ? (
        <Empty emoji="✅" text="Alle Tage dieser Woche sind schon geplant." />
      ) : (
        suggestions.map((s) => {
          const i = days.indexOf(s.day);
          return (
            <Card key={s.day}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ width: 44 }}>
                  <Text style={{ fontWeight: '700', color: C.text }}>{WEEKDAYS[i].slice(0, 2)}</Text>
                  <Muted>{formatDayMonth(s.day)}</Muted>
                </View>
                {s.recipe ? (
                  <>
                    <RecipeThumb uri={s.recipe.image_url} emoji={CATEGORY_STYLE[s.recipe.category].emoji} size={52} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontWeight: '600', color: C.text }} numberOfLines={2}>
                        {s.recipe.title}
                      </Text>
                      <Muted>
                        {CATEGORY_STYLE[s.recipe.category].emoji} {CATEGORY_STYLE[s.recipe.category].label}
                        {s.reasons.length ? ' · ' + s.reasons.join(' · ') : ''}
                      </Muted>
                    </View>
                  </>
                ) : (
                  <Muted style={{ flex: 1 }}>{s.reasons[0]}</Muted>
                )}
                <Button small variant="secondary" title="🎲" onPress={() => reroll(s.day)} />
              </Row>
            </Card>
          );
        })
      )}

      {suggestions.length > 0 && (
        <Card>
          <H2>Bilanz</H2>
          <Muted>
            🥩 {balance.counts.redMeat} · 🍗 {balance.counts.meat - balance.counts.redMeat} · 🐟 {balance.counts.fish} · 🥕{' '}
            {balance.counts.veg}
          </Muted>
          {balance.tips.length ? (
            balance.tips.map((t) => <Text key={t}>• {t}</Text>)
          ) : (
            <Text style={{ color: C.green }}>Ausgewogene Woche 👍</Text>
          )}
        </Card>
      )}

      <Row>
        <Button style={{ flex: 1 }} variant="secondary" title="Alles neu würfeln" onPress={generate} />
        <Button style={{ flex: 1 }} title="Übernehmen" onPress={accept} loading={saving} disabled={!suggestions.some((s) => s.recipe)} />
      </Row>
      <Button variant="ghost" title="💡 Neue Rezepte entdecken" onPress={() => router.push('/entdecken')} />
    </Screen>
  );
}
