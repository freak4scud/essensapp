import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { Button, C, Icon, Input, Muted, Screen } from '@/components/ui';
import { errorText, supabase } from '@/lib/supabase';
import { t } from '@/lib/i18n';
import { LanguageCard } from '@/components/settings';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || password.length < 6) {
      Alert.alert(t('Fast geschafft'), t('Bitte E-Mail und ein Passwort mit mindestens 6 Zeichen eingeben.'));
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
            t('Bitte E-Mail bestätigen'),
            t('Wir haben dir eine E-Mail geschickt. Nach dem Klick auf den Link kannst du dich hier anmelden.'),
          );
          setMode('login');
        }
      }
    } catch (e) {
      Alert.alert(t('Hoppla'), errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', marginTop: 60, marginBottom: 24, gap: 8 }}>
          <View
            style={{
              width: 96,
              height: 96,
              borderRadius: 48,
              backgroundColor: C.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="pot-steam-outline" size={52} color={C.primary} />
          </View>
          <Text style={{ fontSize: 30, fontWeight: '800', color: C.text }}>{t('Essensplan')}</Text>
          <Muted>{t('Gemeinsam planen, kochen und einkaufen')}</Muted>
        </View>
        {mode === 'register' && <Input label={t('Dein Name')} value={name} onChangeText={setName} placeholder={t('z. B. Jonas')} />}
        <Input
          label={t('E-Mail')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder={t('name@beispiel.de')}
        />
        <Input label={t('Passwort')} value={password} onChangeText={setPassword} secureTextEntry placeholder={t('mindestens 6 Zeichen')} />
        <Button title={mode === 'login' ? t('Anmelden') : t('Konto erstellen')} onPress={submit} loading={busy} />
        <Button
          variant="ghost"
          title={mode === 'login' ? t('Noch kein Konto? Registrieren') : t('Schon ein Konto? Anmelden')}
          onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
        />
        <View style={{ marginTop: 24 }}>
          <LanguageCard compact />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
