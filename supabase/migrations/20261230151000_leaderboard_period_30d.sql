-- Apex Racing: Add 4-arg get_world_top20 overload supporting p_period ('all' | '30d')
-- for All-Time vs Last 30 Days leaderboards. Non-destructive, no DROP statements.

CREATE OR REPLACE FUNCTION public.get_world_top20(
  p_game_mode text,
  p_biome_name text DEFAULT NULL,
  p_car_name text DEFAULT NULL,
  p_period text DEFAULT 'all'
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
      AND (p_period <> '30d' OR r.updated_at >= now() - interval '30 days')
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
      AND (p_period <> '30d' OR r.updated_at >= now() - interval '30 days')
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

GRANT EXECUTE ON FUNCTION public.get_world_top20(text, text, text, text) TO anon, authenticated;
