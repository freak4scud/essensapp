import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { RecipePicker } from '@/components/sheets';
import { Button, C, Card, Empty, H2, Input, Loading, Muted, Row, Screen } from '@/components/ui';
import { fetchRecipes, useLiveQuery } from '@/lib/api';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { Wish } from '@/lib/types';
import { t } from '@/lib/i18n';

export default function Wuensche() {
  const { family, userId, memberName, members } = useSession();
  const familyId = family!.id;
  const [text, setText] = useState('');
  const [picker, setPicker] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const { data, loading, reload } = useLiveQuery(
    async () => {
      const [w, v, recipes] = await Promise.all([
        supabase.from('wishes').select('*').eq('family_id', familyId).order('created_at', { ascending: false }),
        supabase.from('wish_votes').select('wish_id, user_id').eq('family_id', familyId),
        fetchRecipes(familyId),
      ]);
      return { wishes: (w.data ?? []) as Wish[], votes: (v.data ?? []) as { wish_id: string; user_id: string }[], recipes };
    },
    [familyId],
    ['wishes', 'wish_votes'],
  );

  const wishes = useMemo(() => {
    if (!data) return [];
    return data.wishes
      .filter((w) => w.fulfilled === showDone)
      .map((w) => ({ w, voters: data.votes.filter((v) => v.wish_id === w.id).map((v) => v.user_id) }))
      .sort((a, b) => b.voters.length - a.voters.length);
  }, [data, showDone]);

  async function addWish(title: string, recipeId: string | null = null) {
    if (!title.trim()) return;
    const { error } = await supabase.from('wishes').insert({ family_id: familyId, title: title.trim(), recipe_id: recipeId });
    if (error) return Alert.alert(t('Hoppla'), errorText(error));
    setText('');
    reload();
  }

  async function toggleVote(wishId: string, voted: boolean) {
    if (voted) await supabase.from('wish_votes').delete().eq('wish_id', wishId).eq('user_id', userId!);
    else await supabase.from('wish_votes').insert({ wish_id: wishId, family_id: familyId });
    reload();
  }

  async function remove(w: Wish) {
    await supabase.from('wishes').delete().eq('id', w.id);
    reload();
  }

  async function setFulfilled(w: Wish, fulfilled: boolean) {
    await supabase.from('wishes').update({ fulfilled }).eq('id', w.id);
    reload();
  }

  return (
    <Screen>
      <Card>
        <H2>{t('Was möchtest du essen?')}</H2>
        <Input
          value={text}
          onChangeText={setText}
          placeholder={t('z. B. Pfannkuchen, Lasagne, was mit Lachs …')}
          onSubmitEditing={() => addWish(text)}
          returnKeyType="done"
        />
        <Row>
          <Button style={{ flex: 1 }} title={t('Wünschen')} onPress={() => addWish(text)} />
          <Button style={{ flex: 1 }} variant="secondary" title={t('Aus Rezepten')} onPress={() => setPicker(true)} />
        </Row>
      </Card>

      <H2
        right={
          <Button
            small
            variant="ghost"
            title={showDone ? t('Offene zeigen') : t('Erfüllte zeigen')}
            onPress={() => setShowDone(!showDone)}
          />
        }>
        {showDone ? t('Erfüllte Wünsche') : t('Wunschliste')}
      </H2>
      {members.length > 1 && !showDone ? (
        <Muted>{t('Mit 👍 stimmst du einem Wunsch zu. Beliebte Wünsche landen eher im Wochenvorschlag.')}</Muted>
      ) : null}

      {loading && !data ? (
        <Loading />
      ) : wishes.length === 0 ? (
        <Empty
          emoji="💭"
          text={showDone ? t('Noch keine erfüllten Wünsche.') : t('Noch keine Wünsche. Was hättest du gern diese Woche?')}
        />
      ) : (
        wishes.map(({ w, voters }) => {
          const voted = voters.includes(userId!);
          return (
            <Card key={w.id} onPress={w.recipe_id ? () => router.push(`/rezept/${w.recipe_id}`) : undefined}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', fontSize: 16, color: C.text }}>
                    {w.title} {w.recipe_id ? '📖' : ''}
                  </Text>
                  <Muted>
                    {t('von ')}
                    {memberName(w.user_id)}
                    {voters.length ? ` · 👍 ${voters.map((v) => memberName(v)).join(', ')}` : ''}
                  </Muted>
                </View>
                {!showDone && (
                  <Button
                    small
                    variant={voted ? 'primary' : 'secondary'}
                    title={`👍 ${voters.length + 1}`}
                    onPress={() => toggleVote(w.id, voted)}
                  />
                )}
              </Row>
              <Row>
                {!w.recipe_id && !showDone ? (
                  <Button
                    small
                    variant="ghost"
                    title={t('Rezept suchen')}
                    onPress={() => router.push({ pathname: '/entdecken', params: { q: w.title } })}
                  />
                ) : null}
                {showDone ? (
                  <Button small variant="ghost" title={t('Wieder öffnen')} onPress={() => setFulfilled(w, false)} />
                ) : (
                  <Button small variant="ghost" title={t('✓ Erfüllt')} onPress={() => setFulfilled(w, true)} />
                )}
                {w.user_id === userId ? <Button small variant="ghost" title={t('Löschen')} onPress={() => remove(w)} /> : null}
              </Row>
            </Card>
          );
        })
      )}

      <RecipePicker
        visible={picker}
        recipes={data?.recipes ?? []}
        title={t('Rezept wünschen')}
        onClose={() => setPicker(false)}
        onPick={(r) => {
          setPicker(false);
          addWish(r.title, r.id);
        }}
      />
    </Screen>
  );
}
