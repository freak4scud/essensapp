import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Linking, Platform, Share, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';

import { bringSync, calendarUrl } from '@/lib/api';
import { ALLERGENS, type AllergenKey } from '@/lib/allergens';
import { BALANCE_PRESETS, balanceOf, FOCUS_LABELS, MEAL_LABELS, MEAL_ORDER, type Meal } from '@/lib/planner';
import type { BalanceRules, BalanceSetting } from '@/lib/types';
import { useSession } from '@/lib/session';
import { errorText, supabase } from '@/lib/supabase';
import { Button, C, Card, Chip, H2, Input, Muted, Row } from './ui';

const STEPPERS: { key: keyof BalanceRules; label: string; max: number; step?: number; unit?: string }[] = [
  { key: 'maxMeatTotal', label: 'Fleisch höchstens', max: 7 },
  { key: 'maxRedMeat', label: 'davon rotes Fleisch höchstens', max: 7 },
  { key: 'minFish', label: 'Fisch mindestens', max: 7 },
  { key: 'maxFish', label: 'Fisch höchstens', max: 7 },
  { key: 'minVeggie', label: 'Vegetarisch/vegan mindestens', max: 7 },
  { key: 'maxSameCarb', label: 'Gleiche Beilage höchstens', max: 7 },
  { key: 'maxWeekdayMinutes', label: 'Kochzeit Mo–Fr höchstens', max: 180, step: 15, unit: ' Min.' },
];

/** Was heißt „ausgewogen“ für diese Familie? Vorlagen oder individuell. */
export function BalanceCard() {
  const { family, refresh } = useSession();
  const current = balanceOf(family!.balance);
  const [custom, setCustom] = useState(current.profile === 'individuell');

  async function save(next: BalanceSetting) {
    const { error } = await supabase.from('families').update({ balance: next }).eq('id', family!.id);
    if (error) return Alert.alert('Hoppla', errorText(error));
    await refresh();
  }

  const preset = BALANCE_PRESETS.find((p) => p.id === current.profile);
  const setRule = (key: keyof BalanceRules, value: unknown) =>
    save({ ...current, profile: 'individuell', rules: { ...current.rules, [key]: value } });
  const toggleAllergen = (k: AllergenKey) =>
    save({
      ...current,
      excludeAllergens: current.excludeAllergens.includes(k)
        ? current.excludeAllergens.filter((x) => x !== k)
        : [...current.excludeAllergens, k],
    });

  return (
    <Card>
      <H2>⚖️ Ausgewogenheit</H2>
      <Muted>Wie oft Fleisch, Fisch und Vegetarisches pro Woche? Der Zufallsvorschlag hält sich daran (Werte für 7 Abende).</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {BALANCE_PRESETS.map((p) => (
          <Chip
            key={p.id}
            label={`${p.emoji} ${p.label}`}
            active={!custom && current.profile === p.id}
            onPress={() => {
              setCustom(false);
              save({ profile: p.id, rules: p.rules, excludeAllergens: p.excludeAllergens ?? [] });
            }}
          />
        ))}
        <Chip label="✍️ Individuell" active={custom || current.profile === 'individuell'} onPress={() => setCustom(!custom)} />
      </View>
      {preset && !custom ? <Muted style={{ fontSize: 13 }}>{preset.text}</Muted> : null}

      {custom || current.profile === 'individuell' ? (
        <View style={{ gap: 6 }}>
          {current.profile !== 'individuell' && (
            <Muted style={{ fontSize: 13 }}>Startet mit den Werten von „{preset?.label}“. Jede Änderung speichert sofort.</Muted>
          )}
          {STEPPERS.map((st) => {
            const v = current.rules[st.key] as number;
            const step = st.step ?? 1;
            return (
              <Row key={st.key} style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: C.text, flex: 1 }}>{st.label}</Text>
                <Button small variant="secondary" title="–" onPress={() => setRule(st.key, Math.max(0, v - step))} />
                <Text style={{ color: C.text, fontWeight: '700', minWidth: 64, textAlign: 'center' }}>
                  {v}
                  {st.unit ?? '×'}
                </Text>
                <Button small variant="secondary" title="+" onPress={() => setRule(st.key, Math.min(st.max, v + step))} />
              </Row>
            );
          })}
          <Muted>Schwerpunkt</Muted>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(Object.keys(FOCUS_LABELS) as BalanceRules['focus'][]).map((f) => (
              <Chip key={f} label={FOCUS_LABELS[f]} active={current.rules.focus === f} onPress={() => setRule('focus', f)} />
            ))}
          </View>
          <Row style={{ flexWrap: 'wrap' }}>
            <Chip
              label="Nur vegetarisch/vegan"
              active={!!current.rules.onlyCategories?.length}
              onPress={() => setRule('onlyCategories', current.rules.onlyCategories?.length ? undefined : ['vegetarisch', 'vegan'])}
            />
          </Row>
        </View>
      ) : null}

      <Muted>Für alle ausschließen (Allergien der Familie)</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {ALLERGENS.map((a) => (
          <Chip
            key={a.key}
            label={`${a.emoji} ${a.short}`}
            active={current.excludeAllergens.includes(a.key)}
            onPress={() => toggleAllergen(a.key)}
          />
        ))}
      </View>
      <Muted style={{ fontSize: 13 }}>
        Allergien einzelner Personen trägt jede/r im eigenen Profil ein. Auch die werden immer ausgeschlossen.
      </Muted>
    </Card>
  );
}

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
