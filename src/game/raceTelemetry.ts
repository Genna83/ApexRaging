import type { CircuitData } from './circuits';
import { CAR_MODELS, clamp, type RaceStandingEntry } from './types';

export const F1_POINTS = [25, 18, 15, 12, 10, 8, 6, 4] as const;

export const AI_DRIVER_NAMES = [
  'L. ROSSI',
  'M. VERMEER',
  'K. TANAKA',
  'E. MOREAU',
  'S. VANCE',
  'A. KONIG',
  'D. SILVA',
] as const;

export function formatRaceTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const minutes = Math.floor(safe / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(safe % 60)
    .toString()
    .padStart(2, '0');
  const millis = Math.floor((safe % 1) * 1000)
    .toString()
    .padStart(3, '0');
  return `${minutes}:${secs}.${millis}`;
}

export function computeVehicleGear(
  speedMps: number,
  maxSpeedKmh: number,
  carModelIndex: number,
): string {
  if (speedMps < -0.5) return 'R';
  const kmh = Math.abs(speedMps) * 3.6;
  if (kmh < 2) return 'N';
  const totalGears = carModelIndex === 5 ? 8 : carModelIndex === 4 ? 6 : 5;
  const ratio = clamp(kmh / Math.max(1, maxSpeedKmh), 0, 0.999);
  return String(Math.min(totalGears, Math.floor(ratio * totalGears) + 1));
}

export function computeRacePosition(params: {
  playerLap: number;
  playerS: number;
  totalLength: number;
  aiCount: number;
  aiLaps: number[];
  aiS: number[];
  aiFinishTimeMs: (number | null)[];
}): number {
  const { playerLap, playerS, totalLength, aiCount, aiLaps, aiS, aiFinishTimeMs } = params;
  const playerProg = (playerLap - 1) * totalLength + playerS;
  let rank = 1;
  for (let i = 0; i < aiCount; i += 1) {
    if ((aiFinishTimeMs[i] ?? null) !== null) {
      rank += 1;
      continue;
    }
    const aiProg = (aiLaps[i] ?? 0) * totalLength + (aiS[i] ?? 0);
    if (aiProg > playerProg) rank += 1;
  }
  return rank;
}

export function computeRaceGaps(params: {
  playerLap: number;
  playerS: number;
  playerSpeedMps: number;
  totalLength: number;
  aiCount: number;
  aiLaps: number[];
  aiS: number[];
}): { gapAhead: string | null; gapBehind: string | null } {
  const { playerLap, playerS, playerSpeedMps, totalLength, aiCount, aiLaps, aiS } = params;
  const playerProg = (playerLap - 1) * totalLength + playerS;
  let minAheadDist = Infinity;
  let minBehindDist = Infinity;
  for (let i = 0; i < aiCount; i += 1) {
    const aiProg = (aiLaps[i] ?? 0) * totalLength + (aiS[i] ?? 0);
    const diff = aiProg - playerProg;
    if (diff > 0.5 && diff < minAheadDist) {
      minAheadDist = diff;
    } else if (diff < -0.5 && -diff < minBehindDist) {
      minBehindDist = -diff;
    }
  }
  const refSpeed = Math.max(20, playerSpeedMps);
  const fmt = (dist: number, sign: '+' | '-') => {
    const sec = dist / refSpeed;
    return sec >= 60 ? `${sign}${(sec / 60).toFixed(1)}m` : `${sign}${sec.toFixed(1)}s`;
  };
  return {
    gapAhead: Number.isFinite(minAheadDist) ? fmt(minAheadDist, '+') : null,
    gapBehind: Number.isFinite(minBehindDist) ? fmt(minBehindDist, '-') : null,
  };
}

export function computeRaceStandings(params: {
  totalLength: number;
  raceTotalLaps: number;
  elapsedRunMs: number;
  carModelIndex: number;
  playerFinished: boolean;
  playerLap: number;
  playerS: number;
  playerBestLapMs: number | null;
  aiCount: number;
  aiLaps: number[];
  aiS: number[];
  aiBestLapMs: (number | null)[];
  aiFinishTimeMs: (number | null)[];
}): RaceStandingEntry[] {
  const {
    totalLength,
    raceTotalLaps,
    elapsedRunMs,
    carModelIndex,
    playerFinished,
    playerLap,
    playerS,
    playerBestLapMs,
    aiCount,
    aiLaps,
    aiS,
    aiBestLapMs,
    aiFinishTimeMs,
  } = params;
  const totalRaceDist = raceTotalLaps * totalLength;
  const playerTimeMs = Math.max(0, Math.round(elapsedRunMs));
  const refSpeed = Math.max(28, (CAR_MODELS[carModelIndex].maxSpeed / 3.6) * 0.85);

  interface RawEntry {
    name: string;
    isPlayer: boolean;
    finished: boolean;
    totalTimeMs: number | null;
    progress: number;
    bestLapMs: number | null;
  }

  const entries: RawEntry[] = [
    {
      name: 'TU',
      isPlayer: true,
      finished: playerFinished,
      totalTimeMs: playerFinished ? playerTimeMs : null,
      progress: playerFinished ? totalRaceDist : (playerLap - 1) * totalLength + playerS,
      bestLapMs: playerBestLapMs,
    },
  ];

  for (let i = 0; i < aiCount; i += 1) {
    const aiFin = aiFinishTimeMs[i] ?? null;
    const aiProg = (aiLaps[i] ?? 0) * totalLength + (aiS[i] ?? 0);
    const estTotalMs =
      aiFin !== null
        ? Math.round(aiFin)
        : Math.round(playerTimeMs + ((totalRaceDist - aiProg) / refSpeed) * 1000);
    entries.push({
      name: AI_DRIVER_NAMES[i % AI_DRIVER_NAMES.length],
      isPlayer: false,
      finished: aiFin !== null,
      totalTimeMs: estTotalMs,
      progress: aiFin !== null ? totalRaceDist : aiProg,
      bestLapMs: aiBestLapMs[i] ?? null,
    });
  }

  entries.sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.totalTimeMs ?? 0) - (b.totalTimeMs ?? 0);
    }
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.progress - a.progress;
  });

  const leaderMs = entries[0]?.totalTimeMs ?? 0;
  return entries.map((entry, idx) => ({
    name: entry.name,
    isPlayer: entry.isPlayer,
    position: idx + 1,
    totalTimeMs: entry.totalTimeMs,
    gapMs: idx === 0 || entry.totalTimeMs === null ? 0 : Math.max(0, entry.totalTimeMs - leaderMs),
    bestLapMs: entry.bestLapMs,
    points: F1_POINTS[idx] ?? 0,
  }));
}

export function computeUpcomingSharpTurn(
  circuit: CircuitData,
  currentS: number,
  playerSpeedMps: number,
): 'left' | 'right' | null {
  if (playerSpeedMps < 14) return null;
  const samples = circuit.samples;
  const count = samples.length;
  const len = circuit.totalLength;
  const stepLen = len / count;
  const startIdx = Math.floor((((currentS % len) + len) % len / len) * count);
  const lookStart = Math.round(35 / stepLen);
  const lookEnd = Math.round(88 / stepLen);
  let sum = 0;
  for (let k = lookStart; k <= lookEnd; k += 1) {
    sum += samples[(startIdx + k) % count].curvature;
  }
  if (Math.abs(sum) < 0.24) return null;
  return sum < 0 ? 'left' : 'right';
}
