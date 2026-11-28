import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, C, Input, Muted, Screen } from '@/components/ui';
import { errorText, supabase } from '@/lib/supabase';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Fast geschafft', 'Bitte E-Mail und ein Passwort mit mindestens 6 Zeichen eingeben.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() || undefined } },
        });
        if (error) throw error;
        if (!data.session) {
          Alert.alert(
            'Bitte E-Mail bestätigen',
            'Wir haben dir eine E-Mail geschickt. Nach dem Klick auf den Link kannst du dich hier anmelden.',
          );
          setMode('login');
        }
      }
    } catch (e) {
      Alert.alert('Hoppla', errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', marginTop: 60, marginBottom: 24, gap: 8 }}>
          <Text style={{ fontSize: 64 }}>🍲</Text>
          <Text style={{ fontSize: 30, fontWeight: '800', color: C.text }}>Essensplan</Text>
          <Muted>Gemeinsam planen, kochen und einkaufen</Muted>
        </View>
        {mode === 'register' && <Input label="Dein Name" value={name} onChangeText={setName} placeholder="z. B. Jonas" />}
        <Input
          label="E-Mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="name@beispiel.de"
        />
        <Input label="Passwort" value={password} onChangeText={setPassword} secureTextEntry placeholder="mindestens 6 Zeichen" />
        <Button title={mode === 'login' ? 'Anmelden' : 'Konto erstellen'} onPress={submit} loading={busy} />
        <Button
          variant="ghost"
          title={mode === 'login' ? 'Noch kein Konto? Registrieren' : 'Schon ein Konto? Anmelden'}
          onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
