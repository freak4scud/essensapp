// Länderküchen für die Rezeptsuche. Suchbegriff je Sprache der Kochseite.
export type SiteLang = 'de' | 'en' | 'fr' | 'es' | 'it';

export type Country = { key: string; flag: string; label: string; tag: string; terms: Record<SiteLang, string>; extra?: string[] };

export const COUNTRIES: Country[] = [
  {
    key: 'it',
    flag: '🇮🇹',
    label: 'Italien',
    tag: 'italienisch',
    terms: { de: 'italienisch', en: 'italian', fr: 'italienne', es: 'italiana', it: 'tradizionale' },
  },
  {
    key: 'fr',
    flag: '🇫🇷',
    label: 'Frankreich',
    tag: 'französisch',
    terms: { de: 'französisch', en: 'french', fr: 'traditionnelle', es: 'francesa', it: 'francese' },
  },
  {
    key: 'es',
    flag: '🇪🇸',
    label: 'Spanien',
    tag: 'spanisch',
    terms: { de: 'spanisch', en: 'spanish', fr: 'espagnole', es: 'tradicional', it: 'spagnola' },
  },
  {
    key: 'gr',
    flag: '🇬🇷',
    label: 'Griechenland',
    tag: 'griechisch',
    terms: { de: 'griechisch', en: 'greek', fr: 'grecque', es: 'griega', it: 'greca' },
    extra: ['gyros', 'moussaka', 'tzatziki', 'souvlaki', 'feta'],
  },
  {
    key: 'tr',
    flag: '🇹🇷',
    label: 'Türkei',
    tag: 'türkisch',
    terms: { de: 'türkisch', en: 'turkish', fr: 'turque', es: 'turca', it: 'turca' },
    extra: ['börek', 'köfte', 'lahmacun', 'pide'],
  },
  {
    key: 'de',
    flag: '🇩🇪',
    label: 'Deutschland',
    tag: 'deutsch',
    terms: { de: 'hausmannskost', en: 'german', fr: 'allemande', es: 'alemana', it: 'tedesca' },
    extra: ['schnitzel', 'spätzle', 'rouladen', 'knödel'],
  },
  {
    key: 'at',
    flag: '🇦🇹',
    label: 'Österreich',
    tag: 'österreichisch',
    terms: { de: 'österreichisch', en: 'austrian', fr: 'autrichienne', es: 'austriaca', it: 'austriaca' },
    extra: ['kaiserschmarrn', 'tafelspitz', 'gulasch'],
  },
  {
    key: 'hu',
    flag: '🇭🇺',
    label: 'Ungarn',
    tag: 'ungarisch',
    terms: { de: 'ungarisch', en: 'hungarian', fr: 'hongroise', es: 'húngara', it: 'ungherese' },
    extra: ['gulasch', 'paprikasch', 'lángos'],
  },
  {
    key: 'mx',
    flag: '🇲🇽',
    label: 'Mexiko',
    tag: 'mexikanisch',
    terms: { de: 'mexikanisch', en: 'mexican', fr: 'mexicaine', es: 'mexicana', it: 'messicana' },
    extra: ['tacos', 'burrito', 'enchilada', 'quesadilla', 'chili con carne'],
  },
  {
    key: 'us',
    flag: '🇺🇸',
    label: 'USA',
    tag: 'amerikanisch',
    terms: { de: 'amerikanisch', en: 'american', fr: 'américaine', es: 'americana', it: 'americana' },
    extra: ['burger', 'pulled pork', 'mac and cheese', 'pancakes'],
  },
  {
    key: 'in',
    flag: '🇮🇳',
    label: 'Indien',
    tag: 'indisch',
    terms: { de: 'indisch', en: 'indian', fr: 'indienne', es: 'india', it: 'indiana' },
    extra: ['dal ', 'tikka', 'masala', 'naan', 'biryani'],
  },
  {
    key: 'th',
    flag: '🇹🇭',
    label: 'Thailand',
    tag: 'thailändisch',
    terms: { de: 'thailändisch', en: 'thai', fr: 'thaï', es: 'tailandesa', it: 'thailandese' },
    extra: ['pad thai', 'thai curry', 'tom kha'],
  },
  {
    key: 'cn',
    flag: '🇨🇳',
    label: 'China',
    tag: 'chinesisch',
    terms: { de: 'chinesisch', en: 'chinese', fr: 'chinoise', es: 'china', it: 'cinese' },
    extra: ['wok', 'chop suey', 'dumplings'],
  },
  {
    key: 'jp',
    flag: '🇯🇵',
    label: 'Japan',
    tag: 'japanisch',
    terms: { de: 'japanisch', en: 'japanese', fr: 'japonaise', es: 'japonesa', it: 'giapponese' },
    extra: ['sushi', 'ramen', 'teriyaki', 'udon'],
  },
  {
    key: 'kr',
    flag: '🇰🇷',
    label: 'Korea',
    tag: 'koreanisch',
    terms: { de: 'koreanisch', en: 'korean', fr: 'coréenne', es: 'coreana', it: 'coreana' },
    extra: ['bibimbap', 'kimchi', 'bulgogi'],
  },
  {
    key: 'vn',
    flag: '🇻🇳',
    label: 'Vietnam',
    tag: 'vietnamesisch',
    terms: { de: 'vietnamesisch', en: 'vietnamese', fr: 'vietnamienne', es: 'vietnamita', it: 'vietnamita' },
    extra: ['pho', 'banh mi', 'sommerrollen'],
  },
  {
    key: 'ma',
    flag: '🇲🇦',
    label: 'Marokko',
    tag: 'marokkanisch',
    terms: { de: 'marokkanisch', en: 'moroccan', fr: 'marocaine', es: 'marroquí', it: 'marocchina' },
    extra: ['tajine', 'couscous'],
  },
  {
    key: 'lb',
    flag: '🇱🇧',
    label: 'Orient',
    tag: 'orientalisch',
    terms: { de: 'orientalisch', en: 'middle eastern', fr: 'libanaise', es: 'libanesa', it: 'libanese' },
    extra: ['falafel', 'hummus', 'shakshuka', 'tabouleh'],
  },
];

export const COUNTRY_BY_KEY = Object.fromEntries(COUNTRIES.map((c) => [c.key, c])) as Record<string, Country>;

/** Passende Länderküche zu einem Rezept (über Stichworte und Titel). */
export function countryOf(r: { title: string; tags?: string[] | null }): Country | null {
  const text = ' ' + [r.title, ...(r.tags ?? [])].join(' ').toLowerCase() + ' ';
  for (const c of COUNTRIES) {
    const words = [
      c.tag,
      ...Object.values(c.terms).filter(
        (w) => w.length > 4 && !['tradizionale', 'traditionnelle', 'tradicional', 'hausmannskost', 'china', 'india'].includes(w),
      ),
      ...(c.extra ?? []),
    ];
    if (words.some((w) => text.includes(w.toLowerCase()))) return c;
  }
  return null;
}
