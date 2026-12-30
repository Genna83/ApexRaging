-- Apex Racing: Fix Evolution progression sort order so laps_completed (evolution stage)
-- takes precedence over max_level (biome within the lap), then total_time_ms ASC.
-- Non-destructive: no table rows are modified or deleted.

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
      AND r.best_time_ms >= 5000
      AND (p_game_mode <> 'race' OR r.completed = true)
      AND (p_biome_name IS NULL OR r.biome_name = p_biome_name)
      AND (p_car_name IS NULL OR p_car_name = 'ALL' OR r.car_name = p_car_name)
    ORDER BY
      r.user_id,
      CASE WHEN p_game_mode = 'evolution' THEN (CASE WHEN r.completed THEN 0 ELSE 1 END) ELSE 0 END ASC,
      CASE WHEN p_game_mode = 'evolution' THEN -r.laps_completed ELSE 0 END ASC,
      CASE WHEN p_game_mode = 'evolution' THEN -r.max_level ELSE 0 END ASC,
      CASE
        WHEN p_game_mode = 'race' THEN r.total_time_ms
        WHEN p_game_mode = 'evolution' THEN COALESCE(NULLIF(r.total_time_ms, 0), r.best_time_ms)
        ELSE r.best_time_ms
      END ASC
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
    CASE WHEN p_game_mode = 'evolution' THEN -ranked.laps_completed ELSE 0 END ASC,
    CASE WHEN p_game_mode = 'evolution' THEN -ranked.max_level ELSE 0 END ASC,
    CASE
      WHEN p_game_mode = 'race' THEN ranked.total_time_ms
      WHEN p_game_mode = 'evolution' THEN COALESCE(NULLIF(ranked.total_time_ms, 0), ranked.best_time_ms)
      ELSE ranked.best_time_ms
    END ASC
  LIMIT 20;
$$;

GRANT EXECUTE ON FUNCTION public.get_world_top20(text, text, text) TO anon, authenticated;
