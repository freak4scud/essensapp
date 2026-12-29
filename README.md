# Essensplan – gemeinsame Essensplanung für die Familie

Eine Handy-App (iPhone und Android) für die ganze Familie: Wochenplan, Rezepte mit Bewertungen von allen, Wunschliste, Einkaufsliste mit Bring!-Export, Rezept-Import von Chefkoch & Co. und ausgewogene Wochenvorschläge.

**Direkt aufs Handy:** https://freak4scud.github.io/essensapp/app/ öffnen und zum Home-Bildschirm hinzufügen (iPhone: Safari → Teilen → „Zum Home-Bildschirm“; Android: Chrome → ⋮ → „App installieren“).

Technik: **Expo / React Native** (TypeScript, Expo Router) und **Supabase** (Anmeldung, Datenbank, Echtzeit-Sync, Edge Functions).

---

## Was die App kann

| Bereich | Funktionen |
|---|---|
| **Familie** | Konto pro Person, Familie anlegen oder per 6-stelligem Code beitreten, Profil mit Avatar, Abneigungen und Allergien |
| **Mahlzeiten** | Frühstück, Mittag und Abendessen getrennt planbar. Im Tab Familie wählt ihr, welche davon im Plan erscheinen (Standard: nur Abend). Rezepte haben „Passt zu“ (z. B. Frühstück) |
| **Woche** | Wochenplan Mo–So je Mahlzeit, Erinnerungen in der App (du kochst heute, gestern bewerten, nächste Woche leer, Abstimmung offen), Wochenvorlagen speichern und einsetzen, Kalorien- und Kosten-Schnitt der Woche, Gericht aus Rezepten oder als freier Text bzw. Schnellwahl („Reste“, „Auswärts“, „Abendbrot“), festlegen wer kocht, Ausgewogenheits-Bilanz, alle Zutaten der Woche mit einem Tipp auf die Einkaufsliste |
| **Ausgewogenheit** | Familie → ⚖️ Ausgewogenheit: Vorlagen (ausgewogen nach DGE, flexitarisch, mediterran, pescetarisch, vegetarisch, vegan, Diät/kalorienarm, Low Carb, eiweißreich, glutenfrei, laktosefrei) oder ✍️ Individuell: wie oft Fleisch, rotes Fleisch, Fisch und Vegetarisches pro Woche, gleiche Beilage, Kochzeit Mo–Fr, Schwerpunkt. Dazu Allergene, die für alle ausgeschlossen werden. Gespeichert in `families.balance` |
| **Allergien** | Die 14 EU-Hauptallergene (Gluten, Milch, Ei, Nüsse, Erdnuss, Soja, Fisch, Krebstiere, Weichtiere, Sellerie, Senf, Sesam, Sulfite, Lupinen). Pro Person im Profil auswählbar (`profiles.allergens`), pro Gericht automatisch aus den Zutaten erkannt oder unter „Gericht anpassen“ festgelegt (`recipes.allergens`, `null` = automatisch). Rezepte: Filter „🚫 Ohne …“, „👪 Passt für alle“, Sortierung „🛡 Allergenarm“, Warnung im Rezept, welche Person betroffen ist. Logik in `src/lib/allergens.ts` |
| **Wochenvorschlag** | Füllt freie Tage automatisch nach der eingestellten Ausgewogenheit (Standard: höchstens 2× rotes Fleisch, mind. 1× Fisch, mind. 3× vegetarisch), nicht zweimal hintereinander das Gleiche, max. 2× Nudeln, schnelle Gerichte unter der Woche, die Durchschnittsbewertung (mag eine Person ein Gericht nicht, kann es trotzdem vorgeschlagen werden), offene Wünsche (+ Stimmen), was es zuletzt gab, Abneigungen (Abzug) und Allergien (Ausschluss). **Lernt mit:** Sterne aller Personen als gewichteter Durchschnitt, bei unbewerteten Gerichten die Lieblingskategorien der Familie, dazu was ihr übernehmt oder wegwürfelt (`recipe_feedback`). Jeder Tag einzeln neu würfelbar. |
| **Rezepte** | Import per Link (alle Seiten mit schema.org-Rezeptdaten: Chefkoch, EatSmarter, Lecker, Kitchen Stories, HelloFresh, …), „+ Neues Gericht“ und „✏️ Gericht anpassen“ (Zutaten, Schritte, Kategorie, Allergene), Suche nach Titel/Zutat/Stichwort, Filter nach Kategorie, Sortierung nach Beliebtheit/Zeit, Portionen umrechnen, Nährwerte, automatische Kategorie (Fleisch/Geflügel/Fisch/vegetarisch/vegan) |
| **Bewertungen** | Jedes Familienmitglied vergibt 1–5 Sterne plus Notiz („nächstes Mal weniger Salz“), Durchschnitt und Einzelwertungen sichtbar |
| **Kinder-Abstimmung** | Für einen freien Termin 3 Gerichte zur Wahl stellen, alle tippen auf ihr Lieblingsbild, der Gewinner wird eingeplant |
| **Kalender** | Wochenplan als Kalender-Abo (Google, Apple, Outlook) mit Erinnerung und wer kocht |
| **Kochmodus** | Zutaten abhaken, Schritt für Schritt in großer Schrift, Bildschirm bleibt an |
| **Wünsche** | Jede:r wünscht sich frei oder ein Rezept, andere stimmen mit 👍 zu, Wünsche werden beim Einplanen automatisch als erfüllt markiert |
| **Rezeptsuche** | Durchsucht deutsche und internationale Kochseiten: Chefkoch, EatSmarter, Lecker (DE), BBC Good Food, BBC Food, RecipeTin Eats (EN), Marmiton, 750g, Cuisine AZ (FR), Recetas/elperiodico, Cookpad (ES), GialloZafferano (IT). Filter „Alle Seiten / Deutschsprachig / International / Eigene Seiten“, **Suche nach 18 Länderküchen** (Italien, Frankreich, Spanien, Griechenland, Türkei, Deutschland, Österreich, Ungarn, Mexiko, USA, Indien, Thailand, China, Japan, Korea, Vietnam, Marokko, Orient; der Suchbegriff wird je Seite in deren Sprache übersetzt), Treffer nach Relevanz sortiert und über die Seiten gemischt, „Überrasch mich“, saisonale Vorschläge je Monat, „Reste verwerten“. **Eigene Webseiten:** Lieblingsblog per Adresse hinzufügen, die App prüft die Seite (eigene Suche oder Startseite) und durchsucht sie ab dann bei jeder Rezeptsuche mit (`recipe_sites`). Seiten, von denen ein Rezept per Link importiert wird, kommen automatisch dazu. Die **Quelle** steht an jedem Treffer und im Rezept (antippen öffnet das Original) |
| **Sprachen** | Deutsch, Englisch, Spanisch, Französisch. Auswahl unter Familie → Sprache oder bei der Anmeldung, gilt je Gerät (Standard: Sprache des Geräts). Der deutsche Text ist der Schlüssel, Übersetzungen in `src/i18n/{en,es,fr}.json`, Funktion `t()` in `src/lib/i18n.tsx`. Neue Texte: in `t('…')` schreiben und in den drei JSON-Dateien ergänzen, fehlt eine Übersetzung, erscheint Deutsch |
| **Design** | Ruhiges Pastell Blau-Grau (Farben in `src/components/ui.tsx`, `C`), Linien-Icons (MaterialCommunityIcons) statt Emojis in Knöpfen, Überschriften und Tab-Leiste, neues App-Symbol |
| **Einkaufsliste** | Nach Supermarkt-Abteilungen sortiert, gleiche Zutaten werden zusammengerechnet, was im **Vorrat** steht (im Tab Familie bearbeitbar) wird weggelassen, Abhaken in Echtzeit für alle, **Stammartikel** als Schnell-Buttons, funktioniert **offline** im Supermarkt (Haken werden nachgeholt), **Direkt in Bring!** (verbundenes Konto), **An Bring! senden** (Link) oder als Text teilen |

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
3. Ein paar Lieblingsrezepte per Link importieren (Tab „Rezepte“ → „+ Rezept“) oder unter „Rezeptsuche“ speichern.
4. Im Tab „Woche“ auf „✨ Woche vorschlagen“ tippen, übernehmen, dann „🛒 Einkaufen“.

### Wichtige Supabase-Einstellung (einmalig, 1 Minute)
(Erledigt am 28.11.2026.) Supabase verschickt nach der Registrierung standardmäßig eine Bestätigungs-Mail. Der kostenlose Mailversand ist auf wenige Mails pro Stunde begrenzt und der Link führt auf eine leere Seite (die Bestätigung klappt trotzdem). Für eine Familien-App ist es einfacher, die Bestätigung abzuschalten:

[Supabase-Dashboard](https://supabase.com/dashboard/project/yeaemmyhozynettiqztr/auth/providers) → Authentication → Sign In / Providers → Email → **„Confirm email“ ausschalten** → Speichern.

---

## Bring!-Anbindung: wie sie funktioniert und welche Optionen es gibt

Bring! bietet **keine offizielle Schnittstelle**, um Einträge direkt in eine Liste zu schreiben. Es gibt drei Wege:

| Weg | Wie | Vorteile | Nachteile |
|---|---|---|---|
| **1. Bring!-Rezeptimport (eingebaut)** | Die App legt einen Schnappschuss der Liste an, eine Edge Function stellt ihn als Rezeptseite (schema.org) bereit, und die App öffnet den offiziellen Import-Link von Bring! (`api.getbring.com/rest/bringrecipes/deeplink`). Bring! öffnet sich und zeigt alle Einträge zum Übernehmen. | Offiziell von Bring! für Partner dokumentiert, kein Passwort nötig, Bring! ordnet Icons/Kategorien zu | Ein Tipp in Bring! zum Bestätigen nötig, Mengen können von Bring! anders dargestellt werden, Abhaken wird nicht zurück synchronisiert |
| **2. Teilen als Text** (eingebaut) | „Teilen“ → WhatsApp, Notizen, … | Funktioniert immer | Kein automatisches Übernehmen |
| **3. Direkt verbinden** (eingebaut, experimentell) | Tab Familie → „Bring! direkt verbinden“ mit Bring!-E-Mail und Passwort, Liste wählen. Dann schreibt „Direkt in Bring!“ alle offenen Einträge in die Liste (Edge Function `bring-sync`, gleiche Schnittstelle wie die Bring!-Web-App) | Vollautomatisch, ein Tipp | Nicht offiziell, kann kaputtgehen. Das Passwort wird nicht gespeichert, nur die Sitzungs-Tokens (Tabelle `bring_accounts`, für die App nicht lesbar) |

Weg 1 bleibt immer als Rückfall verfügbar.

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
  abstimmung/[id].tsx    Kinder-Abstimmung
  entdecken.tsx          Rezeptsuche (international, Länder, eigene Webseiten)
  login.tsx, familie-einrichten.tsx, profil.tsx
src/lib/
  planner.ts             Logik für ausgewogene Wochenvorschläge
  api.ts                 Datenzugriff, Einkaufsliste, Bring!-Export
  session.tsx            Anmeldung, Familie, Mitglieder
  offline.ts             Offline-Zwischenspeicher der Einkaufsliste
  i18n.tsx               Mehrsprachigkeit (t(), Sprachwahl)
src/i18n/                Übersetzungen en/es/fr
scripts/build-web.mjs    Baut die Web-App (PWA) nach dist/
public/                  Manifest, Icons, Service Worker
supabase/
  migrations/            Datenbankschema inkl. Zugriffsregeln (RLS)
  functions/import-recipe  Rezept-Import, Rezeptsuche über alle Seiten, Prüfen eigener Webseiten (liest schema.org/Recipe)
  functions/bring-export   Liefert den Listen-Schnappschuss für Bring!
  functions/bring-sync     Bring! direkt verbinden (experimentell)
  functions/kalender       Kalender-Abo (.ics) des Wochenplans
  functions/_shared/countries.ts  Länderküchen mit Suchbegriffen je Sprache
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
npx supabase functions deploy kalender --no-verify-jwt
npx supabase functions deploy bring-sync
```

### Web-App und Webseite veröffentlichen (GitHub Pages)
Läuft automatisch: Jeder Push auf `main` baut Webseite und Web-App (`.github/workflows/pages.yml`) und veröffentlicht sie unter https://freak4scud.github.io/essensapp/ (App unter `/essensapp/app/`).
Einmalig im Repository: Settings → Pages → Source „GitHub Actions“.

Lokal bauen: `SITE_BASE=/essensapp npm run build:web` (ohne `SITE_BASE` für eine eigene Domain bzw. Netlify). Ergebnis in `site/`.

Die Android-App liegt als GitHub-Release (Datei `essensplan.apk`), die Webseite verlinkt immer auf `releases/latest/download/essensplan.apk`. Neue Version: in `app.json` `version` und `android.versionCode` erhöhen, committen, dann `git tag v1.x.0 && git push origin v1.x.0`. Der Workflow `.github/workflows/android.yml` baut die APK und legt das Release an (signiert mit `scripts/android/debug.keystore`, damit Updates über die installierte Version gehen).

**Knopf „App aktualisieren“:** Der Bau der Webseite legt `version.json` ab (Version der APK auf der Seite und Kennung der Web-App). Die App vergleicht sie beim Start und bei jeder Rückkehr mit dem eigenen Stand (`src/lib/update.ts`) und zeigt den Knopf im Tab „Woche“ nur, wenn es etwas Neueres gibt. Android lädt dann die APK, die Web-App lädt sich neu. Wichtig: `version` in `app.json` muss zum Release-Tag passen.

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

### Android-App (APK) selbst bauen
Die APK auf der Webseite (`/downloads/essensplan.apk`) wurde ohne Expo-Konto lokal gebaut:
```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease      # braucht Android-SDK (ANDROID_HOME) und JDK 17
# Ergebnis: android/app/build/outputs/apk/release/app-release.apk
```
Für Veröffentlichungen ist das nicht nötig: GitHub baut die APK beim Versions-Tag selbst (siehe oben).
Hinweis: Die APK ist mit dem Standard-Schlüssel des Expo-Templates signiert. Für einen Store-Upload braucht es einen eigenen Schlüssel (EAS Build übernimmt das).
