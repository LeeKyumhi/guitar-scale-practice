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

export class Emitter {
  private map = new Map<PlayerEvent, Set<(p?: unknown) => void>>();
  on(ev: PlayerEvent, cb: (p?: unknown) => void) {
    if (!this.map.has(ev)) this.map.set(ev, new Set());
    this.map.get(ev)!.add(cb);
    return () => this.map.get(ev)?.delete(cb);
  }
  emit(ev: PlayerEvent, p?: unknown) {
    this.map.get(ev)?.forEach((cb) => cb(p));
  }
  clear() {
    this.map.clear();
  }
}
