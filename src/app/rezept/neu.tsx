import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, CATEGORY_STYLE, Card, Chip, H2, Input, Muted, Row, Screen } from '@/components/ui';
import { ALLERGENS, detectAllergens, type AllergenKey } from '@/lib/allergens';
import { importRecipeFromUrl, rememberSite, ingredientsFromText, saveRecipe } from '@/lib/api';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import type { Category, Recipe, RecipeDraft } from '@/lib/types';
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/planner';
import { guessCategory } from '../../../supabase/functions/_shared/food';
import { t } from '@/lib/i18n';

const EMPTY: RecipeDraft = {
  title: '',
  description: null,
  image_url: null,
  source_url: null,
  source_name: null,
  servings: 4,
  total_minutes: null,
  category: 'vegetarisch',
  tags: [],
  ingredients: [],
  steps: [],
  nutrition: null,
  meal_types: ['mittag', 'abend'],
  price_per_serving: null,
};

export default function NeuesRezept() {
  const { id, url: initialUrl } = useLocalSearchParams<{ id?: string; url?: string }>();
  const { family } = useSession();
  const [url, setUrl] = useState(initialUrl ?? '');
  const [draft, setDraft] = useState<RecipeDraft>(EMPTY);
  const [ingText, setIngText] = useState('');
  const [stepText, setStepText] = useState('');
  const [tagText, setTagText] = useState('');
  const [catTouched, setCatTouched] = useState(false);
  const [priceText, setPriceText] = useState('');
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [allergenOverride, setAllergenOverride] = useState<AllergenKey[] | null>(null);
  const detected = useMemo(() => detectAllergens(ingredientsFromText(ingText), draft.title), [ingText, draft.title]);
  const allergens = allergenOverride ?? detected;
  const toggleAllergen = (k: AllergenKey) =>
    setAllergenOverride(allergens.includes(k) ? allergens.filter((x) => x !== k) : [...allergens, k]);

  function apply(r: RecipeDraft) {
    // Frühstücksrezepte an Stichworten erkennen
    const breakfast = [r.title, ...(r.tags ?? [])]
      .join(' ')
      .toLowerCase()
      .match(/frühstück|brunch|porridge|müsli|overnight|pancake|pfannkuchen|smoothie/);
    const meal_types = r.meal_types?.length ? r.meal_types : breakfast ? ['fruehstueck'] : ['mittag', 'abend'];
    setDraft({ ...r, meal_types, price_per_serving: r.price_per_serving ?? null });
    setPriceText(r.price_per_serving != null ? String(r.price_per_serving).replace('.', ',') : '');
    setIngText(r.ingredients.map((i) => i.raw).join('\n'));
    setStepText(r.steps.join('\n\n'));
    setTagText(r.tags.join(', '));
    setCatTouched(true);
    setAllergenOverride(r.allergens ? (r.allergens as AllergenKey[]) : null);
  }

  useEffect(() => {
    if (!id) return;
    supabase
      .from('recipes')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data }) => data && apply(data as Recipe));
  }, [id]);

  useEffect(() => {
    if (initialUrl) doImport(initialUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  async function paste() {
    const text = await Clipboard.getStringAsync();
    if (text) setUrl(text.trim());
  }

  async function doImport(u = url) {
    if (!u.trim()) return;
    setImporting(true);
    try {
      apply(await importRecipeFromUrl(u.trim()));
    } catch (e) {
      Alert.alert(t('Import nicht möglich'), errorText(e) + '\n\n' + t('Du kannst das Rezept auch unten von Hand eintragen.'));
    } finally {
      setImporting(false);
    }
  }

  async function save() {
    if (!draft.title.trim()) return Alert.alert(t('Titel fehlt'), t('Wie heißt das Gericht?'));
    const ingredients = ingredientsFromText(ingText);
    const final: RecipeDraft = {
      ...draft,
      title: draft.title.trim(),
      ingredients,
      allergens: allergenOverride,
      price_per_serving: priceText.trim() ? Math.max(0, parseFloat(priceText.replace(',', '.')) || 0) : null,
      tags: tagText
        .split(',')
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean),
      steps: stepText
        .split(/\n\s*\n|\n(?=\d+[.)]\s)/)
        .map((s) => s.trim())
        .filter(Boolean),
      category: catTouched
        ? draft.category
        : guessCategory(
            draft.title,
            ingredients.map((i) => i.raw),
          ),
    };
    setSaving(true);
    try {
      const saved = await saveRecipe(family!.id, final, id);
      if (!id) rememberSite(family!.id, final.source_url);
      router.dismiss();
      if (!id) router.push(`/rezept/${saved.id}`);
    } catch (e) {
      Alert.alert(t('Speichern fehlgeschlagen'), errorText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? t('Gericht anpassen') : t('Neues Gericht') }} />
      {!id && (
        <Card>
          <H2>{t('Von einer Webseite')}</H2>
          <Muted>{t('Link von Chefkoch, EatSmarter, HelloFresh und vielen anderen Rezeptseiten.')}</Muted>
          <Input
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            keyboardType="url"
            placeholder={t('https://www.chefkoch.de/rezepte/…')}
          />
          <Row>
            <Button style={{ flex: 1 }} variant="secondary" title={t('Einfügen')} onPress={paste} />
            <Button style={{ flex: 2 }} title={t('Importieren')} onPress={() => doImport()} loading={importing} />
          </Row>
        </Card>
      )}

      <H2>{id ? t('Gericht anpassen') : draft.title ? t('Prüfen und speichern') : t('Oder selbst eintragen')}</H2>
      <Input
        label={t('Titel')}
        value={draft.title}
        onChangeText={(title) => setDraft({ ...draft, title })}
        placeholder={t('z. B. Omas Kartoffelsuppe')}
      />
      <Muted>{t('Kategorie')}</Muted>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(Object.keys(CATEGORY_STYLE) as Category[]).map((c) => (
          <Chip
            key={c}
            label={`${CATEGORY_STYLE[c].emoji} ${t(CATEGORY_STYLE[c].label)}`}
            active={catTouched && draft.category === c}
            onPress={() => {
              setCatTouched(true);
              setDraft({ ...draft, category: c });
            }}
          />
        ))}
      </ScrollView>
      {!catTouched && <Muted>{t('Wenn du nichts wählst, erkennt die App die Kategorie aus den Zutaten.')}</Muted>}
      <Muted>{t('Passt zu')}</Muted>
      <Row style={{ flexWrap: 'wrap' }}>
        {MEAL_ORDER.map((m) => (
          <Chip
            key={m}
            label={MEAL_SHORT[m]}
            active={draft.meal_types.includes(m)}
            onPress={() => {
              const next = draft.meal_types.includes(m) ? draft.meal_types.filter((x) => x !== m) : [...draft.meal_types, m];
              if (next.length) setDraft({ ...draft, meal_types: next });
            }}
          />
        ))}
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Input
            label={t('Portionen')}
            keyboardType="number-pad"
            value={String(draft.servings)}
            onChangeText={(t) => setDraft({ ...draft, servings: Math.max(1, parseInt(t) || 1) })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Input
            label={t('Zeit (Min.)')}
            keyboardType="number-pad"
            value={draft.total_minutes ? String(draft.total_minutes) : ''}
            onChangeText={(t) => setDraft({ ...draft, total_minutes: parseInt(t) || null })}
          />
        </View>
      </Row>
      <Input
        label={t('Zutaten (eine pro Zeile)')}
        multiline
        value={ingText}
        onChangeText={setIngText}
        placeholder={t('500 g Kartoffeln\n1 Zwiebel\n1 l Gemüsebrühe')}
      />
      <Input
        label={t('Zubereitung (Schritte mit Leerzeile trennen)')}
        multiline
        value={stepText}
        onChangeText={setStepText}
        placeholder={t('Kartoffeln schälen und würfeln …')}
      />
      <Input
        label={t('Kosten pro Portion in € (optional, für die Wochenkosten)')}
        keyboardType="decimal-pad"
        value={priceText}
        onChangeText={setPriceText}
        placeholder="z. B. 2,50"
      />
      <Input label={t('Stichworte (mit Komma)')} value={tagText} onChangeText={setTagText} placeholder={t('schnell, kinder, sommer')} />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Input
            label={t('Quelle')}
            value={draft.source_name ?? ''}
            onChangeText={(v) => setDraft({ ...draft, source_name: v || null })}
            placeholder={t('z. B. Oma, Kochbuch, chefkoch.de')}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Input
            label={t('Link zum Original')}
            value={draft.source_url ?? ''}
            autoCapitalize="none"
            keyboardType="url"
            onChangeText={(v) => setDraft({ ...draft, source_url: v.trim() || null })}
            placeholder="https://…"
          />
        </View>
      </Row>
      <Card>
        <H2
          right={
            allergenOverride ? (
              <Button small variant="ghost" title={t('Automatisch')} onPress={() => setAllergenOverride(null)} />
            ) : undefined
          }>
          {t('Allergene')}
        </H2>
        <Muted style={{ fontSize: 13 }}>
          {allergenOverride
            ? t('Von dir festgelegt. „Automatisch“ erkennt sie wieder aus den Zutaten.')
            : t('Automatisch aus den Zutaten erkannt. Tippen, um zu korrigieren.')}
        </Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {ALLERGENS.map((a) => (
            <Chip key={a.key} label={`${a.emoji} ${a.short}`} active={allergens.includes(a.key)} onPress={() => toggleAllergen(a.key)} />
          ))}
        </View>
      </Card>
      <Button title={id ? t('Änderungen speichern') : t('Gericht speichern')} onPress={save} loading={saving} />
    </Screen>
  );
}
