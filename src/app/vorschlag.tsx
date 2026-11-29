import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, C, CATEGORY_STYLE, Card, Chip, Empty, H2, Loading, Muted, RecipeThumb, Row, Screen } from '@/components/ui';
import { StarterPackButton } from '@/components/starter';
import { ALLERGEN_BY_KEY, type AllergenKey } from '@/lib/allergens';
import { loadPlannerInput, recordFeedback } from '@/lib/api';
import { addDays, formatDayMonth, fromISODate, startOfWeek, toISODate, WEEKDAYS, weekDays } from '@/lib/dates';
import {
  BALANCE_PRESETS,
  balanceOf,
  MEAL_ORDER,
  MEAL_SHORT,
  suggestWeek,
  weekBalance,
  type Meal,
  type PlannerInput,
  type Slot,
  type Suggestion,
} from '@/lib/planner';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { PlanEntry, Recipe } from '@/lib/types';
import { t } from '@/lib/i18n';

const key = (s: Slot) => `${s.day}|${s.meal}`;

export default function Vorschlag() {
  const params = useLocalSearchParams<{ week?: string }>();
  const { family, members, memberName } = useSession();
  const familyId = family!.id;
  const monday = useMemo(() => (params.week ? fromISODate(params.week) : startOfWeek(addDays(new Date(), 7))), [params.week]);
  const days = useMemo(() => weekDays(monday), [monday]);
  const today = toISODate(new Date());

  const [input, setInput] = useState<Omit<PlannerInput, 'slots' | 'alreadyPlanned'> | null>(null);
  const [planned, setPlanned] = useState<PlanEntry[]>([]);
  const [meals, setMeals] = useState<Meal[]>(() => MEAL_ORDER.filter((m) => (family!.meals_enabled ?? ['abend']).includes(m)));
  const [fillAll, setFillAll] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    (async () => {
      const [base, week] = await Promise.all([
        loadPlannerInput(familyId, members, memberName),
        supabase.from('meal_plan_entries').select('*').eq('family_id', familyId).gte('day', days[0]).lte('day', days[6]),
      ]);
      setInput(base);
      setPlanned((week.data ?? []) as PlanEntry[]);
    })().catch((e) => Alert.alert(t('Hoppla'), errorText(e)));
  }, [familyId, days, members, memberName, reloadKey]);

  const recipesById = useMemo(() => new Map((input?.recipes ?? []).map((r) => [r.id, r])), [input]);
  const slots = useMemo(
    () =>
      days
        .filter((d) => d >= today)
        .flatMap((day) => meals.map((meal) => ({ day, meal })))
        .filter((s) => fillAll || !planned.some((p) => p.day === s.day && p.meal === s.meal)),
    [days, today, meals, planned, fillAll],
  );
  const keep = useMemo(
    () =>
      fillAll
        ? []
        : (planned
            .filter((p) => p.meal !== 'fruehstueck' && p.recipe_id)
            .map((p) => recipesById.get(p.recipe_id!))
            .filter(Boolean) as Recipe[]),
    [fillAll, planned, recipesById],
  );

  const generate = useCallback(() => {
    if (!input) return;
    setSuggestions(suggestWeek({ ...input, slots, alreadyPlanned: keep }));
  }, [input, slots, keep]);

  useEffect(generate, [generate]);

  function reroll(slot: Suggestion) {
    if (!input) return;
    const others = suggestions.filter((s) => key(s) !== key(slot) && s.recipe && s.meal !== 'fruehstueck').map((s) => s.recipe!);
    const [next] = suggestWeek({
      ...input,
      slots: [{ day: slot.day, meal: slot.meal }],
      alreadyPlanned: slot.meal === 'fruehstueck' ? [] : [...keep, ...others],
      exclude: slot.recipe ? [slot.recipe.id] : [],
    });
    setSuggestions(suggestions.map((s) => (key(s) === key(slot) ? next : s)));
    if (slot.recipe) recordFeedback([slot.recipe.id], 'rerolled');
  }

  function toggleMeal(m: Meal) {
    const next = meals.includes(m) ? meals.filter((x) => x !== m) : MEAL_ORDER.filter((x) => x === m || meals.includes(x));
    if (next.length) setMeals(next);
  }

  async function accept() {
    const rows = suggestions
      .filter((s) => s.recipe)
      .map((s) => ({
        family_id: familyId,
        day: s.day,
        meal: s.meal,
        recipe_id: s.recipe!.id,
        title: s.recipe!.title,
        servings: Math.max(members.length, 2),
      }));
    if (!rows.length) return;
    setSaving(true);
    const { error } = await supabase.from('meal_plan_entries').upsert(rows, { onConflict: 'family_id,day,meal' });
    if (!error) {
      await supabase
        .from('wishes')
        .update({ fulfilled: true })
        .eq('family_id', familyId)
        .in(
          'recipe_id',
          rows.map((r) => r.recipe_id),
        );
    }
    setSaving(false);
    if (error) return Alert.alert(t('Hoppla'), errorText(error));
    recordFeedback(
      rows.map((r) => r.recipe_id),
      'accepted',
    );
    router.back();
  }

  if (!input) return <Loading />;
  if (input.recipes.length < 3)
    return (
      <Screen>
        <Empty
          emoji="📖"
          text={t(
            'Für einen Wochenvorschlag braucht die App ein paar Rezepte. Importiere ein paar Lieblingsgerichte oder nutze die Rezeptsuche.',
          )}
          action={
            <>
              <StarterPackButton onDone={() => setReloadKey((k) => k + 1)} />
              <Button variant="secondary" title={t('💡 Zur Rezeptsuche')} onPress={() => router.replace('/entdecken')} />
            </>
          }
        />
      </Screen>
    );

  const bal = balanceOf(input.balance);
  const preset = BALANCE_PRESETS.find((p) => p.id === bal.profile);
  const balance = weekBalance(
    [
      ...keep,
      ...(suggestions
        .filter((s) => s.meal !== 'fruehstueck')
        .map((s) => s.recipe)
        .filter(Boolean) as Recipe[]),
    ],
    input.balance,
  );

  return (
    <Screen>
      <Muted>
        {t(
          'Woche ab {day}. Profil: {profile} (pro 7 Hauptmahlzeiten höchstens {red}× rotes Fleisch, {meat}× Fleisch gesamt, {fishMin}–{fishMax}× Fisch, mindestens {veg}× vegetarisch{allergens}).',
          {
            day: formatDayMonth(days[0]),
            profile: preset ? `${preset.emoji} ${preset.label}` : t('✍️ Individuell'),
            red: bal.rules.maxRedMeat,
            meat: bal.rules.maxMeatTotal,
            fishMin: bal.rules.minFish,
            fishMax: bal.rules.maxFish,
            veg: bal.rules.minVeggie,
            allergens: bal.excludeAllergens.length
              ? t(', ohne {list}', { list: bal.excludeAllergens.map((k) => ALLERGEN_BY_KEY[k as AllergenKey]?.short ?? k).join(', ') })
              : '',
          },
        )}{' '}
        {t(
          'Berücksichtigt werden außerdem eure Sterne, was ihr übernehmt oder wegwürfelt, Wünsche, Abneigungen und Allergien. Ändern unter Familie → Ausgewogenheit.',
        )}
      </Muted>
      <Row style={{ flexWrap: 'wrap' }}>
        {MEAL_ORDER.map((m) => (
          <Chip key={m} label={MEAL_SHORT[m]} active={meals.includes(m)} onPress={() => toggleMeal(m)} />
        ))}
      </Row>
      {planned.length > 0 && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ color: C.text, flex: 1 }}>{t('Schon geplante Mahlzeiten auch neu vorschlagen')}</Text>
          <Switch value={fillAll} onValueChange={setFillAll} trackColor={{ true: C.primary }} />
        </Row>
      )}

      {slots.length === 0 ? (
        <Empty emoji="✅" text={t('Alle Mahlzeiten dieser Woche sind schon geplant.')} />
      ) : (
        days
          .filter((d) => suggestions.some((s) => s.day === d))
          .map((day) => (
            <Card key={day}>
              <Text style={{ fontWeight: '700', color: C.text }}>
                {WEEKDAYS[days.indexOf(day)]} <Text style={{ color: C.muted, fontWeight: '400' }}>{formatDayMonth(day)}</Text>
              </Text>
              {suggestions
                .filter((s) => s.day === day)
                .map((s) => (
                  <Row key={key(s)} style={{ alignItems: 'flex-start' }}>
                    {meals.length > 1 ? (
                      <Text style={{ width: 78, color: C.muted, fontSize: 13, paddingTop: 4 }}>{MEAL_SHORT[s.meal]}</Text>
                    ) : null}
                    {s.recipe ? (
                      <>
                        <RecipeThumb uri={s.recipe.image_url} category={s.recipe.category} size={44} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ fontWeight: '600', color: C.text }} numberOfLines={2}>
                            {s.recipe.title}
                          </Text>
                          <Muted style={{ fontSize: 13 }}>
                            {CATEGORY_STYLE[s.recipe.category].emoji} {CATEGORY_STYLE[s.recipe.category].label}
                            {s.reasons.length ? ' · ' + s.reasons.join(' · ') : ''}
                          </Muted>
                        </View>
                      </>
                    ) : (
                      <Muted style={{ flex: 1 }}>{s.reasons[0]}</Muted>
                    )}
                    <Button small variant="secondary" title="🎲" onPress={() => reroll(s)} />
                  </Row>
                ))}
            </Card>
          ))
      )}

      {suggestions.length > 0 && (
        <Card>
          <H2>{t('Bilanz (Mittag + Abend)')}</H2>
          <Muted>
            🥩 {balance.counts.redMeat} · 🍗 {balance.counts.meat - balance.counts.redMeat} · 🐟 {balance.counts.fish} · 🥕{' '}
            {balance.counts.veg}
          </Muted>
          {balance.tips.length ? (
            balance.tips.map((tip) => <Text key={tip}>• {tip}</Text>)
          ) : (
            <Text style={{ color: C.green }}>{t('Ausgewogene Woche 👍')}</Text>
          )}
        </Card>
      )}

      <Row>
        <Button style={{ flex: 1 }} variant="secondary" title={t('Alles neu würfeln')} onPress={generate} />
        <Button
          style={{ flex: 1 }}
          title={t('Übernehmen')}
          onPress={accept}
          loading={saving}
          disabled={!suggestions.some((s) => s.recipe)}
        />
      </Row>
      <Button variant="ghost" title={t('💡 Rezeptsuche')} onPress={() => router.push('/entdecken')} />
    </Screen>
  );
}
