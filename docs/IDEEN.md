# Ideen aus anderen Essensplaner-Apps

Stand: 28.11.2026. Verglichen habe ich die Apps, die in aktuellen Tests am häufigsten genannt werden: Plan to Eat, Paprika, Samsung Food (früher Whisk), AnyList, Eat This Much, eMeals, Prepear, BigOven, Yummly, Ollie, Mealime (wird laut Macaron eingestellt), dazu KptnCook und Bring! aus dem deutschen Raum.

Quellen: [Fortune – Best meal planning apps](https://fortune.com/article/best-meal-planning-apps/), [Nishi V – Best Meal Planning Apps for Families 2026](https://www.nishiv.com/best-meal-planning-apps-for-families-in-2026/), [Macaron – Best Meal Planning Apps 2026](https://macaron.im/blog/best-meal-planning-apps), [Bring! Import-Entwicklerdoku](https://sites.google.com/getbring.com/bring-import-dev-guide/web-to-app-integration).

## Schon in der App (teils von dort übernommen)

| Idee | Vorbild | In der Essensplan-App |
|---|---|---|
| Rezept-Import von beliebigen Webseiten | Plan to Eat, Paprika, Samsung Food | ✅ per Link (schema.org) |
| Einkaufsliste fasst gleiche Zutaten zusammen und sortiert nach Abteilung | Paprika, AnyList, Plan to Eat | ✅ |
| Vorrat wird nicht auf die Liste gesetzt | Paprika, Plan to Eat, Prepear | ✅ „Vorrat“ im Tab Familie, frei bearbeitbar |
| Gemeinsame Liste in Echtzeit für mehrere Einkäufer | AnyList | ✅ (Supabase Realtime) |
| Abneigungen und Allergien des ganzen Haushalts | Mealime, Eat This Much, Prepear | ✅ Abneigungen = Abzug, Allergien = Ausschluss im Vorschlag |
| Einzelnes Gericht tauschen, ohne die Woche neu zu bauen | Ollie („Swap this meal“) | ✅ 🎲 je Tag |
| Rezepte aus vorhandenen Zutaten („Reste verwerten“) | BigOven, eMeals, Samsung Food | ✅ unter „Inspiration“ |
| Reste als eigene Mahlzeit einplanen | Plan to Eat, Eat This Much | ✅ Schnellwahl „Reste“, „Auswärts“, „Abendbrot“ |
| Portionen umrechnen | Paprika, Samsung Food | ✅ |
| Kochmodus, Bildschirm bleibt an | KptnCook, Paprika | ✅ |
| Schnelle Gerichte unter der Woche | eMeals (30-Minuten-Pläne), Prepear | ✅ Vorschlag bevorzugt Mo–Fr ≤ 45 Min. |
| Saisonale Ideen | KptnCook | ✅ je Monat unter „Inspiration“ |

## Eigene Ideen, die es so nirgends gibt (eingebaut)

- **Wünsche mit Abstimmung (👍)**: beliebte Wünsche landen eher im Plan und werden beim Einplanen automatisch erfüllt.
- **Wer kocht heute?** pro Tag festlegen.
- **Ausgewogenheits-Bilanz** der Woche (rotes Fleisch, Geflügel, Fisch, vegetarisch, gleiche Beilagen).
- ~~Familienbewertung statt Einzelbewertung~~: auf Jonas' Wunsch wieder entfernt. Es zählt nur der Durchschnitt; mag eine Person ein Gericht nicht, kann es trotzdem gekocht werden.

## Umgesetzt in Runde 2 (28.11.2026)

| Nr. | Idee | Wo in der App |
|---|---|---|
| 1 | Wochenvorlagen | Woche → 📋 Vorlagen: Woche speichern, Vorlage einsetzen |
| 2 | Stammartikel | Einkauf: Schnell-Buttons; bearbeiten unter Familie → Stammartikel |
| 3 | Frühstück / Mittag / Abend | Familie → Mahlzeiten im Wochenplan; Rezepte „Passt zu“; Vorschlag je Mahlzeit |
| 4 | Kinder-Abstimmung | Woche → freier Termin → „Abstimmung starten“ |
| 5 | Erinnerungen | Hinweise oben im Wochenplan, dazu Erinnerungen über das Kalender-Abo. Echte Push-Nachrichten brauchen die native App (APK) |
| 8 | Kalender-Abo | Familie → Im Kalender anzeigen |
| 9 | Nährwerte | Woche → Bilanz: ⌀ kcal und Eiweiß pro Portion, wo Rezepte Nährwerte haben |
| 10 | Bring! direkt | Familie → Bring! direkt verbinden (experimentell) |
| 11 | Offline-Einkaufsliste | Einkauf: zeigt die letzte Liste, Haken werden nachgeholt |
| 12 | Budget | Rezept: Preis pro Portion (optional), Woche zeigt geschätzte Kosten |

## Themenspeicher umgesetzt (28.11.2026, Version 1.1.0)

| Wunsch | Wo in der App |
|---|---|
| Button „Gericht anpassen“, neue Gerichte anlegen | Rezept → ✏️ Gericht anpassen; Rezepte → + Neues Gericht |
| 5-Sterne-Ranking aller Benutzer, lernend im Zufall | Sterne je Person; Vorschlag nutzt gewichteten Durchschnitt, Kategorie-Vorlieben und Übernehmen/Würfeln |
| Einstellbare Ausgewogenheit mit Vorlagen und individuell | Familie → ⚖️ Ausgewogenheit |
| Allergien wie Gluten auswählen, Gerichte nach Allergenen sortieren | Profil → Allergene; Rezepte → 🚫 Ohne …, 👪 Passt für alle, 🛡 Allergenarm |
| „Powered by Netlify“ ausblenden | Das ist die Netlify-Leiste, die nur angemeldete Team-Mitglieder sehen. Abschalten: Netlify → Projekt → Project configuration → General → Netlify toolbar (bzw. „Collaboration“) → Disable |

Bewusst weggelassen: 6 KI-Vorschläge und 7 Foto-Import („erstmal ohne KI“).

## Themenspeicher umgesetzt (29.11.2026, Version 1.2.0)

| Wunsch | Wo in der App |
|---|---|
| „Inspiration“ in „Rezeptsuche“ umbenennen | Rezepte → 💡 Rezeptsuche |
| Internationale Kochseiten in der Rezeptsuche | BBC Good Food, BBC Food, RecipeTin Eats, Marmiton, 750g, Cuisine AZ, Recetas, Cookpad, GialloZafferano zusätzlich zu Chefkoch, EatSmarter, Lecker |
| Suche nach Ländern | Rezeptsuche → 🌍 Nach Ländern (18 Küchen), Rezepte → Länder-Filter in der eigenen Sammlung |
| Rezepte anderer Webseiten, die dauerhaft mitgesucht werden | Rezeptsuche → 🔗 Eigene Webseiten; per Link importierte Seiten kommen automatisch dazu |
| Quelle am Rezept | Quelle an jedem Suchtreffer, im Rezept als eigene Zeile (öffnet das Original), beim Anlegen/Bearbeiten eintragbar |
| App in Deutsch, Englisch, Spanisch, Französisch | Familie → Sprache, auch auf der Anmeldeseite |
| Icons austauschen, klares Design in Pastell Blau-Grau, einladend für Familien | Neue Farben, Linien-Icons, Tab-Leiste und App-Symbol neu |
