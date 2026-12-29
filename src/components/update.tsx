import { Platform, Text } from 'react-native';

import { Alert } from '@/lib/alert';
import { t } from '@/lib/i18n';
import { errorText } from '@/lib/supabase';
import { startUpdate, useUpdateAvailable } from '@/lib/update';
import { Button, C, Card, Muted } from './ui';

/** Hinweis mit Knopf „App aktualisieren“. Nur sichtbar, wenn es eine neue Version gibt. */
export function UpdateCard() {
  if (!useUpdateAvailable()) return null;
  return (
    <Card style={{ backgroundColor: C.primarySoft, borderColor: C.primarySoft }}>
      <Text style={{ color: C.text, fontWeight: '700' }}>{t('Eine neue Version ist da.')}</Text>
      {Platform.OS === 'android' ? (
        <Muted>{t('Die neue Version wird heruntergeladen. Öffne danach die Datei und tippe auf „Aktualisieren“. Deine Daten bleiben erhalten.')}</Muted>
      ) : null}
      <Button title={t('App aktualisieren')} onPress={() => startUpdate().catch((e) => Alert.alert(t('Hoppla'), errorText(e)))} />
    </Card>
  );
}
