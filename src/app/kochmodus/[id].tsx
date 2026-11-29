import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, C, Loading, Muted, Row } from '@/components/ui';
import { itemLabel } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Recipe } from '@/lib/types';
import { t } from '@/lib/i18n';

/** Schritt-für-Schritt-Ansicht mit großer Schrift. Der Bildschirm bleibt an. */
export default function Kochmodus() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [step, setStep] = useState(-1); // -1 = Zutatenübersicht
  const [done, setDone] = useState<Set<number>>(new Set());

  useEffect(() => {
    supabase
      .from('recipes')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data }) => setRecipe(data as Recipe));
  }, [id]);

  if (!recipe) return <Loading />;
  const total = recipe.steps.length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ padding: 20, flex: 1, gap: 16 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Muted>{step < 0 ? t('Zutaten bereitlegen') : t('Schritt {n} von {total}', { n: step + 1, total })}</Muted>
          <Button small variant="ghost" title={t('Fertig')} onPress={() => router.back()} />
        </Row>
        <Text style={{ fontSize: 22, fontWeight: '700', color: C.text }}>{recipe.title}</Text>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 10 }}>
          {step < 0 ? (
            recipe.ingredients.map((ing, i) => (
              <Pressable
                key={i}
                onPress={() => {
                  const n = new Set(done);
                  n.has(i) ? n.delete(i) : n.add(i);
                  setDone(n);
                }}>
                <Text
                  style={{
                    fontSize: 20,
                    color: done.has(i) ? C.muted : C.text,
                    textDecorationLine: done.has(i) ? 'line-through' : 'none',
                  }}>
                  {done.has(i) ? '☑' : '☐'} {itemLabel(ing)}
                </Text>
              </Pressable>
            ))
          ) : (
            <Text style={{ fontSize: 26, lineHeight: 36, color: C.text }}>{recipe.steps[step]}</Text>
          )}
        </ScrollView>
        <Row>
          <Button style={{ flex: 1 }} variant="secondary" title={t('‹ Zurück')} disabled={step < 0} onPress={() => setStep(step - 1)} />
          {step < total - 1 ? (
            <Button style={{ flex: 1 }} title={t('Weiter ›')} onPress={() => setStep(step + 1)} />
          ) : (
            <Button style={{ flex: 1 }} title={t('Guten Appetit! 🎉')} onPress={() => router.replace(`/rezept/${recipe.id}`)} />
          )}
        </Row>
      </View>
    </SafeAreaView>
  );
}
