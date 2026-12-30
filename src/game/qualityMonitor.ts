export type QualityTier = 'high' | 'low';

/**
 * Adaptive FPS monitor that steps rendering quality down during sustained frame drops
 * (< 45 FPS for 3 half-second windows) and restores high quality after stable >= 55 FPS.
 */
export class QualityMonitor {
  private tier: QualityTier = 'high';
  private fpsAccumTime = 0;
  private fpsFrameCount = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;

  get currentTier(): QualityTier {
    return this.tier;
  }

  resetWindow() {
    this.fpsAccumTime = 0;
    this.fpsFrameCount = 0;
  }

  /**
   * Feeds a frame delta in seconds. Returns the new tier when a transition occurs,
   * or null if the tier did not change.
   */
  sample(rawDt: number, active: boolean): QualityTier | null {
    if (!active) {
      this.resetWindow();
      return null;
    }
    if (rawDt <= 0 || rawDt > 0.25) return null;

    this.fpsAccumTime += rawDt;
    this.fpsFrameCount += 1;
    if (this.fpsAccumTime < 0.5) return null;

    const fps = this.fpsFrameCount / this.fpsAccumTime;
    this.fpsAccumTime = 0;
    this.fpsFrameCount = 0;

    if (this.tier === 'high') {
      if (fps < 45) {
        this.lowFpsStreak += 1;
        this.highFpsStreak = 0;
        if (this.lowFpsStreak >= 3) {
          this.lowFpsStreak = 0;
          this.tier = 'low';
          return 'low';
        }
      } else {
        this.lowFpsStreak = 0;
      }
    } else if (fps >= 55) {
      this.highFpsStreak += 1;
      if (this.highFpsStreak >= 16) {
        this.highFpsStreak = 0;
        this.tier = 'high';
        return 'high';
      }
    } else {
      this.highFpsStreak = 0;
    }
    return null;
  }
}
