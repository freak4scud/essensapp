// Rezeptseiten, die Abrufe vom Server sperren (403), im Browser oder Handy aber normal erreichbar sind.
// Die Android-App ruft sie bei der Rezeptsuche direkt vom Gerät ab (keine Abhängigkeiten, nur Daten).
export type DeviceSource = {
  name: string;
  lang: 'de' | 'en' | 'fr' | 'es' | 'it';
  /** Länder (Schlüssel aus countries.ts): Seite nur bei der Suche nach diesen Länderküchen nutzen */
  countries?: string[];
  /** Suchadresse, {q} wird durch den Suchbegriff ersetzt */
  search: string;
  /** Regulärer Ausdruck für Rezept-Links (Gruppe 1). Ohne: allgemeine Link-Erkennung. */
  link?: string;
  base?: string;
};

const wp = (host: string, countries: string[]): DeviceSource => ({
  name: host.replace(/^www\./, ''),
  lang: 'en',
  countries,
  search: `https://${host}/?s={q}`,
});

export const DEVICE_SOURCES: DeviceSource[] = [
  {
    name: 'allrecipes.com',
    lang: 'en',
    search: 'https://www.allrecipes.com/search?q={q}',
    link: 'href="(?:https://www\\.allrecipes\\.com)?(/recipe/\\d+/[a-z0-9-]+/)"',
    base: 'https://www.allrecipes.com',
  },
  {
    name: 'simplyrecipes.com',
    lang: 'en',
    countries: ['us'],
    search: 'https://www.simplyrecipes.com/search?q={q}',
    link: 'href="(https://www\\.simplyrecipes\\.com/[a-z0-9-]+-recipe-\\d{6,})"',
  },
  {
    name: 'kiwilimon.com',
    lang: 'es',
    countries: ['mx'],
    search: 'https://www.kiwilimon.com/buscar/{q}',
    link: '(/receta/[a-z0-9-]+(?:/[a-z0-9-]+)*)',
    // Die AMP-Fassung enthält die Rezeptdaten direkt im HTML
    base: 'https://www.kiwilimon.com/amp',
  },
  wp('www.isabeleats.com', ['mx']),
  wp('www.themediterraneandish.com', ['gr', 'lb']),
  wp('www.giverecipe.com', ['tr']),
  wp('www.vegrecipesofindia.com', ['in']),
  wp('hot-thai-kitchen.com', ['th']),
  wp('redhousespice.com', ['cn']),
  wp('www.maangchi.com', ['kr']),
  wp('mykoreankitchen.com', ['kr']),
  wp('feelgoodfoodie.net', ['lb']),
  wp('www.unicornsinthekitchen.com', ['lb']),
];

/** Suchbegriffe, wenn nichts eingegeben wurde */
export const DEVICE_WORDS: Record<string, string[]> = {
  de: ['nudeln', 'hähnchen', 'suppe', 'auflauf', 'curry'],
  en: ['chicken', 'soup', 'beef', 'pasta', 'rice', 'curry', 'salad', 'one pot'],
  fr: ['poulet', 'soupe', 'gratin', 'quiche'],
  es: ['pollo', 'sopa', 'tacos', 'arroz', 'enchiladas', 'frijoles'],
  it: ['pasta', 'pollo', 'risotto', 'zuppa'],
};
