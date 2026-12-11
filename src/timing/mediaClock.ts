/**
 * Smooths a player's coarse currentTime into a per-frame media time.
 * Everything that is drawn is derived from media time, never from wall time alone.
 */
export class MediaClock {
  private media = 0;
  private at = 0;
  private rate = 1;
  private playing = false;
  private started = false;

  /** Jitter tolerated backwards before we accept a report as a real jump. */
  static readonly BACK_TOLERANCE = 0.05;

  now(nowMs: number): number {
    if (!this.playing) return this.media;
    return this.media + ((nowMs - this.at) / 1000) * this.rate;
  }

  sample(mediaTime: number, rate: number, playing: boolean, nowMs: number): void {
    if (this.started && this.playing && playing && rate === this.rate) {
      const predicted = this.now(nowMs);
      const behind = predicted - mediaTime;
      if (behind > 0 && behind < MediaClock.BACK_TOLERANCE) {
        this.media = predicted;
        this.at = nowMs;
        return;
      }
    }
    this.media = mediaTime;
    this.at = nowMs;
    this.rate = rate;
    this.playing = playing;
    this.started = true;
  }

  reset(mediaTime: number, nowMs: number): void {
    this.media = mediaTime;
    this.at = nowMs;
  }
}
