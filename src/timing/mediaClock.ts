/**
 * Smooths a player's coarse currentTime into a per-frame media time.
 * Everything that is drawn is derived from media time, never from wall time alone.
 *
 * Players such as YouTube report currentTime in steps (often 100–250 ms) and may keep
 * returning the pre-seek value for a few frames after a seek. So:
 * - an unchanged report is ignored (we keep interpolating),
 * - a changed report is the freshest truth: we move to it (halfway if it is slightly behind),
 * - a report that differs by more than SEEK_THRESHOLD is a seek and is taken as is,
 * - right after reset() stale reports far from the anchor are ignored for a short window,
 * - we never run more than MAX_AHEAD past the last report (stalled player).
 */
export class MediaClock {
  private media = 0;
  private at = 0;
  private rate = 1;
  private playing = false;
  private started = false;
  private lastRaw = NaN;
  private holdUntil = -Infinity;
  /** True once the player has repeated the same report: only then do we cap how far we run ahead. */
  private repeated = false;

  static readonly SEEK_THRESHOLD = 0.3;
  static readonly MAX_AHEAD = 0.4;
  static readonly RESET_HOLD_MS = 500;

  now(nowMs: number): number {
    if (!this.playing) return this.media;
    const t = this.media + ((nowMs - this.at) / 1000) * this.rate;
    return this.repeated ? Math.min(t, this.lastRaw + MediaClock.MAX_AHEAD * this.rate) : t;
  }

  private anchor(t: number, nowMs: number) {
    this.media = t;
    this.at = nowMs;
  }

  sample(raw: number, rate: number, playing: boolean, nowMs: number): void {
    if (nowMs < this.holdUntil && Math.abs(raw - this.now(nowMs)) >= MediaClock.SEEK_THRESHOLD) return;

    const stateChanged = !this.started || playing !== this.playing || rate !== this.rate;
    if (stateChanged || !playing) {
      this.anchor(raw, nowMs);
      this.rate = rate;
      this.playing = playing;
      this.started = true;
      this.lastRaw = raw;
      this.repeated = false;
      return;
    }
    if (raw === this.lastRaw) {
      this.repeated = true;
      return;
    }
    const predicted = this.now(nowMs);
    this.lastRaw = raw;
    this.repeated = false;
    const diff = raw - predicted;
    if (diff >= 0 || -diff >= MediaClock.SEEK_THRESHOLD) this.anchor(raw, nowMs);
    else this.anchor(predicted + diff / 2, nowMs);
  }

  reset(mediaTime: number, nowMs: number): void {
    this.anchor(mediaTime, nowMs);
    this.lastRaw = mediaTime;
    this.repeated = false;
    this.holdUntil = nowMs + MediaClock.RESET_HOLD_MS;
  }
}
