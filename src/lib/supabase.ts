import { createClient, type User } from '@supabase/supabase-js';
import type { GameMode, MusicTrackId } from '../game/types';

const viteEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
const FALLBACK_SUPABASE_URL = 'https://ocdxwhhtimmbvsgiqhpr.supabase.co';
const FALLBACK_SUPABASE_KEY = 'sb_publishable_Rmc-H8KSKTF4qbcq21g5hw_GR1tvpw3';
const SUPABASE_URL = viteEnv?.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY =
  viteEnv?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  viteEnv?.VITE_SUPABASE_ANON_KEY ||
  FALLBACK_SUPABASE_KEY;

if (viteEnv?.DEV && (!viteEnv?.VITE_SUPABASE_URL || !(viteEnv?.VITE_SUPABASE_PUBLISHABLE_KEY || viteEnv?.VITE_SUPABASE_ANON_KEY))) {
  console.info('[Apex] Using embedded public Supabase demo config. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env to target your own project.');
}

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
  preferred_color: string | null;
  preferred_number: string;
  unlocked_badges: string[];
}

export interface BadgeDef {
  id: string;
  icon: string;
  title: string;
  desc: string;
}

export const BADGE_DEFS: BadgeDef[] = [
  { id: 'first_missile', icon: '🚀', title: 'Cecchino', desc: 'Colpisci un’auto con un missile' },
  { id: 'near_miss_3', icon: '⚡', title: 'Pelo nell’Uovo', desc: '3 sfioramenti in una sola gara' },
  { id: 'speed_300', icon: '💨', title: 'Oltre 250 km/h', desc: 'Supera i 250 km/h in pista (ERS o Turbo)' },
  { id: 'sphinx_visitor', icon: '🐪', title: 'Re della Sfinge', desc: 'Raggiungi il Deserto' },
  { id: 'mars_lander', icon: '🪐', title: 'Pioniere Marziano', desc: 'Raggiungi Marte' },
  { id: 'f1_winner', icon: '🏆', title: 'Campione GP', desc: 'Completa Sfida Evoluzione' },
];

const DAILY_HIGH_TIER_COMBOS: { levelIndex: number; carIndex: number; tag: string }[] = [
  { levelIndex: 7, carIndex: 5, tag: 'Monoposto GP su Marte · 0.5G' },
  { levelIndex: 2, carIndex: 3, tag: 'Cabrio sul Passo Montano' },
  { levelIndex: 6, carIndex: 4, tag: 'Sportiva sulla Luna · 0.28G' },
  { levelIndex: 3, carIndex: 5, tag: 'Monoposto GP Notturna in Città' },
  { levelIndex: 4, carIndex: 4, tag: 'Sportiva su Ghiaccio Antartico' },
  { levelIndex: 5, carIndex: 3, tag: 'Cabrio in Amazzonia' },
  { levelIndex: 1, carIndex: 5, tag: 'Monoposto GP tra le Dune del Deserto' },
];

export function getDailyChallenge() {
  const now = new Date();
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const combo = DAILY_HIGH_TIER_COMBOS[hash % DAILY_HIGH_TIER_COMBOS.length];
  return {
    dateLabel: `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`,
    levelIndex: combo.levelIndex,
    carIndex: combo.carIndex,
    tag: combo.tag,
  };
}

export interface LeaderboardEntry {
  id: string;
  user_id: string;
  game_mode: GameMode;
  best_time_ms: number;
  total_time_ms: number;
  laps_completed: number;
  max_level: number;
  completed: boolean;
  biome_name: string;
  car_name: string;
  updated_at: string;
  display_name: string;
  avatar_url: string | null;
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
    .select('display_name, avatar_url, preferred_mode, preferred_car, preferred_level, preferred_music, sound_enabled, preferred_color, preferred_number, unlocked_badges')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return data as UserPreferences;
}

/** Ensures a profiles row exists for the user without overwriting a customized display_name. */
export async function ensureProfileExists(user: User) {
  const { error } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      display_name: getGoogleDisplayName(user),
      avatar_url: getGoogleAvatarUrl(user),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id', ignoreDuplicates: true },
  );
  return { error };
}

export async function upsertProfilePreferences(
  user: User,
  prefs: Partial<Omit<UserPreferences, 'display_name' | 'avatar_url'>> & { display_name?: string },
) {
  const now = new Date().toISOString();
  if (prefs.display_name !== undefined) {
    const payload = {
      id: user.id,
      display_name: prefs.display_name,
      avatar_url: getGoogleAvatarUrl(user),
      ...prefs,
      updated_at: now,
    };
    const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
    return { error };
  }

  // Never clobber a user's custom display_name when updating preferences.
  await ensureProfileExists(user);
  const updatePayload = {
    avatar_url: getGoogleAvatarUrl(user),
    ...prefs,
    updated_at: now,
  };
  const { error } = await supabase.from('profiles').update(updatePayload).eq('id', user.id);
  return { error };
}

export const MIN_PLAUSIBLE_TIME_MS = 5000;
export const MAX_PLAUSIBLE_TIME_MS = 3600000;

export function validateRunRecord(params: {
  runKey: string;
  bestTimeMs: number;
  totalTimeMs: number;
  lapsCompleted: number;
  maxLevel: number;
}): { valid: boolean; reason?: string } {
  if (!params.runKey) return { valid: false, reason: 'missing_run_key' };
  if (!Number.isFinite(params.bestTimeMs) || params.bestTimeMs < MIN_PLAUSIBLE_TIME_MS || params.bestTimeMs > MAX_PLAUSIBLE_TIME_MS) {
    return { valid: false, reason: 'implausible_best_time' };
  }
  if (
    !Number.isFinite(params.totalTimeMs) ||
    params.totalTimeMs < MIN_PLAUSIBLE_TIME_MS ||
    params.totalTimeMs < params.bestTimeMs ||
    params.totalTimeMs > MAX_PLAUSIBLE_TIME_MS * 2
  ) {
    return { valid: false, reason: 'implausible_total_time' };
  }
  if (!Number.isFinite(params.lapsCompleted) || params.lapsCompleted < 1 || params.lapsCompleted > 99) {
    return { valid: false, reason: 'invalid_laps' };
  }
  if (!Number.isFinite(params.maxLevel) || params.maxLevel < 1 || params.maxLevel > 8) {
    return { valid: false, reason: 'invalid_level' };
  }
  return { valid: true };
}

export async function saveRunRecord(params: {
  user: User;
  runKey: string;
  gameMode: GameMode;
  bestTimeMs: number;
  totalTimeMs: number;
  lapsCompleted: number;
  maxLevel: number;
  completed: boolean;
  biomeName: string;
  carName: string;
}) {
  const { user, runKey, gameMode, bestTimeMs, totalTimeMs, lapsCompleted, maxLevel, completed, biomeName, carName } =
    params;
  if (gameMode === 'race' && !completed) {
    return { saved: false, reason: 'incomplete_race' };
  }
  const check = validateRunRecord({ runKey, bestTimeMs, totalTimeMs, lapsCompleted, maxLevel });
  if (!check.valid) return { saved: false, reason: check.reason };

  await ensureProfileExists(user);

  const { error } = await supabase.from('race_records').upsert(
    {
      user_id: user.id,
      run_key: runKey,
      game_mode: gameMode,
      best_time_ms: Math.round(bestTimeMs),
      total_time_ms: Math.max(0, Math.round(totalTimeMs)),
      laps_completed: Math.max(1, Math.round(lapsCompleted)),
      max_level: Math.max(1, Math.round(maxLevel)),
      completed,
      biome_name: biomeName || 'BOSCO',
      car_name: carName,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,run_key' },
  );

  if (error) {
    console.warn('[Apex] saveRunRecord failed:', error.message);
  }
  return { saved: !error, error };
}

export type GhostSample = [number, number, number, number];

export async function fetchOpponentGhostTrack(
  userId: string,
  levelIndex: number,
  carIndex: number,
): Promise<GhostSample[] | null> {
  try {
    const { data, error } = await supabase
      .from('ghost_tracks')
      .select('ghost_data')
      .eq('user_id', userId)
      .eq('level_index', levelIndex)
      .eq('car_index', carIndex)
      .maybeSingle();
    if (error || !data || !Array.isArray(data.ghost_data)) return null;
    return data.ghost_data as GhostSample[];
  } catch {
    return null;
  }
}

export async function saveGhostTrack(
  user: User,
  levelIndex: number,
  carIndex: number,
  bestTimeMs: number,
  ghost: GhostSample[],
) {
  if (!ghost || ghost.length < 2) return;
  try {
    // Downsample to at most 180 points to keep payload tiny.
    const step = Math.max(1, Math.floor(ghost.length / 180));
    const compact = ghost.filter((_, idx) => idx % step === 0 || idx === ghost.length - 1);
    await supabase.from('ghost_tracks').upsert(
      {
        user_id: user.id,
        level_index: levelIndex,
        car_index: carIndex,
        best_time_ms: Math.round(bestTimeMs),
        ghost_data: compact,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,level_index,car_index' },
    );
  } catch {
    // Optional table: ignore if not provisioned yet.
  }
}

export function pickNextRival(entries: LeaderboardEntry[], currentUserId?: string | null): LeaderboardEntry | null {
  if (!entries.length) return null;
  if (!currentUserId) return entries[0];
  const myIndex = entries.findIndex((e) => e.user_id === currentUserId);
  if (myIndex > 0) return entries[myIndex - 1];
  if (myIndex === 0) return entries.length > 1 ? entries[1] : null;
  return entries[entries.length - 1];
}

export interface LeaderboardFilterOptions {
  biomeName?: string | null;
  carName?: string | null;
}

export async function fetchWorldTop20(
  gameMode: GameMode,
  options?: LeaderboardFilterOptions,
): Promise<LeaderboardEntry[]> {
  // Prefer single round-trip server-side deduplicated RPC when deployed
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc('get_world_top20', {
      p_game_mode: gameMode,
      p_biome_name: options?.biomeName ?? null,
      p_car_name: options?.carName && options.carName !== 'ALL' ? options.carName : null,
    });
    if (!rpcError && Array.isArray(rpcData)) {
      return rpcData as LeaderboardEntry[];
    }
  } catch {
    // Fall back to direct table query if RPC is not yet provisioned
  }

  if (gameMode === 'time_attack' || gameMode === 'race') {
    let query = supabase
      .from('race_records')
      .select('id, user_id, game_mode, best_time_ms, total_time_ms, laps_completed, max_level, completed, biome_name, car_name, updated_at')
      .eq('game_mode', gameMode)
      .gte('best_time_ms', MIN_PLAUSIBLE_TIME_MS)
      .order(gameMode === 'race' ? 'total_time_ms' : 'best_time_ms', { ascending: true })
      .limit(120);

    if (gameMode === 'race') {
      query = query.eq('completed', true);
    }
    if (options?.biomeName) {
      query = query.eq('biome_name', options.biomeName);
    }
    if (options?.carName && options.carName !== 'ALL') {
      query = query.eq('car_name', options.carName);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) return [];

    // Keep the fastest record per driver for the chosen track/car filter
    const bestByUser = new Map<string, (typeof data)[number]>();
    for (const row of data) {
      if (!bestByUser.has(row.user_id)) {
        bestByUser.set(row.user_id, row);
        if (bestByUser.size >= 20) break;
      }
    }
    const topRows = Array.from(bestByUser.values());
    const userIds = topRows.map((r) => r.user_id);
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in('id', userIds);

    const profileMap = new Map<string, { display_name: string; avatar_url: string | null }>();
    if (profilesData) {
      for (const p of profilesData) {
        profileMap.set(p.id as string, {
          display_name: (p.display_name as string) || 'Pilota',
          avatar_url: (p.avatar_url as string | null) ?? null,
        });
      }
    }

    return topRows.map((row) => {
      const prof = profileMap.get(row.user_id);
      return {
        ...(row as Omit<LeaderboardEntry, 'display_name' | 'avatar_url'>),
        display_name: prof?.display_name || 'Pilota',
        avatar_url: prof?.avatar_url ?? null,
      };
    });
  }

  let query = supabase
    .from('leaderboard_world')
    .select('id, user_id, game_mode, best_time_ms, total_time_ms, laps_completed, max_level, completed, biome_name, car_name, updated_at, display_name, avatar_url')
    .eq('game_mode', gameMode);

  if (gameMode === 'evolution') {
    query = query
      .order('completed', { ascending: false })
      .order('max_level', { ascending: false })
      .order('laps_completed', { ascending: false })
      .order('best_time_ms', { ascending: true });
  } else {
    query = query.order('best_time_ms', { ascending: true });
  }

  const { data, error } = await query.limit(20);
  if (error || !data) return [];
  return data as LeaderboardEntry[];
}

export async function fetchMyTop5(
  user: User,
  gameMode: GameMode,
  options?: LeaderboardFilterOptions,
): Promise<LeaderboardEntry[]> {
  let query = supabase
    .from('race_records')
    .select('id, user_id, game_mode, best_time_ms, total_time_ms, laps_completed, max_level, completed, biome_name, car_name, updated_at')
    .eq('user_id', user.id)
    .eq('game_mode', gameMode)
    .gte('best_time_ms', MIN_PLAUSIBLE_TIME_MS);

  if (gameMode === 'time_attack' || gameMode === 'race') {
    if (gameMode === 'race') {
      query = query.eq('completed', true);
    }
    if (options?.biomeName) {
      query = query.eq('biome_name', options.biomeName);
    }
    if (options?.carName && options.carName !== 'ALL') {
      query = query.eq('car_name', options.carName);
    }
  }

  if (gameMode === 'evolution') {
    query = query
      .order('completed', { ascending: false })
      .order('max_level', { ascending: false })
      .order('laps_completed', { ascending: false })
      .order('best_time_ms', { ascending: true });
  } else if (gameMode === 'race') {
    query = query.order('total_time_ms', { ascending: true });
  } else {
    query = query.order('best_time_ms', { ascending: true });
  }

  const { data, error } = await query.limit(5);
  if (error || !data) return [];
  const fallbackName = getGoogleDisplayName(user);
  const avatar = getGoogleAvatarUrl(user);
  return data.map((row) => ({
    ...(row as Omit<LeaderboardEntry, 'display_name' | 'avatar_url'>),
    display_name: fallbackName,
    avatar_url: avatar,
  }));
}

export function formatRecordMs(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const millis = safe % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
