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

- **Familienbewertung statt Einzelbewertung**: Der Vorschlag meidet Gerichte, die *ein* Mitglied schlecht findet, auch wenn der Schnitt gut ist.
- **Wünsche mit Abstimmung (👍)**: beliebte Wünsche landen eher im Plan und werden beim Einplanen automatisch erfüllt.
- **Wer kocht heute?** pro Tag festlegen.
- **Ausgewogenheits-Bilanz** der Woche (rotes Fleisch, Geflügel, Fisch, vegetarisch, gleiche Beilagen).

## Vorschläge für die nächsten Schritte

Nach Nutzen für eine Familie sortiert. Sag mir einfach, welche ich bauen soll.

1. **Lieblingswoche wiederholen / Vorlagen**: eine gute Woche speichern und später mit einem Tipp wieder einplanen (Paprika, Plan to Eat, eMeals).
2. **Stammartikel auf der Einkaufsliste**: Milch, Brot, Eier usw. mit einem Tipp hinzufügen, ohne Rezept (AnyList „recurring items“).
3. **Frühstück/Mittag zusätzlich planen**: Die Datenbank kann es schon („mittag“), es fehlt nur die Anzeige. Sinnvoll z. B. für Wochenenden oder Brotdosen.
4. **Kinder-Modus**: Kinder wählen per Bilder-Abstimmung zwischen 3 Vorschlägen für einen Tag.
5. **Erinnerungen per Push**: „Heute kochst du: Linsen-Curry“ am Nachmittag, „Bitte bewerte das Essen von gestern“ am nächsten Tag, Sonntag „Plan für nächste Woche fehlt noch“.
6. **KI-Vorschläge** (Samsung Food, Ollie): Ein Sprachmodell (z. B. Claude) erfindet neue Gerichte passend zu euren Bewertungen, dem Vorrat und der Saison, oder liest ein Foto vom Kühlschrank. Kostet einen API-Schlüssel (ein paar Cent pro Vorschlag).
7. **Foto-Import**: Rezept aus Kochbuch oder Screenshot abfotografieren (Samsung Food). Braucht ebenfalls KI.
8. **Kalender-Export**: Wochenplan als Kalender-Abo (iCal) für Google- oder Apple-Kalender.
9. **Nährwert-Ziele**: Kalorien und Eiweiß pro Woche anzeigen, wo Rezepte Nährwerte haben (Eat This Much). Die Daten werden schon importiert.
10. **Direkt-Sync mit Bring!** über die inoffizielle Schnittstelle (siehe README): vollautomatisch, aber mit Bring!-Passwort und ohne Garantie.
11. **Offline-Modus** für die Einkaufsliste im Supermarkt mit schlechtem Empfang (Paprika).
12. **Budget**: grobe Kosten pro Woche schätzen (eMeals, Eat This Much). Ohne verlässliche deutsche Preis-Schnittstelle eher ungenau.
