import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, C, CATEGORY_STYLE, Card, Loading, Muted, Row, Screen } from '@/components/ui';
import { useLiveQuery } from '@/lib/api';
import { formatDayMonth, fromISODate, WEEKDAYS } from '@/lib/dates';
import { MEAL_LABELS, type Meal } from '@/lib/planner';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { Recipe } from '@/lib/types';
import { t } from '@/lib/i18n';

type Poll = { id: string; day: string; meal: Meal; recipe_ids: string[]; closed: boolean };

/** Kindgerechte Abstimmung: große Bilder, ein Tipp = eine Stimme. */
export default function Abstimmung() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { family, userId, members, memberName } = useSession();

  const { data, loading, reload } = useLiveQuery(
    async () => {
      const { data: poll } = await supabase.from('polls').select('*').eq('id', id).single();
      const [{ data: recipes }, { data: votes }] = await Promise.all([
        supabase
          .from('recipes')
          .select('*')
          .in('id', (poll as Poll).recipe_ids),
        supabase.from('poll_votes').select('user_id, recipe_id').eq('poll_id', id),
      ]);
      return { poll: poll as Poll, recipes: (recipes ?? []) as Recipe[], votes: (votes ?? []) as { user_id: string; recipe_id: string }[] };
    },
    [id],
    ['poll_votes', 'polls'],
  );

  if (loading && !data) return <Loading />;
  if (!data?.poll) return <Muted>{t('Abstimmung nicht gefunden.')}</Muted>;
  const { poll, recipes, votes } = data;
  const mine = votes.find((v) => v.user_id === userId)?.recipe_id;
  const count = (rid: string) => votes.filter((v) => v.recipe_id === rid).length;
  const missing = members.filter((m) => !votes.some((v) => v.user_id === m.id));

  async function vote(recipeId: string) {
    const { error } = await supabase.from('poll_votes').upsert({ poll_id: poll.id, family_id: family!.id, recipe_id: recipeId });
    if (error) return Alert.alert(t('Hoppla'), errorText(error));
    reload();
  }

  async function finish() {
    // Gewinner: meiste Stimmen, bei Gleichstand das erste Gericht
    const winner = [...recipes].sort((a, b) => count(b.id) - count(a.id))[0];
    if (!winner) return;
    const { error } = await supabase.from('meal_plan_entries').upsert(
      {
        family_id: family!.id,
        day: poll.day,
        meal: poll.meal,
        recipe_id: winner.id,
        title: winner.title,
        servings: Math.max(members.length, 2),
      },
      { onConflict: 'family_id,day,meal' },
    );
    if (error) return Alert.alert(t('Hoppla'), errorText(error));
    await supabase.from('polls').update({ closed: true }).eq('id', poll.id);
    Alert.alert(t('🎉 Entschieden'), t('{title} gewinnt mit {n} Stimme(n).', { title: winner.title, n: count(winner.id) }));
    router.back();
  }

  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: '800', color: C.text, textAlign: 'center' }}>
        {t('Was wollt ihr am ')}
        {WEEKDAYS[(fromISODate(poll.day).getDay() + 6) % 7]}, {formatDayMonth(poll.day)}
        {t(' essen?')}
      </Text>
      <Muted style={{ textAlign: 'center' }}>
        {MEAL_LABELS[poll.meal]}
        {t(' · Tippe auf dein Lieblingsgericht')}
      </Muted>
      {recipes.map((r) => {
        const chosen = mine === r.id;
        return (
          <Pressable key={r.id} onPress={() => !poll.closed && vote(r.id)}>
            <Card style={{ padding: 0, overflow: 'hidden', borderWidth: chosen ? 3 : 1, borderColor: chosen ? C.primary : C.border }}>
              {r.image_url ? (
                <Image source={{ uri: r.image_url }} style={{ width: '100%', height: 150 }} contentFit="cover" />
              ) : (
                <View
                  style={{
                    height: 110,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: CATEGORY_STYLE[r.category].color,
                  }}>
                  <Text style={{ fontSize: 56 }}>{CATEGORY_STYLE[r.category].emoji}</Text>
                </View>
              )}
              <Row style={{ padding: 12, justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: C.text, flex: 1 }}>
                  {chosen ? '✅ ' : ''}
                  {r.title}
                </Text>
                <Text style={{ fontSize: 18 }}>{'👍'.repeat(count(r.id)) || ' '}</Text>
              </Row>
              {count(r.id) > 0 ? (
                <Muted style={{ paddingHorizontal: 12, paddingBottom: 10 }}>
                  {votes
                    .filter((v) => v.recipe_id === r.id)
                    .map((v) => memberName(v.user_id))
                    .join(', ')}
                </Muted>
              ) : null}
            </Card>
          </Pressable>
        );
      })}
      {missing.length > 0 ? (
        <Muted style={{ textAlign: 'center' }}>
          {t('Noch nicht abgestimmt: ')}
          {missing.map((m) => m.display_name).join(', ')}
        </Muted>
      ) : null}
      {!poll.closed && <Button title={t('Abstimmung beenden und einplanen')} onPress={finish} disabled={!votes.length} />}
      {!poll.closed && (
        <Button
          variant="ghost"
          title={t('Abstimmung abbrechen')}
          onPress={async () => {
            await supabase.from('polls').delete().eq('id', poll.id);
            router.back();
          }}
        />
      )}
    </Screen>
  );
}
