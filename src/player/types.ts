export type Rate = 0.5 | 0.75 | 1;
export const RATES: Rate[] = [0.5, 0.75, 1];

export type PlayerEvent = 'state' | 'error' | 'ready';

export interface MediaPlayer {
  play(): void;
  pause(): void;
  seek(t: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  setRate(r: Rate): void;
  getRate(): number;
  isPlaying(): boolean;
  on(ev: PlayerEvent, cb: (payload?: unknown) => void): () => void;
  destroy(): void;
}

/** Event hub. 'error' and 'ready' are sticky: late subscribers get the last payload immediately. */
export class Emitter {
  private map = new Map<PlayerEvent, Set<(p?: unknown) => void>>();
  private sticky = new Map<PlayerEvent, { p?: unknown }>();
  on(ev: PlayerEvent, cb: (p?: unknown) => void) {
    if (!this.map.has(ev)) this.map.set(ev, new Set());
    this.map.get(ev)!.add(cb);
    const last = this.sticky.get(ev);
    if (last) cb(last.p);
    return () => {
      this.map.get(ev)?.delete(cb);
    };
  }
  emit(ev: PlayerEvent, p?: unknown) {
    if (ev === 'error' || ev === 'ready') this.sticky.set(ev, { p });
    this.map.get(ev)?.forEach((cb) => cb(p));
  }
  clear() {
    this.map.clear();
    this.sticky.clear();
  }
}
