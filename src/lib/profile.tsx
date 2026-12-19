import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

type ProfileState = {
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const ProfileContext = createContext<ProfileState>({
  profile: null,
  loading: true,
  error: null,
  refresh: async () => {},
});

async function fetchProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, skill_level, xp, streak_days, last_active_on, onboarded_at')
    .eq('id', userId)
    .single();
  return { userId, profile: data as Profile | null, error: error?.message ?? null };
}

// Loads your profile once and shares it with every screen.
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [entry, setEntry] = useState<{ userId: string; profile: Profile | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Which user the current profile belongs to, so switching accounts never
  // shows the previous person's data.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const apply = useCallback((result: Awaited<ReturnType<typeof fetchProfile>>) => {
    setError(result.error);
    // On a failed refresh, keep showing the same user's last good profile
    // instead of treating them as brand new.
    setEntry((prev) =>
      result.error && !result.profile && prev?.userId === result.userId
        ? prev
        : { userId: result.userId, profile: result.profile },
    );
    setLoadedFor(result.userId);
  }, []);

  const refresh = useCallback(async () => {
    if (userId) apply(await fetchProfile(userId));
  }, [userId, apply]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchProfile(userId).then((result) => {
      if (!cancelled) apply(result);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, apply]);

  const current = !!userId && loadedFor === userId;

  return (
    <ProfileContext.Provider
      value={{
        profile: current && entry?.userId === userId ? entry.profile : null,
        loading: !!userId && !current,
        error: current ? error : null,
        refresh,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  return useContext(ProfileContext);
}
