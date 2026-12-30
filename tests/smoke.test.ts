import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_MODELS, CAR_NAMES, LEVEL_NAMES, LEVELS, MUSIC_TRACKS } from '../src/game/types.ts';
import { BADGE_DEFS, formatRecordMs, getDailyChallenge, pickNextRival, type LeaderboardEntry } from '../src/lib/supabase.ts';

test('LEVEL_NAMES and LEVELS are aligned and complete', () => {
  assert.equal(LEVEL_NAMES.length, 8);
  assert.equal(LEVELS.length, LEVEL_NAMES.length);
  for (let i = 0; i < LEVELS.length; i += 1) {
    assert.equal(LEVELS[i].name, LEVEL_NAMES[i]);
    assert.ok(LEVELS[i].physics.grip > 0);
    assert.ok(LEVELS[i].physics.gravity > 0);
  }
});

test('CAR_NAMES and CAR_MODELS are aligned and valid', () => {
  assert.equal(CAR_NAMES.length, 6);
  assert.equal(CAR_MODELS.length, CAR_NAMES.length);
  for (let i = 0; i < CAR_MODELS.length; i += 1) {
    assert.equal(CAR_MODELS[i].name, CAR_NAMES[i]);
    assert.ok(CAR_MODELS[i].maxSpeed > 0);
    assert.ok(CAR_MODELS[i].abilityName.length > 0);
  }
});

test('MUSIC_TRACKS and BADGE_DEFS have unique IDs', () => {
  const trackIds = new Set(MUSIC_TRACKS.map((t) => t.id));
  assert.equal(trackIds.size, MUSIC_TRACKS.length);

  const badgeIds = new Set(BADGE_DEFS.map((b) => b.id));
  assert.equal(badgeIds.size, BADGE_DEFS.length);
});

test('formatRecordMs formats milliseconds into mm:ss.SSS', () => {
  assert.equal(formatRecordMs(0), '00:00.000');
  assert.equal(formatRecordMs(-50), '00:00.000');
  assert.equal(formatRecordMs(65432), '01:05.432');
});

test('getDailyChallenge returns valid level and car indices', () => {
  const daily = getDailyChallenge();
  assert.ok(daily.levelIndex >= 0 && daily.levelIndex < LEVELS.length);
  assert.ok(daily.carIndex >= 0 && daily.carIndex < CAR_MODELS.length);
  assert.match(daily.dateLabel, /^\d{2}\/\d{2}$/);
});

test('pickNextRival selects the target rival above current user', () => {
  const base = {
    game_mode: 'time_attack' as const,
    total_time_ms: 50000,
    laps_completed: 1,
    max_level: 1,
    completed: false,
    biome_name: 'BOSCO',
    car_name: 'UTILITARIA',
    updated_at: '2026-12-30T00:00:00Z',
    avatar_url: null,
  };
  const entries: LeaderboardEntry[] = [
    { ...base, id: '1', user_id: 'u1', best_time_ms: 40000, display_name: 'First' },
    { ...base, id: '2', user_id: 'u2', best_time_ms: 45000, display_name: 'Second' },
    { ...base, id: '3', user_id: 'u3', best_time_ms: 50000, display_name: 'Third' },
  ];
  assert.equal(pickNextRival([], 'u1'), null);
  assert.equal(pickNextRival(entries, 'u3')?.user_id, 'u2');
  assert.equal(pickNextRival(entries, 'u1')?.user_id, 'u2');
  assert.equal(pickNextRival(entries, 'u99')?.user_id, 'u3');
});
