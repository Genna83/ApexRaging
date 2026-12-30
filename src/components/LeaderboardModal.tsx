import { memo } from 'react';
import type { User } from '@supabase/supabase-js';
import { CAR_NAMES, GameMode, LEVEL_NAMES } from '../game/types';
import {
  formatLeaderboardStatusLabel,
  formatRecordMs,
  getLeaderboardModeSubtitle,
  getLeaderboardValueText,
  type LeaderboardEntry,
  type LeaderboardPeriod,
  pickNextRival,
} from '../lib/supabase';

interface GameModeTab {
  id: GameMode;
  title: string;
}

interface LeaderboardModalProps {
  user: User | null;
  gameModes: GameModeTab[];
  leaderboardScope: 'world' | 'mine';
  leaderboardPeriod: LeaderboardPeriod;
  leaderboardMode: GameMode;
  leaderboardBiome: string;
  leaderboardCar: string;
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  onClose: () => void;
  onScopeChange: (scope: 'world' | 'mine') => void;
  onPeriodChange: (period: LeaderboardPeriod) => void;
  onModeChange: (mode: GameMode) => void;
  onBiomeChange: (biome: string) => void;
  onCarChange: (car: string) => void;
  onChallengeGhost: (entry: LeaderboardEntry) => void;
}

export const LeaderboardModal = memo(function LeaderboardModal({
  user,
  gameModes,
  leaderboardScope,
  leaderboardPeriod,
  leaderboardMode,
  leaderboardBiome,
  leaderboardCar,
  leaderboard,
  leaderboardLoading,
  onClose,
  onScopeChange,
  onPeriodChange,
  onModeChange,
  onBiomeChange,
  onCarChange,
  onChallengeGhost,
}: LeaderboardModalProps) {
  const rival =
    leaderboardScope === 'world' && leaderboardMode === 'time_attack' && leaderboard.length > 0
      ? pickNextRival(leaderboard, user?.id)
      : null;

  return (
    <div
      className="end-overlay leaderboard-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Classifica Top 20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="leaderboard-card panel">
        <div className="leaderboard-head">
          <div>
            <span className="panel-label">
              {leaderboardScope === 'mine' ? 'RECORD PERSONALI' : 'CLASSIFICA MONDIALE'}
            </span>
            <h2>{leaderboardScope === 'mine' ? 'I MIEI TOP 5 TEMPI' : 'TOP 20 MONDO'}</h2>
          </div>
          <button type="button" className="mode-button menu-btn" onClick={onClose}>
            CHIUDI
          </button>
        </div>

        <div className="leaderboard-tabs">
          <button
            type="button"
            className={`music-pill ${leaderboardScope === 'world' ? 'selected' : ''}`}
            onClick={() => onScopeChange('world')}
          >
            🌍 MONDO · TOP 20
          </button>
          <button
            type="button"
            className={`music-pill ${leaderboardScope === 'mine' ? 'selected' : ''}`}
            onClick={() => onScopeChange('mine')}
          >
            👤 I MIEI TOP 5
          </button>
        </div>

        <div className="leaderboard-tabs">
          <button
            type="button"
            className={`music-pill ${leaderboardPeriod === 'all' ? 'selected' : ''}`}
            onClick={() => onPeriodChange('all')}
          >
            🕒 TUTTI I TEMPI
          </button>
          <button
            type="button"
            className={`music-pill ${leaderboardPeriod === '30d' ? 'selected' : ''}`}
            onClick={() => onPeriodChange('30d')}
          >
            📅 ULTIMI 30 GIORNI
          </button>
        </div>

        <div className="leaderboard-tabs">
          {gameModes
            .filter((gm) => gm.id !== 'free')
            .map((gm) => (
              <button
                key={gm.id}
                type="button"
                className={`music-pill ${leaderboardMode === gm.id ? 'selected' : ''}`}
                onClick={() => onModeChange(gm.id)}
              >
                {gm.id === 'race' ? 'GRAN PREMI' : gm.title}
              </button>
            ))}
        </div>

        <p className="leaderboard-mode-hint">{getLeaderboardModeSubtitle(leaderboardMode)}</p>

        {leaderboardMode === 'time_attack' && (
          <div className="leaderboard-filters">
            <label className="lb-filter-field">
              <span>PISTA</span>
              <select value={leaderboardBiome} onChange={(e) => onBiomeChange(e.target.value)}>
                {LEVEL_NAMES.map((name, idx) => (
                  <option key={name} value={name}>
                    {idx + 1}. {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="lb-filter-field">
              <span>AUTO</span>
              <select value={leaderboardCar} onChange={(e) => onCarChange(e.target.value)}>
                <option value="ALL">TUTTE LE AUTO</option>
                {CAR_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {rival && (
          <button
            type="button"
            className="rival-ghost-banner"
            onClick={() => onChallengeGhost(rival)}
          >
            <span>👻 SFIDA GHOST RIVALE: <strong>{rival.display_name || 'Pilota'}</strong></span>
            <small>{formatRecordMs(rival.best_time_ms)} · {rival.biome_name}</small>
          </button>
        )}

        <div className="leaderboard-list">
          {leaderboardLoading ? (
            <p className="leaderboard-empty">Caricamento classifica...</p>
          ) : leaderboardScope === 'mine' && !user ? (
            <p className="leaderboard-empty">
              Accedi con Google dal menu principale per vedere e salvare i tuoi migliori 5 tempi.
            </p>
          ) : leaderboard.length === 0 ? (
            <p className="leaderboard-empty">
              {leaderboardScope === 'mine'
                ? 'Non hai ancora registrato tempi in questa modalità. Avvia una gara!'
                : 'Nessun tempo registrato in questa modalità. Accedi con Google e gareggia!'}
            </p>
          ) : (
            leaderboard.map((entry, index) => {
              const isMe = user?.id === entry.user_id;
              const rank = index + 1;
              const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
              const statusLabel = formatLeaderboardStatusLabel(entry, leaderboardScope);
              const valueText = getLeaderboardValueText(entry);
              return (
                <div key={entry.id} className={`leaderboard-row ${isMe ? 'me' : ''} ${rank <= 3 ? `top-${rank}` : ''}`}>
                  <span className="lb-rank">{medal}</span>
                  <div className="lb-driver">
                    {entry.avatar_url && (
                      <img
                        src={entry.avatar_url}
                        alt={entry.display_name}
                        className="lb-avatar"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <div>
                      <strong>{entry.display_name || 'Pilota'}</strong>
                      <small>{statusLabel}</small>
                    </div>
                  </div>
                  <strong className="lb-time">{valueText}</strong>
                  {!isMe && entry.game_mode === 'time_attack' && (
                    <button
                      type="button"
                      className="lb-ghost-btn"
                      title={`Sfida il Ghost di ${entry.display_name || 'Pilota'}`}
                      onClick={() => onChallengeGhost(entry)}
                    >
                      👻
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
});
