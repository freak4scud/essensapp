// Edge Function: Wochenplan als Kalender-Abo (iCal), z. B. für Google- oder Apple-Kalender.
//
// GET /functions/v1/kalender/<calendar_token>.ics
//
// Öffentlich (Kalender-Apps können sich nicht anmelden). Der Token ist zufällig
// (128 Bit) und gehört zu genau einer Familie. Jeder Termin hat eine Erinnerung,
// so dass das Handy z. B. nachmittags meldet, was es heute zu essen gibt.
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const MEALS: Record<string, { label: string; start: string; end: string; remind: string }> = {
  fruehstueck: { label: 'Frühstück', start: '073000', end: '080000', remind: '-PT10H' },
  mittag: { label: 'Mittagessen', start: '123000', end: '131500', remind: '-PT3H' },
  abend: { label: 'Abendessen', start: '183000', end: '191500', remind: '-PT3H' },
};

function esc(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

// Zeilen nach RFC 5545 auf 75 Zeichen umbrechen
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ' ' + rest.slice(74);
  }
  out.push(rest);
  return out.join('\r\n');
}

Deno.serve(async (req) => {
  const token = (new URL(req.url).pathname.split('/').pop() ?? '').replace(/\.ics$/, '');
  if (!/^[a-f0-9]{32}$/.test(token)) return new Response('Nicht gefunden', { status: 404 });

  const { data: family } = await supabase.from('families').select('id, name').eq('calendar_token', token).maybeSingle();
  if (!family) return new Response('Nicht gefunden', { status: 404 });

  const from = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const to = new Date(Date.now() + 42 * 86400000).toISOString().slice(0, 10);
  const [{ data: entries }, { data: members }] = await Promise.all([
    supabase
      .from('meal_plan_entries')
      .select('id, day, meal, title, cook_id, recipe_id')
      .eq('family_id', family.id)
      .gte('day', from)
      .lte('day', to),
    supabase.from('family_members').select('user_id').eq('family_id', family.id),
  ]);
  const ids = (members ?? []).map((m) => m.user_id);
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  const name = (id: string | null) => profiles?.find((p) => p.id === id)?.display_name;

  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Essensplan//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc('Essensplan ' + family.name)}`,
    'X-WR-TIMEZONE:Europe/Berlin',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Berlin',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
  for (const e of entries ?? []) {
    const m = MEALS[e.meal] ?? MEALS.abend;
    const d = e.day.replace(/-/g, '');
    const cook = name(e.cook_id);
    const summary = `${m.label}: ${e.title}${cook ? ` (kocht: ${cook})` : ''}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@essensplan`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Europe/Berlin:${d}T${m.start}`,
      `DTEND;TZID=Europe/Berlin:${d}T${m.end}`,
      fold(`SUMMARY:${esc(summary)}`),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      fold(`DESCRIPTION:${esc(summary)}`),
      `TRIGGER:${m.remind}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'max-age=900' },
  });
});
