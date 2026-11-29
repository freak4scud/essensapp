import { router } from 'expo-router';
import { Share, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { PantryCard } from '@/components/pantry';
import { BalanceCard, BringCard, CalendarCard, LanguageCard, MealsCard, StaplesCard } from '@/components/settings';
import { Button, C, Card, H2, Muted, Row, Screen } from '@/components/ui';
import { ALLERGEN_BY_KEY, personAllergens } from '@/lib/allergens';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { t } from '@/lib/i18n';

export default function Familie() {
  const { family, members, userId, refresh } = useSession();

  function invite() {
    Share.share({
      message: t('Komm in unsere Familie „{name}“ in der Essensplan-App! Einladungscode: {code}', {
        name: family!.name,
        code: family!.invite_code,
      }),
    });
  }

  function leave() {
    Alert.alert(t('Familie verlassen?'), t('Du siehst danach keine gemeinsamen Rezepte und Listen mehr.'), [
      { text: t('Abbrechen'), style: 'cancel' },
      {
        text: t('Verlassen'),
        style: 'destructive',
        onPress: async () => {
          await supabase.from('family_members').delete().eq('family_id', family!.id).eq('user_id', userId!);
          await refresh();
        },
      },
    ]);
  }

  return (
    <Screen>
      <Card>
        <H2>{family!.name}</H2>
        <Muted>{t('Einladungscode')}</Muted>
        <Text selectable style={{ fontSize: 32, fontWeight: '800', letterSpacing: 4, color: C.primary }}>
          {family!.invite_code}
        </Text>
        <Button title={t('Familienmitglied einladen')} onPress={invite} />
      </Card>

      <H2>
        {t('Mitglieder (')}
        {members.length})
      </H2>
      {members.map((m) => (
        <Card key={m.id} onPress={m.id === userId ? () => router.push('/profil') : undefined}>
          <Row>
            <Text style={{ fontSize: 28 }}>{m.avatar_emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600', fontSize: 16, color: C.text }}>
                {m.display_name} {m.id === userId ? t('(du)') : ''}
              </Text>
              {m.dislikes ? (
                <Muted>
                  {t('Mag nicht: ')}
                  {m.dislikes}
                </Muted>
              ) : null}
              {personAllergens(m).length || m.allergies ? (
                <Muted>
                  {t('⚠ Allergien:')}{' '}
                  {[
                    ...(m.allergens ?? [])
                      .filter((k) => k in ALLERGEN_BY_KEY)
                      .map((k) => ALLERGEN_BY_KEY[k as keyof typeof ALLERGEN_BY_KEY].short),
                    m.allergies,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </Muted>
              ) : null}
            </View>
            {m.id === userId ? <Muted>{t('Bearbeiten ›')}</Muted> : null}
          </Row>
        </Card>
      ))}
      <Muted>{t('Abneigungen und Allergien werden beim Wochenvorschlag berücksichtigt.')}</Muted>

      <BalanceCard />
      <MealsCard />
      <CalendarCard />
      <BringCard />
      <StaplesCard />
      <PantryCard />
      <LanguageCard />

      <Button variant="secondary" title={t('Abmelden')} onPress={() => supabase.auth.signOut()} />
      <Button variant="danger" title={t('Familie verlassen')} onPress={leave} />
    </Screen>
  );
}
