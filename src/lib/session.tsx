import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';
import type { Family, Profile } from './types';

type Ctx = {
  ready: boolean;
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  family: Family | null;
  members: Profile[];
  memberName: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
};

const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);

  const load = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setFamily(null);
      setMembers([]);
      return;
    }
    const uid = s.user.id;
    const [{ data: p }, { data: m }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase
        .from('family_members')
        .select('family_id, families(id, name, invite_code, pantry, meals_enabled, staples, calendar_token, balance)')
        .eq('user_id', uid)
        .limit(1),
    ]);
    setProfile(p as Profile | null);
    const fam = (m?.[0]?.families ?? null) as unknown as Family | null;
    setFamily(fam);
    if (fam) {
      const { data: mem } = await supabase.from('family_members').select('user_id').eq('family_id', fam.id);
      // user_id verweist auf auth.users, Profile deshalb separat laden
      const ids = (mem ?? []).map((x) => x.user_id as string);
      const { data: profs } = await supabase.from('profiles').select('*').in('id', ids);
      setMembers((profs ?? []) as Profile[]);
    } else {
      setMembers([]);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await load(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // außerhalb des Callbacks laden (Supabase-Empfehlung, sonst Deadlock möglich)
        setTimeout(() => load(s), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(() => load(session), [load, session]);
  const memberName = useCallback((id: string | null | undefined) => members.find((m) => m.id === id)?.display_name ?? 'Jemand', [members]);

  return (
    <SessionContext.Provider value={{ ready, session, userId: session?.user.id ?? null, profile, family, members, memberName, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession außerhalb von SessionProvider');
  return ctx;
}

/** Familien-ID, wenn vorhanden (in Tabs garantiert). */
export function useFamilyId() {
  const { family } = useSession();
  return family?.id ?? '';
}
