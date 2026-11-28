import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, Card, H2, Input, Muted, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';

export default function FamilieEinrichten() {
  const { refresh, profile } = useSession();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);

  async function create() {
    setBusy('create');
    const { error } = await supabase.rpc('create_family', { family_name: name.trim() || 'Unsere Familie' });
    setBusy(null);
    if (error) return Alert.alert('Hoppla', errorText(error));
    await refresh();
  }

  async function join() {
    if (!code.trim()) return;
    setBusy('join');
    const { error } = await supabase.rpc('join_family', { code: code.trim() });
    setBusy(null);
    if (error) return Alert.alert('Hoppla', errorText(error));
    await refresh();
  }

  return (
    <Screen>
      <Muted>
        Hallo {profile?.display_name ?? ''}! Plant ihr zusammen? Dann legt eine Person die Familie an und teilt den Einladungscode.
      </Muted>
      <Card>
        <H2>Neue Familie anlegen</H2>
        <Input value={name} onChangeText={setName} placeholder="z. B. Familie Müller" />
        <Button title="Familie anlegen" onPress={create} loading={busy === 'create'} />
      </Card>
      <Card>
        <H2>Einer Familie beitreten</H2>
        <Input value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="Einladungscode, z. B. 4F7A2C" />
        <Button title="Beitreten" variant="secondary" onPress={join} loading={busy === 'join'} />
      </Card>
      <Button variant="ghost" title="Abmelden" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
