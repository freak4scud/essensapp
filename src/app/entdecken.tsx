import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, C, Card, CategoryBadge, Chip, Empty, H2, Input, Loading, Muted, Row, Screen } from '@/components/ui';
import { addSite, discoverRecipes, listSites, saveRecipe, useLiveQuery, type SearchRegion } from '@/lib/api';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { RecipeDraft } from '@/lib/types';
import { localizedList, t } from '@/lib/i18n';
import { COUNTRIES, COUNTRY_BY_KEY } from '../../supabase/functions/_shared/countries';

// Was gerade Saison hat (Deutschland), als Ideen für die Suche
const SEASON: Record<number, string[]> = {
  0: ['grünkohl', 'rosenkohl', 'pastinake', 'rotkohl', 'lauch'],
  1: ['wirsing', 'feldsalat', 'chicorée', 'schwarzwurzel', 'steckrübe'],
  2: ['bärlauch', 'spinat', 'lauch', 'radieschen'],
  3: ['spargel', 'bärlauch', 'rhabarber', 'frühlingszwiebel'],
  4: ['spargel', 'erdbeeren', 'kohlrabi', 'rhabarber'],
  5: ['zucchini', 'erbsen', 'kirschen', 'blumenkohl'],
  6: ['tomate', 'zucchini', 'paprika', 'bohnen', 'gurke'],
  7: ['aubergine', 'mais', 'tomate', 'pfifferlinge', 'brombeeren'],
  8: ['kürbis', 'pflaumen', 'pilze', 'äpfel', 'mangold'],
  9: ['kürbis', 'rote bete', 'pilze', 'birnen', 'kartoffeln'],
  10: ['kürbis', 'grünkohl', 'maronen', 'rotkohl', 'pastinake'],
  11: ['grünkohl', 'rosenkohl', 'rotkohl', 'maronen', 'feldsalat'],
};
const MONTHS = localizedList([
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
]);
const IDEAS = [
  'schnell',
  'vegetarisch',
  'one pot',
  'ofengericht',
  'kinder',
  'curry',
  'bowl',
  'suppe',
  'low carb',
  'fisch',
  'mediterran',
  'asiatisch',
];

export default function Entdecken() {
  const params = useLocalSearchParams<{ q?: string }>();
  const { family } = useSession();
  const [q, setQ] = useState(params.q ?? '');
  const [leftovers, setLeftovers] = useState('');
  const [result, setResult] = useState<{ query: string; recipes: RecipeDraft[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [region, setRegion] = useState<SearchRegion>('alle');
  const [country, setCountry] = useState<string | null>(null);
  const [siteUrl, setSiteUrl] = useState('');
  const [addingSite, setAddingSite] = useState(false);
  const month = new Date().getMonth();
  const familyId = family!.id;
  const sites = useLiveQuery(() => listSites(familyId), [familyId], ['recipe_sites']);

  async function search(query?: string, opts: { country?: string | null; region?: SearchRegion } = {}) {
    setLoading(true);
    setResult(null);
    try {
      setResult(await discoverRecipes(familyId, { query, country: opts.country ?? country, region: opts.region ?? region }));
    } catch (e) {
      Alert.alert(t('Hoppla'), errorText(e));
    } finally {
      setLoading(false);
    }
  }

  async function addWebsite() {
    if (!siteUrl.trim()) return;
    setAddingSite(true);
    try {
      const site = await addSite(familyId, siteUrl);
      setSiteUrl('');
      sites.reload();
      Alert.alert(
        t('Webseite hinzugefügt'),
        site.search
          ? t('„{name}“ wird ab jetzt bei jeder Rezeptsuche mit durchsucht.', { name: site.name })
          : t('„{name}“ hat keine eigene Suche. Die App nimmt Rezepte von der Startseite mit in die Suche.', { name: site.name }),
      );
    } catch (e) {
      Alert.alert(t('Hoppla'), errorText(e));
    } finally {
      setAddingSite(false);
    }
  }

  async function removeSite(id: string) {
    await supabase.from('recipe_sites').delete().eq('id', id);
    sites.reload();
  }

  useEffect(() => {
    search(params.q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(r: RecipeDraft, alsoWish: boolean) {
    try {
      const rec = await saveRecipe(family!.id, r);
      setSaved((s) => ({ ...s, [r.source_url!]: rec.id }));
      if (alsoWish) await supabase.from('wishes').insert({ family_id: family!.id, recipe_id: rec.id, title: rec.title });
    } catch (e) {
      Alert.alert(t('Hoppla'), errorText(e));
    }
  }

  return (
    <Screen>
      <Muted>
        {t(
          'Durchsucht deutsche und internationale Kochseiten (Chefkoch, EatSmarter, BBC Good Food, Marmiton, GialloZafferano, Recetas und mehr) und eure eigenen Webseiten. Speichere, was euch gefällt, oder setze es direkt auf die Wunschliste.',
        )}
      </Muted>
      <Input
        value={q}
        onChangeText={setQ}
        placeholder={t('Wonach ist euch? z. B. Linsen, Pasta, Auflauf')}
        onSubmitEditing={() => search(q)}
        returnKeyType="search"
      />
      <Row>
        <Button style={{ flex: 1 }} title={t('Suchen')} onPress={() => search(q)} />
        <Button
          style={{ flex: 1 }}
          variant="secondary"
          title={t('🎲 Überrasch mich')}
          onPress={() => {
            setQ('');
            setCountry(null);
            search(undefined, { country: null });
          }}
        />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(
          [
            ['alle', t('🌐 Alle Seiten')],
            ['de', t('🇩🇪 Deutschsprachig')],
            ['int', t('🌍 International')],
            ['eigene', t('★ Eigene Seiten')],
          ] as [SearchRegion, string][]
        ).map(([r, label]) => (
          <Chip
            key={r}
            label={label}
            active={region === r}
            onPress={() => {
              setRegion(r);
              search(q || undefined, { region: r });
            }}
          />
        ))}
      </ScrollView>
      <H2>{t('🌍 Nach Ländern')}</H2>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {COUNTRIES.map((c) => (
          <Chip
            key={c.key}
            label={`${c.flag} ${t(c.label)}`}
            active={country === c.key}
            onPress={() => {
              const next = country === c.key ? null : c.key;
              setCountry(next);
              search(q || undefined, { country: next });
            }}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {SEASON[month].map((s) => (
          <Chip
            key={s}
            label={`🌿 ${t(s)}`}
            onPress={() => {
              setQ(t(s));
              setCountry(null);
              search(t(s), { country: null });
            }}
          />
        ))}
        {IDEAS.map((s) => (
          <Chip
            key={s}
            label={t(s)}
            onPress={() => {
              setQ(t(s));
              setCountry(null);
              search(t(s), { country: null });
            }}
          />
        ))}
      </ScrollView>
      <Muted>
        {t('🌿 = Saison im ')}
        {MONTHS[month]}
      </Muted>

      {loading ? (
        <>
          <Loading />
          <Muted style={{ textAlign: 'center' }}>
            {country ? t('Durchsuche Kochseiten nach {c} …', { c: t(COUNTRY_BY_KEY[country].label) }) : t('Durchsuche Kochseiten …')}
          </Muted>
        </>
      ) : result && result.recipes.length === 0 ? (
        <Empty emoji="🤷" text={t('Zu „{q}“ nichts gefunden. Probier einen anderen Begriff.', { q: result.query })} />
      ) : (
        result && (
          <>
            <H2>{result.query ? t('Ideen zu „{q}“', { q: result.query }) : t('Ideen für euch')}</H2>
            {result.recipes.map((r) => {
              const savedId = saved[r.source_url!];
              return (
                <Card key={r.source_url} style={{ padding: 0, overflow: 'hidden' }}>
                  {r.image_url ? <Image source={{ uri: r.image_url }} style={{ width: '100%', height: 160 }} contentFit="cover" /> : null}
                  <View style={{ padding: 14, gap: 6 }}>
                    <Text style={{ fontWeight: '700', fontSize: 17, color: C.text }}>{r.title}</Text>
                    <Row style={{ flexWrap: 'wrap' }}>
                      <CategoryBadge category={r.category} />
                      {r.total_minutes ? (
                        <Muted>
                          ⏱ {r.total_minutes}
                          {t(' Min.')}
                        </Muted>
                      ) : null}
                      {r.nutrition?.calories ? (
                        <Muted>
                          · {r.nutrition.calories}
                          {t(' kcal')}
                        </Muted>
                      ) : null}
                    </Row>
                    <Muted style={{ fontSize: 13 }}>{t('🌐 Quelle: {name}', { name: r.source_name ?? '' })}</Muted>
                    <Muted>
                      {r.ingredients.length}
                      {t(' Zutaten:')}{' '}
                      {r.ingredients
                        .slice(0, 6)
                        .map((i) => i.name)
                        .join(', ')}
                      {r.ingredients.length > 6 ? ' …' : ''}
                    </Muted>
                    {savedId ? (
                      <Row>
                        <Text style={{ color: C.green, flex: 1 }}>{t('✓ Gespeichert')}</Text>
                        <Button small variant="secondary" title={t('Ansehen')} onPress={() => router.push(`/rezept/${savedId}`)} />
                      </Row>
                    ) : (
                      <Row>
                        <Button small style={{ flex: 1 }} title={t('Speichern')} onPress={() => save(r, false)} />
                        <Button small style={{ flex: 1 }} variant="secondary" title={t('💭 Wünschen')} onPress={() => save(r, true)} />
                        <Button small variant="ghost" title={t('🌐 Original')} onPress={() => Linking.openURL(r.source_url!)} />
                      </Row>
                    )}
                  </View>
                </Card>
              );
            })}
            <Button variant="secondary" title={t('Mehr Ideen')} onPress={() => search(q || undefined)} />
          </>
        )
      )}

      <Card>
        <H2>{t('Reste verwerten')}</H2>
        <Input value={leftovers} onChangeText={setLeftovers} placeholder={t('Was ist noch da? z. B. Zucchini, Feta, Reis')} />
        <Button
          small
          variant="secondary"
          title={t('Rezepte mit diesen Zutaten')}
          onPress={() => {
            const words = leftovers
              .split(/[,\s]+/)
              .filter(Boolean)
              .slice(0, 3)
              .join(' ');
            if (words) {
              setQ(words);
              search(words);
            }
          }}
        />
      </Card>

      <Card>
        <H2>{t('🔗 Eigene Webseiten')}</H2>
        <Muted style={{ fontSize: 13 }}>
          {t(
            'Lieblingsblog oder Kochseite hinzufügen: Die App prüft die Seite und durchsucht sie ab jetzt bei jeder Rezeptsuche mit. Seiten, von denen ihr ein Rezept per Link holt, kommen automatisch dazu.',
          )}
        </Muted>
        {(sites.data ?? []).map((site) => (
          <Row key={site.id} style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.text, fontWeight: '600' }}>{site.name}</Text>
              <Muted style={{ fontSize: 12 }}>
                {new URL(site.base_url).hostname.replace(/^www\./, '')} · {site.search_url ? t('mit Suche') : t('Startseite')}
              </Muted>
            </View>
            <Button small variant="ghost" title="✕" onPress={() => removeSite(site.id)} />
          </Row>
        ))}
        <Row>
          <View style={{ flex: 1 }}>
            <Input
              value={siteUrl}
              onChangeText={setSiteUrl}
              autoCapitalize="none"
              keyboardType="url"
              placeholder={t('z. B. www.lieblingsblog.de')}
            />
          </View>
          <Button small title={t('+ Hinzufügen')} onPress={addWebsite} loading={addingSite} />
        </Row>
      </Card>
    </Screen>
  );
}
