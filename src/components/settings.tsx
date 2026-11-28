import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Linking, Platform, Share, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { bringSync, calendarUrl } from '@/lib/api';
import { MEAL_LABELS, MEAL_ORDER, type Meal } from '@/lib/planner';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import { Button, C, Card, Chip, H2, Input, Muted, Row } from './ui';

/** Welche Mahlzeiten plant die Familie? */
export function MealsCard() {
  const { family, refresh } = useSession();
  const enabled = (family!.meals_enabled ?? ['abend']) as Meal[];

  async function toggle(m: Meal) {
    const next = enabled.includes(m) ? enabled.filter((x) => x !== m) : MEAL_ORDER.filter((x) => x === m || enabled.includes(x));
    if (!next.length) return;
    const { error } = await supabase.from('families').update({ meals_enabled: next }).eq('id', family!.id);
    if (error) return Alert.alert('Hoppla', errorText(error));
    await refresh();
  }

  return (
    <Card>
      <H2>Mahlzeiten im Wochenplan</H2>
      <Muted>Was wollt ihr planen? Der Wochenplan und der Vorschlag zeigen nur diese Mahlzeiten.</Muted>
      <Row style={{ flexWrap: 'wrap' }}>
        {MEAL_ORDER.map((m) => (
          <Chip key={m} label={MEAL_LABELS[m]} active={enabled.includes(m)} onPress={() => toggle(m)} />
        ))}
      </Row>
    </Card>
  );
}

/** Stammartikel: Schnell-Buttons auf der Einkaufsliste. */
export function StaplesCard() {
  const { family, refresh } = useSession();
  const [text, setText] = useState('');
  const staples = family!.staples ?? [];

  async function save(next: string[]) {
    await supabase.from('families').update({ staples: next }).eq('id', family!.id);
    await refresh();
  }

  return (
    <Card>
      <H2>Stammartikel</H2>
      <Muted>Kauft ihr immer wieder. Erscheinen als Schnell-Buttons auf der Einkaufsliste. Tippen zum Entfernen.</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {staples.map((p) => (
          <Chip key={p} label={`${p} ✕`} onPress={() => save(staples.filter((x) => x !== p))} />
        ))}
      </View>
      <Row>
        <View style={{ flex: 1 }}>
          <Input value={text} onChangeText={setText} placeholder="z. B. Kaffee, Toast" />
        </View>
        <Button
          small
          title="+"
          onPress={() => {
            const add = text
              .split(',')
              .map((t) => t.trim())
              .filter((t) => t && !staples.includes(t));
            if (add.length) save([...staples, ...add]);
            setText('');
          }}
        />
      </Row>
    </Card>
  );
}

/** Kalender-Abo-Link für Google/Apple-Kalender. */
export function CalendarCard() {
  const { family } = useSession();
  if (!family!.calendar_token) return null;
  const url = calendarUrl(family!.calendar_token);
  const webcal = url.replace(/^https:/, 'webcal:');

  return (
    <Card>
      <H2>📅 Im Kalender anzeigen</H2>
      <Muted>
        Abonniert den Wochenplan in eurem Handy-Kalender. Jede Mahlzeit erscheint als Termin mit Erinnerung, wer kocht steht dabei.
        Änderungen kommen automatisch (je nach Kalender nach 15 Minuten bis einigen Stunden).
      </Muted>
      <Text selectable style={{ color: C.muted, fontSize: 12 }}>
        {url}
      </Text>
      <Row style={{ flexWrap: 'wrap' }}>
        <Button small title="Abonnieren (iPhone/Mac)" onPress={() => Linking.openURL(webcal)} />
        <Button
          small
          variant="secondary"
          title="Link kopieren"
          onPress={async () => {
            await Clipboard.setStringAsync(url);
            if (Platform.OS !== 'web') Alert.alert('Kopiert', 'Link ist in der Zwischenablage.');
          }}
        />
        <Button small variant="secondary" title="Teilen" onPress={() => Share.share({ message: url })} />
      </Row>
      <Muted style={{ fontSize: 13 }}>
        Google Kalender: am Computer calendar.google.com öffnen, links bei „Weitere Kalender“ auf + und „Per URL“ tippen, Link einfügen.
      </Muted>
    </Card>
  );
}

type Status = { linked: boolean; email: string | null; listName: string | null; hasList: boolean };
type BList = { uuid: string; name: string };

/** Bring! direkt verbinden (inoffizielle Schnittstelle, experimentell). */
export function BringCard() {
  const { family } = useSession();
  const familyId = family!.id;
  const [status, setStatus] = useState<Status | null>(null);
  const [lists, setLists] = useState<BList[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    bringSync<Status>(familyId, 'status')
      .then(setStatus)
      .catch(() => setStatus({ linked: false, email: null, listName: null, hasList: false }));
  }, [familyId]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Bring!', errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const login = () =>
    run(async () => {
      const r = await bringSync<{ lists: BList[]; listName: string | null }>(familyId, 'login', { email: email.trim(), password });
      setPassword('');
      setLists(r.lists);
      setStatus({ linked: true, email: email.trim(), listName: r.listName, hasList: !!r.listName });
    });

  const loadLists = () =>
    run(async () => {
      const r = await bringSync<{ lists: BList[] }>(familyId, 'lists');
      setLists(r.lists);
    });

  const choose = (l: BList) =>
    run(async () => {
      await bringSync(familyId, 'setList', { listUuid: l.uuid, listName: l.name });
      setStatus((s) => (s ? { ...s, listName: l.name, hasList: true } : s));
      setLists([]);
    });

  const unlink = () =>
    run(async () => {
      await bringSync(familyId, 'unlink');
      setStatus({ linked: false, email: null, listName: null, hasList: false });
    });

  return (
    <Card>
      <H2>🛒 Bring! direkt verbinden</H2>
      <Muted style={{ fontSize: 13 }}>
        Experimentell: nutzt die gleiche Schnittstelle wie die Bring!-Web-App, aber keine offizielle. Dein Passwort wird nicht gespeichert,
        nur die Anmeldung von Bring!. Falls Bring! etwas ändert, geht der normale „An Bring! senden“-Knopf weiterhin.
      </Muted>
      {!status ? (
        <Muted>Lade…</Muted>
      ) : status.linked ? (
        <>
          <Text style={{ color: C.text }}>
            Verbunden mit {status.email}
            {status.listName ? ` · Liste „${status.listName}“` : ' · noch keine Liste gewählt'}
          </Text>
          {lists.length > 0 ? (
            <Row style={{ flexWrap: 'wrap' }}>
              {lists.map((l) => (
                <Chip key={l.uuid} label={l.name} active={l.name === status.listName} onPress={() => choose(l)} />
              ))}
            </Row>
          ) : (
            <Button small variant="secondary" title="Liste wählen" onPress={loadLists} loading={busy} />
          )}
          <Button small variant="ghost" title="Verbindung trennen" onPress={unlink} />
        </>
      ) : (
        <>
          <Input value={email} onChangeText={setEmail} placeholder="Bring!-E-Mail" autoCapitalize="none" keyboardType="email-address" />
          <Input value={password} onChangeText={setPassword} placeholder="Bring!-Passwort" secureTextEntry />
          <Button title="Verbinden" onPress={login} loading={busy} disabled={!email || !password} />
        </>
      )}
    </Card>
  );
}
