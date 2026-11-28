import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, Chip, Input, Muted, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';

const EMOJIS = ['🙂', '😎', '👩', '👨', '👧', '👦', '👵', '👴', '🧑‍🍳', '🐻', '🦊', '🐼', '🐱', '🐶', '🦄', '⚽'];

export default function Profil() {
  const { profile, refresh } = useSession();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [emoji, setEmoji] = useState(profile?.avatar_emoji ?? '🙂');
  const [dislikes, setDislikes] = useState(profile?.dislikes ?? '');
  const [allergies, setAllergies] = useState(profile?.allergies ?? '');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: name.trim() || 'Ich',
        avatar_emoji: emoji,
        dislikes: dislikes.trim() || null,
        allergies: allergies.trim() || null,
      })
      .eq('id', profile!.id);
    setBusy(false);
    if (error) return Alert.alert('Hoppla', errorText(error));
    await refresh();
    router.back();
  }

  return (
    <Screen>
      <Input label="Name" value={name} onChangeText={setName} />
      <Muted>Avatar</Muted>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {EMOJIS.map((e) => (
          <Chip key={e} label={e} active={emoji === e} onPress={() => setEmoji(e)} />
        ))}
      </ScrollView>
      <Input
        label="Das mag ich nicht (mit Komma)"
        value={dislikes}
        onChangeText={setDislikes}
        placeholder="z. B. Pilze, Oliven, Rosenkohl"
      />
      <Input label="Allergien / Unverträglichkeiten" value={allergies} onChangeText={setAllergies} placeholder="z. B. Nüsse, Laktose" />
      <Button title="Speichern" onPress={save} loading={busy} />
    </Screen>
  );
}
