-- Apex Racing: Add gp_points column to race_records and rank Gran Premio ('race') by accumulated points.
-- Non-destructive: existing rows are preserved with gp_points = 0; uses CREATE OR REPLACE FUNCTION without DROP.

ALTER TABLE public.race_records
  ADD COLUMN IF NOT EXISTS gp_points integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_race_records_race_points
  ON public.race_records (user_id, gp_points DESC)
  WHERE game_mode = 'race' AND completed = true;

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
  WITH race_agg AS (
    SELECT
      (ARRAY_AGG(r.id ORDER BY r.updated_at DESC))[1] AS id,
      r.user_id,
      'race'::text AS game_mode,
      MIN(r.best_time_ms)::integer AS best_time_ms,
      SUM(r.total_time_ms)::integer AS total_time_ms,
      COUNT(*)::integer AS laps_completed,
      SUM(r.gp_points)::integer AS max_level,
      true AS completed,
      (ARRAY_AGG(r.biome_name ORDER BY r.updated_at DESC))[1] AS biome_name,
      (ARRAY_AGG(r.car_name ORDER BY r.updated_at DESC))[1] AS car_name,
      MAX(r.updated_at) AS updated_at
    FROM public.race_records AS r
    WHERE p_game_mode = 'race'
      AND r.game_mode = 'race'
      AND r.completed = true
      AND r.best_time_ms >= 5000
    GROUP BY r.user_id
  ),
  other_ranked AS (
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
    WHERE p_game_mode <> 'race'
      AND r.game_mode = p_game_mode
      AND r.best_time_ms >= 5000
      AND (p_biome_name IS NULL OR r.biome_name = p_biome_name)
      AND (p_car_name IS NULL OR p_car_name = 'ALL' OR r.car_name = p_car_name)
    ORDER BY
      r.user_id,
      CASE WHEN p_game_mode = 'evolution' THEN (CASE WHEN r.completed THEN 0 ELSE 1 END) ELSE 0 END ASC,
      CASE WHEN p_game_mode = 'evolution' THEN -r.laps_completed ELSE 0 END ASC,
      CASE WHEN p_game_mode = 'evolution' THEN -r.max_level ELSE 0 END ASC,
      CASE
        WHEN p_game_mode = 'evolution' THEN COALESCE(NULLIF(r.total_time_ms, 0), r.best_time_ms)
        ELSE r.best_time_ms
      END ASC
  ),
  combined AS (
    SELECT * FROM race_agg
    UNION ALL
    SELECT * FROM other_ranked
  )
  SELECT
    c.id,
    c.user_id,
    c.game_mode,
    c.best_time_ms,
    c.total_time_ms,
    c.laps_completed,
    c.max_level,
    c.completed,
    c.biome_name,
    c.car_name,
    c.updated_at,
    COALESCE(NULLIF(p.display_name, ''), 'Pilota') AS display_name,
    p.avatar_url
  FROM combined AS c
  LEFT JOIN public.profiles AS p ON p.id = c.user_id
  ORDER BY
    CASE WHEN p_game_mode = 'race' THEN -c.max_level ELSE 0 END ASC,
    CASE WHEN p_game_mode = 'evolution' THEN (CASE WHEN c.completed THEN 0 ELSE 1 END) ELSE 0 END ASC,
    CASE WHEN p_game_mode = 'evolution' THEN -c.laps_completed ELSE 0 END ASC,
    CASE WHEN p_game_mode = 'evolution' THEN -c.max_level ELSE 0 END ASC,
    CASE
      WHEN p_game_mode = 'evolution' THEN COALESCE(NULLIF(c.total_time_ms, 0), c.best_time_ms)
      WHEN p_game_mode = 'race' THEN c.total_time_ms
      ELSE c.best_time_ms
    END ASC
  LIMIT 20;
$$;

GRANT EXECUTE ON FUNCTION public.get_world_top20(text, text, text) TO anon, authenticated;
