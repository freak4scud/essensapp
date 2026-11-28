# Essensplan – gemeinsame Essensplanung für die Familie

Eine Handy-App (iPhone und Android) für die ganze Familie: Wochenplan, Rezepte mit Bewertungen von allen, Wunschliste, Einkaufsliste mit Bring!-Export, Rezept-Import von Chefkoch & Co. und ausgewogene Wochenvorschläge.

Technik: **Expo / React Native** (TypeScript, Expo Router) und **Supabase** (Anmeldung, Datenbank, Echtzeit-Sync, Edge Functions).

---

## Was die App kann

| Bereich | Funktionen |
|---|---|
| **Familie** | Konto pro Person, Familie anlegen oder per 6-stelligem Code beitreten, Profil mit Avatar, Abneigungen und Allergien |
| **Woche** | Wochenplan Mo–So, Gericht aus Rezepten oder als freier Text bzw. Schnellwahl („Reste“, „Auswärts“, „Abendbrot“), festlegen wer kocht, Ausgewogenheits-Bilanz, alle Zutaten der Woche mit einem Tipp auf die Einkaufsliste |
| **Wochenvorschlag** | Füllt freie Tage automatisch. Beachtet: höchstens 2× rotes Fleisch, mind. 1× Fisch, mind. 3× vegetarisch, nicht zweimal hintereinander das Gleiche, max. 2× Nudeln, schnelle Gerichte unter der Woche, Familienbewertungen, offene Wünsche (+ Stimmen), was es zuletzt gab, Abneigungen (Abzug) und Allergien (Ausschluss). Jeder Tag einzeln neu würfelbar. |
| **Rezepte** | Import per Link (alle Seiten mit schema.org-Rezeptdaten: Chefkoch, EatSmarter, Lecker, Kitchen Stories, HelloFresh, …), manuell anlegen/bearbeiten, Suche nach Titel/Zutat/Stichwort, Filter nach Kategorie, Sortierung nach Beliebtheit/Zeit, Portionen umrechnen, Nährwerte, automatische Kategorie (Fleisch/Geflügel/Fisch/vegetarisch/vegan) |
| **Bewertungen** | Jedes Familienmitglied vergibt 1–5 Sterne plus Notiz („nächstes Mal weniger Salz“), Durchschnitt und Einzelwertungen sichtbar |
| **Kochmodus** | Zutaten abhaken, Schritt für Schritt in großer Schrift, Bildschirm bleibt an |
| **Wünsche** | Jede:r wünscht sich frei oder ein Rezept, andere stimmen mit 👍 zu, Wünsche werden beim Einplanen automatisch als erfüllt markiert |
| **Inspiration** | Durchsucht Chefkoch und EatSmarter (Lecker und Kitchen Stories sind vorbereitet, liefern aber derzeit keine Treffer), „Überrasch mich“, saisonale Vorschläge je Monat, „Reste verwerten“ (Rezepte zu vorhandenen Zutaten), direkt speichern oder wünschen |
| **Einkaufsliste** | Nach Supermarkt-Abteilungen sortiert, gleiche Zutaten werden zusammengerechnet, was im **Vorrat** steht (im Tab Familie bearbeitbar) wird weggelassen, Abhaken in Echtzeit für alle, **An Bring! senden** oder als Text teilen |

---

## Loslegen (auf deinem Computer)

Voraussetzung: [Node.js](https://nodejs.org) 20 oder neuer, auf dem Handy die App **Expo Go** (App Store / Play Store).

```bash
cd ~/Projekte/essensapp
npm install
npx expo start
```

Dann den QR-Code mit der Handy-Kamera (iPhone) bzw. mit Expo Go (Android) scannen. Handy und Computer müssen im selben WLAN sein. Klappt das nicht: `npx expo start --tunnel`.

Im Browser testen: `npx expo start --web`.

### Erste Schritte in der App
1. Registrieren (Name, E-Mail, Passwort).
2. Familie anlegen und den Einladungscode an die Familie schicken (Tab „Familie“ → „Familienmitglied einladen“).
3. Ein paar Lieblingsrezepte per Link importieren (Tab „Rezepte“ → „+ Rezept“) oder unter „Inspiration“ speichern.
4. Im Tab „Woche“ auf „✨ Woche vorschlagen“ tippen, übernehmen, dann „🛒 Einkaufen“.

### Wichtige Supabase-Einstellung (einmalig, 1 Minute)
Supabase verschickt nach der Registrierung standardmäßig eine Bestätigungs-Mail. Der kostenlose Mailversand ist auf wenige Mails pro Stunde begrenzt und der Link führt auf eine leere Seite (die Bestätigung klappt trotzdem). Für eine Familien-App ist es einfacher, die Bestätigung abzuschalten:

[Supabase-Dashboard](https://supabase.com/dashboard/project/yeaemmyhozynettiqztr/auth/providers) → Authentication → Sign In / Providers → Email → **„Confirm email“ ausschalten** → Speichern.

---

## Bring!-Anbindung: wie sie funktioniert und welche Optionen es gibt

Bring! bietet **keine offizielle Schnittstelle**, um Einträge direkt in eine Liste zu schreiben. Es gibt drei Wege:

| Weg | Wie | Vorteile | Nachteile |
|---|---|---|---|
| **1. Bring!-Rezeptimport (eingebaut)** | Die App legt einen Schnappschuss der Liste an, eine Edge Function stellt ihn als Rezeptseite (schema.org) bereit, und die App öffnet den offiziellen Import-Link von Bring! (`api.getbring.com/rest/bringrecipes/deeplink`). Bring! öffnet sich und zeigt alle Einträge zum Übernehmen. | Offiziell von Bring! für Partner dokumentiert, kein Passwort nötig, Bring! ordnet Icons/Kategorien zu | Ein Tipp in Bring! zum Bestätigen nötig, Mengen können von Bring! anders dargestellt werden, Abhaken wird nicht zurück synchronisiert |
| **2. Teilen als Text** (eingebaut) | „Teilen“ → WhatsApp, Notizen, … | Funktioniert immer | Kein automatisches Übernehmen |
| **3. Inoffizielle Bring!-API** (nicht eingebaut) | Mit Bring!-E-Mail und Passwort direkt in eine Liste schreiben (so machen es z. B. Home Assistant oder `bring-shopping` auf npm) | Vollautomatisch, auch Abhaken in beide Richtungen möglich | Passwort müsste gespeichert werden, nicht offiziell erlaubt, kann jederzeit kaputtgehen |

Empfehlung: Weg 1 nutzen. Weg 3 kann ich nachrüsten, wenn du das Risiko in Kauf nehmen willst.

Datenschutz-Hinweis zu Weg 1: Die exportierte Liste ist über einen zufälligen, nicht erratbaren Link (128 Bit) öffentlich abrufbar, damit der Bring!-Server sie lesen kann. Sie enthält nur die Einkaufseinträge, keine Namen.

---

## Aufbau des Projekts

```
src/app/                 Bildschirme (Expo Router, jede Datei = ein Screen)
  (tabs)/index.tsx       Wochenplan
  (tabs)/rezepte.tsx     Rezeptliste
  (tabs)/wuensche.tsx    Wunschliste
  (tabs)/einkauf.tsx     Einkaufsliste
  (tabs)/familie.tsx     Familie & Einladung
  rezept/[id].tsx        Rezeptdetails, Bewertung, Portionen
  rezept/neu.tsx         Import per Link / Rezept anlegen & bearbeiten
  kochmodus/[id].tsx     Schritt-für-Schritt-Kochen
  vorschlag.tsx          Wochenvorschlag
  entdecken.tsx          Inspiration von Kochseiten
  login.tsx, familie-einrichten.tsx, profil.tsx
src/lib/
  planner.ts             Logik für ausgewogene Wochenvorschläge
  api.ts                 Datenzugriff, Einkaufsliste, Bring!-Export
  session.tsx            Anmeldung, Familie, Mitglieder
supabase/
  migrations/            Datenbankschema inkl. Zugriffsregeln (RLS)
  functions/import-recipe  Rezept-Import und Inspiration (liest schema.org/Recipe)
  functions/bring-export   Liefert den Listen-Schnappschuss für Bring!
  functions/_shared/food.ts  Zutaten-Parser, Kategorien, Supermarkt-Abteilungen (von App und Server genutzt)
docs/IDEEN.md            Vergleich mit anderen Apps und nächste Ideen
```

### Backend
- Supabase-Projekt **Essensapp** (Region Frankfurt, Free-Plan, 0 €).
- Jede Familie sieht nur ihre eigenen Daten (Row Level Security). Bewertungen und Wünsche kann nur die Person ändern, die sie angelegt hat.
- Änderungen erscheinen bei allen sofort (Supabase Realtime): Einkaufsliste, Wochenplan, Wünsche, Bewertungen.
- Hinweis zum Free-Plan: Projekte werden nach 7 Tagen ohne Nutzung pausiert und lassen sich im Dashboard mit einem Klick wieder starten.

### Edge Functions neu deployen (nur bei Änderungen)
```bash
npx supabase login
npx supabase link --project-ref yeaemmyhozynettiqztr
npx supabase functions deploy import-recipe
npx supabase functions deploy bring-export --no-verify-jwt
```

### Als echte App installieren (ohne Expo Go)
Mit EAS Build (kostenloses Expo-Konto):
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview   # APK zum direkten Installieren
npx eas-cli@latest build --platform ios                          # braucht Apple-Developer-Konto (99 €/Jahr)
```

### Prüfen
```bash
npx tsc --noEmit     # Typprüfung
```
