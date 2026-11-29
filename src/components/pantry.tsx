import { useState } from 'react';
import { View } from 'react-native';

import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { Button, Card, Chip, H2, Input, Muted, Row } from './ui';
import { t } from '@/lib/i18n';

/** Vorrat bearbeiten: diese Zutaten landen nie automatisch auf der Einkaufsliste. */
export function PantryCard() {
  const { family, refresh } = useSession();
  const [text, setText] = useState('');
  const pantry = family?.pantry ?? [];

  async function save(next: string[]) {
    await supabase.from('families').update({ pantry: next }).eq('id', family!.id);
    await refresh();
  }

  return (
    <Card>
      <H2>{t('Vorrat')}</H2>
      <Muted>{t('Das habt ihr immer im Haus. Es kommt nicht automatisch auf die Einkaufsliste. Tippen zum Entfernen.')}</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {pantry.map((p) => (
          <Chip key={p} label={`${p} ✕`} onPress={() => save(pantry.filter((x) => x !== p))} />
        ))}
      </View>
      <Row>
        <View style={{ flex: 1 }}>
          <Input value={text} onChangeText={setText} placeholder={t('z. B. Reis, Senf, Brühe')} />
        </View>
        <Button
          small
          title="+"
          onPress={() => {
            const add = text
              .split(',')
              .map((x) => x.trim().toLowerCase())
              .filter((x) => x && !pantry.includes(x));
            if (add.length) save([...pantry, ...add]);
            setText('');
          }}
        />
      </Row>
    </Card>
  );
}
