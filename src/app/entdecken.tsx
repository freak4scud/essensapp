import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, C, Card, CategoryBadge, Chip, Empty, H2, Input, Loading, Muted, Row, Screen } from '@/components/ui';
import { discoverRecipes, saveRecipe } from '@/lib/api';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { RecipeDraft } from '@/lib/types';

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
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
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
  const month = new Date().getMonth();

  async function search(query?: string) {
    setLoading(true);
    setResult(null);
    try {
      setResult(await discoverRecipes(query));
    } catch (e) {
      Alert.alert('Hoppla', errorText(e));
    } finally {
      setLoading(false);
    }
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
      Alert.alert('Hoppla', errorText(e));
    }
  }

  return (
    <Screen>
      <Muted>
        Ideen von Chefkoch und EatSmarter (weitere Seiten lassen sich ergänzen). Speichere, was euch gefällt, oder setze es direkt auf die
        Wunschliste.
      </Muted>
      <Input
        value={q}
        onChangeText={setQ}
        placeholder="Wonach ist euch? z. B. Linsen, Pasta, Auflauf"
        onSubmitEditing={() => search(q)}
        returnKeyType="search"
      />
      <Row>
        <Button style={{ flex: 1 }} title="Suchen" onPress={() => search(q)} />
        <Button
          style={{ flex: 1 }}
          variant="secondary"
          title="🎲 Überrasch mich"
          onPress={() => {
            setQ('');
            search();
          }}
        />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {SEASON[month].map((s) => (
          <Chip
            key={s}
            label={`🌿 ${s}`}
            onPress={() => {
              setQ(s);
              search(s);
            }}
          />
        ))}
        {IDEAS.map((s) => (
          <Chip
            key={s}
            label={s}
            onPress={() => {
              setQ(s);
              search(s);
            }}
          />
        ))}
      </ScrollView>
      <Muted>🌿 = Saison im {MONTHS[month]}</Muted>

      <Card>
        <H2>Reste verwerten</H2>
        <Input value={leftovers} onChangeText={setLeftovers} placeholder="Was ist noch da? z. B. Zucchini, Feta, Reis" />
        <Button
          small
          variant="secondary"
          title="Rezepte mit diesen Zutaten"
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

      {loading ? (
        <>
          <Loading />
          <Muted style={{ textAlign: 'center' }}>Durchsuche Kochseiten …</Muted>
        </>
      ) : result && result.recipes.length === 0 ? (
        <Empty emoji="🤷" text={`Zu „${result.query}“ nichts gefunden. Probier einen anderen Begriff.`} />
      ) : (
        result && (
          <>
            <H2>Ideen zu „{result.query}“</H2>
            {result.recipes.map((r) => {
              const savedId = saved[r.source_url!];
              return (
                <Card key={r.source_url} style={{ padding: 0, overflow: 'hidden' }}>
                  {r.image_url ? <Image source={{ uri: r.image_url }} style={{ width: '100%', height: 160 }} contentFit="cover" /> : null}
                  <View style={{ padding: 14, gap: 6 }}>
                    <Text style={{ fontWeight: '700', fontSize: 17, color: C.text }}>{r.title}</Text>
                    <Row style={{ flexWrap: 'wrap' }}>
                      <CategoryBadge category={r.category} />
                      {r.total_minutes ? <Muted>⏱ {r.total_minutes} Min.</Muted> : null}
                      {r.nutrition?.calories ? <Muted>· {r.nutrition.calories} kcal</Muted> : null}
                      <Muted>· {r.source_name}</Muted>
                    </Row>
                    <Muted>
                      {r.ingredients.length} Zutaten:{' '}
                      {r.ingredients
                        .slice(0, 6)
                        .map((i) => i.name)
                        .join(', ')}
                      {r.ingredients.length > 6 ? ' …' : ''}
                    </Muted>
                    {savedId ? (
                      <Row>
                        <Text style={{ color: C.green, flex: 1 }}>✓ Gespeichert</Text>
                        <Button small variant="secondary" title="Ansehen" onPress={() => router.push(`/rezept/${savedId}`)} />
                      </Row>
                    ) : (
                      <Row>
                        <Button small style={{ flex: 1 }} title="Speichern" onPress={() => save(r, false)} />
                        <Button small style={{ flex: 1 }} variant="secondary" title="💭 Wünschen" onPress={() => save(r, true)} />
                        <Button small variant="ghost" title="🌐" onPress={() => Linking.openURL(r.source_url!)} />
                      </Row>
                    )}
                  </View>
                </Card>
              );
            })}
            <Button variant="secondary" title="Mehr Ideen" onPress={() => search(q || undefined)} />
          </>
        )
      )}
    </Screen>
  );
}
