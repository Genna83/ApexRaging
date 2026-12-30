-- Apex Racing: Server-side Top 20 deduplicated leaderboard RPC + anti-cheat constraints
-- Applied on live Supabase as 20261230030552_leaderboard_rpc_and_validation.

-- 1. Composite indexes for fast filtered leaderboard queries
CREATE INDEX IF NOT EXISTS idx_race_records_ta_filter
  ON public.race_records (game_mode, biome_name, car_name, best_time_ms ASC);

CREATE INDEX IF NOT EXISTS idx_race_records_race_filter
  ON public.race_records (game_mode, biome_name, car_name, total_time_ms ASC);

-- 2. Baseline integrity constraints (NOT VALID avoids failing on legacy rows while enforcing on all new writes)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'race_records_plausible_best_time_chk'
  ) THEN
    ALTER TABLE public.race_records
      ADD CONSTRAINT race_records_plausible_best_time_chk
      CHECK (best_time_ms >= 5000 AND best_time_ms <= 3600000) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'race_records_plausible_total_time_chk'
  ) THEN
    ALTER TABLE public.race_records
      ADD CONSTRAINT race_records_plausible_total_time_chk
      CHECK (total_time_ms >= 0 AND total_time_ms <= 7200000) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'race_records_plausible_level_chk'
  ) THEN
    ALTER TABLE public.race_records
      ADD CONSTRAINT race_records_plausible_level_chk
      CHECK (max_level >= 1 AND max_level <= 8 AND laps_completed >= 1 AND laps_completed <= 99) NOT VALID;
  END IF;
END $$;

-- 3. Single round-trip Top 20 RPC with exact per-driver deduplication (DISTINCT ON) + profiles join
CREATE OR REPLACE FUNCTION public.get_world_top20(
  p_game_mode text,
  p_biome_name text DEFAULT NULL,
  p_car_name text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  game_mode text,
  best_time_ms integer,
  total_time_ms integer,
  laps_completed integer,
  max_level integer,
  completed boolean,
  biome_name text,
  car_name text,
  updated_at timestamptz,
  display_name text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH ranked AS (
    SELECT DISTINCT ON (r.user_id)
      r.id,
      r.user_id,
      r.game_mode,
      r.best_time_ms,
      r.total_time_ms,
      r.laps_completed,
      r.max_level,
      r.completed,
      r.biome_name,
      r.car_name,
      r.updated_at
    FROM public.race_records AS r
    WHERE r.game_mode = p_game_mode
      AND (p_biome_name IS NULL OR r.biome_name = p_biome_name)
      AND (p_car_name IS NULL OR p_car_name = 'ALL' OR r.car_name = p_car_name)
    ORDER BY
      r.user_id,
      CASE WHEN p_game_mode = 'evolution' THEN (CASE WHEN r.completed THEN 0 ELSE 1 END) ELSE 0 END ASC,
      CASE WHEN p_game_mode = 'evolution' THEN -r.max_level ELSE 0 END ASC,
      CASE WHEN p_game_mode = 'evolution' THEN -r.laps_completed ELSE 0 END ASC,
      CASE WHEN p_game_mode = 'race' THEN r.total_time_ms ELSE r.best_time_ms END ASC
  )
  SELECT
    ranked.id,
    ranked.user_id,
    ranked.game_mode,
    ranked.best_time_ms,
    ranked.total_time_ms,
    ranked.laps_completed,
    ranked.max_level,
    ranked.completed,
    ranked.biome_name,
    ranked.car_name,
    ranked.updated_at,
    COALESCE(NULLIF(p.display_name, ''), 'Pilota') AS display_name,
    p.avatar_url
  FROM ranked
  LEFT JOIN public.profiles AS p ON p.id = ranked.user_id
  ORDER BY
    CASE WHEN p_game_mode = 'evolution' THEN (CASE WHEN ranked.completed THEN 0 ELSE 1 END) ELSE 0 END ASC,
    CASE WHEN p_game_mode = 'evolution' THEN -ranked.max_level ELSE 0 END ASC,
    CASE WHEN p_game_mode = 'evolution' THEN -ranked.laps_completed ELSE 0 END ASC,
    CASE WHEN p_game_mode = 'race' THEN ranked.total_time_ms ELSE ranked.best_time_ms END ASC
  LIMIT 20;
$$;

GRANT EXECUTE ON FUNCTION public.get_world_top20(text, text, text) TO anon, authenticated;
