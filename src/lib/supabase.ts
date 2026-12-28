import { createClient, type User } from '@supabase/supabase-js';
import type { GameMode, MusicTrackId } from '../game/types';

const SUPABASE_URL = 'https://ocdxwhhtimmbvsgiqhpr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Rmc-H8KSKTF4qbcq21g5hw_GR1tvpw3';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

export interface UserPreferences {
  display_name: string;
  avatar_url: string | null;
  preferred_mode: GameMode;
  preferred_car: number;
  preferred_level: number;
  preferred_music: MusicTrackId;
  sound_enabled: boolean;
}

export interface LeaderboardEntry {
  id: string;
  user_id: string;
  game_mode: GameMode;
  best_time_ms: number;
  total_time_ms: number;
  laps_completed: number;
  max_level: number;
  car_name: string;
  updated_at: string;
  profiles: {
    display_name: string;
    avatar_url: string | null;
  } | null;
}

export function getGoogleDisplayName(user: User): string {
  const meta = user.user_metadata ?? {};
  return (
    (meta.full_name as string | undefined) ||
    (meta.name as string | undefined) ||
    (user.email ? user.email.split('@')[0] : 'Pilota')
  );
}

export function getGoogleAvatarUrl(user: User): string | null {
  const meta = user.user_metadata ?? {};
  return (meta.avatar_url as string | undefined) || (meta.picture as string | undefined) || null;
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  return { error };
}

export async function signOutUser() {
  return supabase.auth.signOut();
}

export async function fetchProfilePreferences(userId: string): Promise<UserPreferences | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, avatar_url, preferred_mode, preferred_car, preferred_level, preferred_music, sound_enabled')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return data as UserPreferences;
}

export async function upsertProfilePreferences(
  user: User,
  prefs: Partial<Omit<UserPreferences, 'display_name' | 'avatar_url'>> & { display_name?: string },
) {
  const payload = {
    id: user.id,
    display_name: prefs.display_name ?? getGoogleDisplayName(user),
    avatar_url: getGoogleAvatarUrl(user),
    ...prefs,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
  return { error };
}

export async function saveBestRaceRecord(params: {
  user: User;
  gameMode: GameMode;
  bestTimeMs: number;
  totalTimeMs: number;
  lapsCompleted: number;
  maxLevel: number;
  carName: string;
}) {
  const { user, gameMode, bestTimeMs, totalTimeMs, lapsCompleted, maxLevel, carName } = params;
  if (!Number.isFinite(bestTimeMs) || bestTimeMs <= 0) return { saved: false, improved: false };

  // Ensure profile exists before inserting foreign-key record
  await upsertProfilePreferences(user, {});

  const { data: existing } = await supabase
    .from('race_records')
    .select('id, best_time_ms')
    .eq('user_id', user.id)
    .eq('game_mode', gameMode)
    .maybeSingle();

  if (existing && existing.best_time_ms <= bestTimeMs) {
    return { saved: true, improved: false };
  }

  const { error } = await supabase.from('race_records').upsert(
    {
      user_id: user.id,
      game_mode: gameMode,
      best_time_ms: Math.round(bestTimeMs),
      total_time_ms: Math.max(0, Math.round(totalTimeMs)),
      laps_completed: Math.max(1, Math.round(lapsCompleted)),
      max_level: Math.max(1, Math.round(maxLevel)),
      car_name: carName,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,game_mode' },
  );

  return { saved: !error, improved: !error, error };
}

export async function fetchTop20Leaderboard(gameMode: GameMode): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase
    .from('race_records')
    .select('id, user_id, game_mode, best_time_ms, total_time_ms, laps_completed, max_level, car_name, updated_at, profiles(display_name, avatar_url)')
    .eq('game_mode', gameMode)
    .order('best_time_ms', { ascending: true })
    .limit(20);

  if (error || !data) return [];
  return data as unknown as LeaderboardEntry[];
}

export function formatRecordMs(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const millis = safe % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
