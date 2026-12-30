import { type CameraMode, type MusicTrackId } from './types';

export const RECORDS_STORAGE_KEY = 'apex_racing_records_v1';
export const SETTINGS_STORAGE_KEY = 'apex_racing_settings_v1';

export interface SavedTimeRecord {
  bestMs: number;
  ghost: [number, number, number, number][];
}

export interface SavedUserSettings {
  musicTrack?: MusicTrackId;
  sound?: boolean;
  cameraMode?: CameraMode;
}

export function loadUserSettings(): SavedUserSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedUserSettings;
  } catch {
    return {};
  }
}

export function saveUserSettings(patch: SavedUserSettings) {
  try {
    const current = loadUserSettings();
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
  } catch {
    // Ignore storage quota or private mode errors.
  }
}

export function loadTimeRecord(levelIndex: number, carModelIndex: number): SavedTimeRecord | null {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Record<string, SavedTimeRecord>;
    return all[`${levelIndex}:${carModelIndex}`] ?? null;
  } catch {
    return null;
  }
}

export function saveTimeRecord(levelIndex: number, carModelIndex: number, record: SavedTimeRecord) {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, SavedTimeRecord>) : {};
    all[`${levelIndex}:${carModelIndex}`] = record;
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota or private mode errors.
  }
}

