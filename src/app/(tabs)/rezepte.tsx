import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import {
  Button,
  C,
  CATEGORY_STYLE,
  Card,
  CategoryBadge,
  Chip,
  Empty,
  Input,
  Loading,
  Muted,
  RecipeThumb,
  Row,
  Screen,
  Stars,
} from '@/components/ui';
import { StarterPackButton } from '@/components/starter';
import { ALLERGENS, ALLERGEN_BY_KEY, allergensOf, personAllergens, type AllergenKey } from '@/lib/allergens';
import { fetchRecipes, useLiveQuery } from '@/lib/api';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import type { Category, Rating } from '@/lib/types';
import { t } from '@/lib/i18n';
import { COUNTRIES, countryOf } from '../../../supabase/functions/_shared/countries';

type Sort = 'name' | 'beliebt' | 'schnell' | 'neu' | 'allergenarm';

export default function Rezepte() {
  const { family, userId, members } = useSession();
  const familyId = family!.id;
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | null>(null);
  const [sort, setSort] = useState<Sort>('beliebt');
  const [onlyUnrated, setOnlyUnrated] = useState(false);
  const [without, setWithout] = useState<AllergenKey[]>([]);
  const [showAllergens, setShowAllergens] = useState(false);
  const [country, setCountry] = useState<string | null>(null);
  const familyAllergens = useMemo(
    () => [...new Set([...members.flatMap((m) => personAllergens(m)), ...((family!.balance?.excludeAllergens ?? []) as AllergenKey[])])],
    [members, family],
  );
  const toggleWithout = (k: AllergenKey) => setWithout((w) => (w.includes(k) ? w.filter((x) => x !== k) : [...w, k]));
  const familyActive = familyAllergens.length > 0 && familyAllergens.every((k) => without.includes(k));

  const { data, loading, reload } = useLiveQuery(
    async () => {
      const [recipes, ratings] = await Promise.all([
        fetchRecipes(familyId),
        supabase.from('ratings').select('recipe_id, user_id, stars').eq('family_id', familyId),
      ]);
      return { recipes, ratings: (ratings.data ?? []) as Rating[] };
    },
    [familyId],
    ['ratings'],
  );

  const presentCountries = useMemo(() => {
    const keys = new Set((data?.recipes ?? []).map((r) => countryOf(r)?.key).filter(Boolean));
    return COUNTRIES.filter((c) => keys.has(c.key));
  }, [data]);

  const list = useMemo(() => {
    if (!data) return [];
    const avg = new Map<string, number>();
    const mine = new Set<string>();
    for (const r of data.recipes) {
      const rs = data.ratings.filter((x) => x.recipe_id === r.id);
      if (rs.length) avg.set(r.id, rs.reduce((s, x) => s + x.stars, 0) / rs.length);
      if (rs.some((x) => x.user_id === userId)) mine.add(r.id);
    }
    const s = q.trim().toLowerCase();
    const al = new Map(data.recipes.map((r) => [r.id, allergensOf(r)]));
    const countries = new Map(data.recipes.map((r) => [r.id, countryOf(r)?.key ?? null]));
    let out = data.recipes.filter(
      (r) =>
        (!cat || r.category === cat) &&
        !without.some((k) => al.get(r.id)!.includes(k)) &&
        (!country || countries.get(r.id) === country) &&
        (!onlyUnrated || !mine.has(r.id)) &&
        (!s ||
          r.title.toLowerCase().includes(s) ||
          r.tags.some((t) => t.includes(s)) ||
          r.ingredients.some((i) => i.name.toLowerCase().includes(s))),
    );
    out = [...out].sort((a, b) => {
      if (sort === 'beliebt') return (avg.get(b.id) ?? 0) - (avg.get(a.id) ?? 0);
      if (sort === 'schnell') return (a.total_minutes ?? 999) - (b.total_minutes ?? 999);
      if (sort === 'neu') return b.created_at.localeCompare(a.created_at);
      if (sort === 'allergenarm') return al.get(a.id)!.length - al.get(b.id)!.length || (avg.get(b.id) ?? 0) - (avg.get(a.id) ?? 0);
      return a.title.localeCompare(b.title, 'de');
    });
    return out.map((r) => ({
      r,
      allergens: al.get(r.id)!,
      avg: avg.get(r.id),
      count: data.ratings.filter((x) => x.recipe_id === r.id).length,
    }));
  }, [data, q, cat, sort, onlyUnrated, userId, without, country]);

  return (
    <Screen>
      <Row>
        <Button style={{ flex: 1 }} title={t('+ Neues Gericht')} onPress={() => router.push('/rezept/neu')} />
        <Button style={{ flex: 1 }} variant="secondary" title={t('💡 Rezeptsuche')} onPress={() => router.push('/entdecken')} />
      </Row>
      <Input value={q} onChangeText={setQ} placeholder={t('Suchen: Titel, Zutat oder Stichwort (z. B. Zucchini)')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip label={t('Alle')} active={!cat} onPress={() => setCat(null)} />
        {(Object.keys(CATEGORY_STYLE) as Category[]).map((c) => (
          <Chip
            key={c}
            label={`${CATEGORY_STYLE[c].emoji} ${t(CATEGORY_STYLE[c].label)}`}
            active={cat === c}
            onPress={() => setCat(cat === c ? null : c)}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(['beliebt', 'schnell', 'allergenarm', 'neu', 'name'] as Sort[]).map((s) => (
          <Chip
            key={s}
            label={{ beliebt: '★ Beliebt', schnell: '⏱ Schnell', allergenarm: '🛡 Allergenarm', neu: '🆕 Neu', name: 'A–Z' }[s]}
            active={sort === s}
            onPress={() => setSort(s)}
          />
        ))}
        <Chip label={t('Von mir unbewertet')} active={onlyUnrated} onPress={() => setOnlyUnrated(!onlyUnrated)} />
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip
          label={
            without.length
              ? t('🚫 Ohne: {list}', { list: without.map((k) => ALLERGEN_BY_KEY[k].short).join(', ') })
              : t('🚫 Allergene filtern')
          }
          active={showAllergens || without.length > 0}
          onPress={() => setShowAllergens(!showAllergens)}
        />
        {familyAllergens.length > 0 && (
          <Chip
            label={t('👪 Passt für alle')}
            active={familyActive}
            onPress={() =>
              setWithout(
                familyActive ? without.filter((k) => !familyAllergens.includes(k)) : [...new Set([...without, ...familyAllergens])],
              )
            }
          />
        )}
        {without.length > 0 && <Chip label={t('✕ Zurücksetzen')} onPress={() => setWithout([])} />}
      </ScrollView>
      {presentCountries.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Chip label={t('🌍 Alle Länder')} active={!country} onPress={() => setCountry(null)} />
          {presentCountries.map((c) => (
            <Chip
              key={c.key}
              label={`${c.flag} ${t(c.label)}`}
              active={country === c.key}
              onPress={() => setCountry(country === c.key ? null : c.key)}
            />
          ))}
        </ScrollView>
      )}
      {showAllergens && (
        <Card style={{ gap: 8 }}>
          <Muted style={{ fontSize: 13 }}>{t('Gerichte ausblenden, die enthalten:')}</Muted>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {ALLERGENS.map((a) => (
              <Chip key={a.key} label={`${a.emoji} ${a.short}`} active={without.includes(a.key)} onPress={() => toggleWithout(a.key)} />
            ))}
          </View>
          <Muted style={{ fontSize: 12 }}>
            {t('Automatisch aus den Zutaten erkannt oder beim Gericht festgelegt. Bei echten Allergien bitte Packungsangaben prüfen.')}
          </Muted>
        </Card>
      )}

      {loading && !data ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty
          emoji="📖"
          text={
            data?.recipes.length
              ? t('Nichts gefunden.')
              : t(
                  'Noch keine Rezepte. Lade ein Startpaket, füge einen Link von Chefkoch & Co. ein (+ Neues Gericht) oder nutze die Rezeptsuche.',
                )
          }
          action={data?.recipes.length ? undefined : <StarterPackButton onDone={reload} />}
        />
      ) : (
        list.map(({ r, allergens, avg, count }) => (
          <Card key={r.id} onPress={() => router.push(`/rezept/${r.id}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <RecipeThumb uri={r.image_url} category={r.category} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontWeight: '600', fontSize: 16, color: C.text }} numberOfLines={2}>
                {r.title}
              </Text>
              <Row>
                <CategoryBadge category={r.category} />
                {r.total_minutes ? (
                  <Muted>
                    ⏱ {r.total_minutes}
                    {t(' Min.')}
                  </Muted>
                ) : null}
              </Row>
              <Text style={{ fontSize: 12, color: C.muted }} numberOfLines={1}>
                {allergens.length
                  ? allergens.map((k) => `${ALLERGEN_BY_KEY[k].emoji} ${ALLERGEN_BY_KEY[k].short}`).join('  ')
                  : t('✅ Keine Hauptallergene erkannt')}
              </Text>
              {r.source_name ? (
                <Text style={{ fontSize: 12, color: C.muted }} numberOfLines={1}>
                  {t('Quelle: {name}', { name: r.source_name })}
                </Text>
              ) : null}
              {avg ? (
                <Row>
                  <Stars value={avg} size={14} />
                  <Muted>({count})</Muted>
                </Row>
              ) : (
                <Muted>{t('Noch nicht bewertet')}</Muted>
              )}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}
