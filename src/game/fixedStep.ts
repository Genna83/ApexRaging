/**
 * Deterministic fixed-timestep accumulator so vehicle physics, collisions, AI,
 * and low-gravity trajectories behave identically across 30/60/120/144 Hz displays.
 */
export class FixedTimestepAccumulator {
  readonly fixedDt: number;
  readonly maxSubsteps: number;
  private accumulator = 0;

  constructor(hz = 60, maxSubsteps = 4) {
    this.fixedDt = 1 / hz;
    this.maxSubsteps = maxSubsteps;
  }

  reset() {
    this.accumulator = 0;
  }

  /**
   * Advances the accumulator by `frameDt` (clamped) and invokes `stepFn(fixedDt)`
   * zero or more times. Returns the number of simulation substeps executed.
   */
  advance(frameDt: number, stepFn: (fixedDt: number) => void): number {
    if (!Number.isFinite(frameDt) || frameDt <= 0) return 0;
    const clamped = Math.min(frameDt, this.fixedDt * this.maxSubsteps);
    this.accumulator += clamped;

    let steps = 0;
    while (this.accumulator >= this.fixedDt - 1e-6 && steps < this.maxSubsteps) {
      stepFn(this.fixedDt);
      this.accumulator = Math.max(0, this.accumulator - this.fixedDt);
      steps += 1;
    }

    // Prevent unbounded drift if tab was backgrounded
    if (steps === this.maxSubsteps && this.accumulator > this.fixedDt) {
      this.accumulator = 0;
    }
    return steps;
  }

  get alpha(): number {
    return this.accumulator / this.fixedDt;
  }
}
