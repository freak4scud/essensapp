import { useState } from 'react';

import { discoverRecipes, saveRecipe } from '@/lib/api';
import { Alert } from '@/lib/alert';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import { Button } from './ui';
import { t } from '@/lib/i18n';

// Gemischte Suchbegriffe, damit der Wochenvorschlag gleich ausgewogen planen kann
const STARTER = ['schnelle familienküche', 'vegetarisch', 'lachs', 'hähnchen', 'nudelauflauf', 'linsen'];

/** Lädt ein Startpaket echter Rezepte von Chefkoch & EatSmarter in die Sammlung. */
export function StarterPackButton({ onDone, title = '📦 Startpaket laden (ca. 15 Rezepte)' }: { onDone?: () => void; title?: string }) {
  const { family } = useSession();
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    try {
      const results = await Promise.all(STARTER.map((q) => discoverRecipes(q).catch(() => ({ query: q, recipes: [] }))));
      const { data: existing } = await supabase.from('recipes').select('source_url').eq('family_id', family!.id);
      const have = new Set((existing ?? []).map((r) => r.source_url));
      let saved = 0;
      for (const r of results.flatMap((x) => x.recipes.slice(0, 3))) {
        if (!r.source_url || have.has(r.source_url)) continue;
        have.add(r.source_url);
        await saveRecipe(family!.id, r)
          .then(() => saved++)
          .catch(() => null);
      }
      Alert.alert(
        saved ? t('Startpaket geladen') : t('Keine neuen Rezepte'),
        saved
          ? t('{n} Rezepte sind jetzt in eurer Sammlung. Bewertet, was euch schmeckt, dann werden die Vorschläge immer besser.', {
              n: saved,
            })
          : t('Bitte später nochmal versuchen.'),
      );
      onDone?.();
    } catch (e) {
      Alert.alert(t('Hoppla'), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return <Button title={busy ? t('Lade Rezepte… (ca. 20 Sek.)') : title} onPress={load} loading={busy} />;
}
