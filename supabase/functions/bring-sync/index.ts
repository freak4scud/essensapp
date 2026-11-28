// Edge Function: Einkaufsliste direkt in eine Bring!-Liste schreiben (experimentell).
//
// Nutzt die inoffizielle Schnittstelle, die auch die Bring!-Web-App verwendet.
// Das Passwort wird NICHT gespeichert, nur die Sitzungs-Tokens von Bring!.
// Die Tabelle bring_accounts ist für die App nicht lesbar (keine RLS-Policies),
// nur diese Function greift mit dem Service-Key darauf zu.
//
// POST { action: 'status' | 'login' | 'lists' | 'setList' | 'push' | 'unlink', familyId, ... }
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const BRING = 'https://api.getbring.com/rest';
const BRING_HEADERS = {
  'X-BRING-API-KEY': 'cof4Nc6D8saplXjE3h3HXqHH8m7VU2i1Gs0g85Sp',
  'X-BRING-CLIENT': 'webApp',
  'X-BRING-COUNTRY': 'DE',
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

type Account = {
  family_id: string;
  bring_email: string;
  user_uuid: string;
  list_uuid: string | null;
  list_name: string | null;
  access_token: string;
  refresh_token: string;
  expires_at: string;
};

async function bringAuth(body: Record<string, string>, path = '/v2/bringauth') {
  const res = await fetch(BRING + path, {
    method: 'POST',
    headers: { ...BRING_HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });
  if (!res.ok)
    throw new Error(
      res.status === 401 ? 'Bring!-Anmeldung fehlgeschlagen. E-Mail oder Passwort falsch?' : `Bring! antwortet mit ${res.status}`,
    );
  return res.json();
}

async function validAccount(familyId: string): Promise<Account | null> {
  const { data } = await admin.from('bring_accounts').select('*').eq('family_id', familyId).maybeSingle();
  if (!data) return null;
  const acc = data as Account;
  if (new Date(acc.expires_at).getTime() - Date.now() > 5 * 60000) return acc;
  // Token erneuern
  const r = await bringAuth({ grant_type: 'refresh_token', refresh_token: acc.refresh_token }, '/v2/bringauth/token');
  const next = {
    access_token: r.access_token,
    refresh_token: r.refresh_token ?? acc.refresh_token,
    expires_at: new Date(Date.now() + (r.expires_in ?? 3600) * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  };
  await admin.from('bring_accounts').update(next).eq('family_id', familyId);
  return { ...acc, ...next };
}

function authed(acc: Account) {
  return { ...BRING_HEADERS, Authorization: `Bearer ${acc.access_token}`, 'X-BRING-USER-UUID': acc.user_uuid };
}

async function lists(acc: Account) {
  const res = await fetch(`${BRING}/bringusers/${acc.user_uuid}/lists`, { headers: authed(acc) });
  if (!res.ok) throw new Error(`Listen konnten nicht geladen werden (${res.status})`);
  const j = await res.json();
  return (j.lists ?? []).map((l: { listUuid: string; name: string }) => ({ uuid: l.listUuid, name: l.name }));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json();
    const familyId = String(body.familyId ?? '');

    // Nur Mitglieder dieser Familie dürfen die Verknüpfung nutzen
    const userClient = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: fam } = await userClient.from('families').select('id').eq('id', familyId).maybeSingle();
    if (!fam) return json({ error: 'Keine Berechtigung für diese Familie.' }, 403);

    switch (body.action) {
      case 'status': {
        const { data } = await admin
          .from('bring_accounts')
          .select('bring_email, list_name, list_uuid')
          .eq('family_id', familyId)
          .maybeSingle();
        return json({ linked: !!data, email: data?.bring_email ?? null, listName: data?.list_name ?? null, hasList: !!data?.list_uuid });
      }
      case 'login': {
        const r = await bringAuth({ email: String(body.email ?? ''), password: String(body.password ?? '') });
        const row = {
          family_id: familyId,
          bring_email: String(body.email),
          user_uuid: r.uuid,
          list_uuid: r.bringListUUID ?? null,
          list_name: null as string | null,
          access_token: r.access_token,
          refresh_token: r.refresh_token,
          expires_at: new Date(Date.now() + (r.expires_in ?? 3600) * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        };
        const all = await lists(row as Account);
        row.list_name = all.find((l: { uuid: string }) => l.uuid === row.list_uuid)?.name ?? null;
        await admin.from('bring_accounts').upsert(row);
        return json({ linked: true, lists: all, listName: row.list_name });
      }
      case 'lists': {
        const acc = await validAccount(familyId);
        if (!acc) return json({ error: 'Bring! ist nicht verbunden.' }, 400);
        return json({ lists: await lists(acc) });
      }
      case 'setList': {
        await admin.from('bring_accounts').update({ list_uuid: body.listUuid, list_name: body.listName }).eq('family_id', familyId);
        return json({ ok: true });
      }
      case 'push': {
        const acc = await validAccount(familyId);
        if (!acc?.list_uuid) return json({ error: 'Bring! ist nicht verbunden oder keine Liste gewählt.' }, 400);
        const items = (body.items ?? []) as { name: string; spec?: string }[];
        let ok = 0;
        for (const it of items.slice(0, 100)) {
          const res = await fetch(`${BRING}/v2/bringlists/${acc.list_uuid}`, {
            method: 'PUT',
            headers: { ...authed(acc), 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ purchase: it.name, specification: it.spec ?? '', recently: '', remove: '', sender: 'null' }),
          });
          if (res.ok) ok++;
        }
        return json({ ok, total: items.length, listName: acc.list_name });
      }
      case 'unlink': {
        await admin.from('bring_accounts').delete().eq('family_id', familyId);
        return json({ linked: false });
      }
    }
    return json({ error: 'Unbekannte Aktion' }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
