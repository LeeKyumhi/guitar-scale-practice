import type { LoopSel } from '../song/types';
import { barStartTime, type Sync } from './timeline';

export type LoopTimes = { start: number; end: number };

export function loopRange(sel: LoopSel, sync: Sync): LoopTimes {
  return { start: barStartTime(sel.startBar, sync), end: barStartTime(sel.endBar + 1, sync) };
}

/** The pass of the progression that contains barAbs. */
export function cycleLoopAt(barAbs: number, barsLen: number): LoopSel {
  const startBar = Math.floor(barAbs / barsLen) * barsLen;
  return { startBar, endBar: startBar + barsLen - 1 };
}

/** When a loop is switched on while playing outside it, where to jump (null = stay). */
export function loopEntrySeek(t: number, range: LoopTimes): number | null {
  return t < range.start || t >= range.end ? range.start : null;
}

/** Keeps a loop inside the media: shift back one progression cycle, or clamp to the last full bar. */
export function fitLoopToDuration(sel: LoopSel, sync: Sync, duration: number, barsLen: number): LoopSel {
  if (!(duration > 0) || barStartTime(sel.endBar + 1, sync) <= duration) return sel;
  if (sel.startBar - barsLen >= 0) return { startBar: sel.startBar - barsLen, endBar: sel.endBar - barsLen };
  const barLen = barStartTime(1, sync) - barStartTime(0, sync);
  const lastFull = Math.floor((duration - sync.t0) / barLen) - 1;
  return { startBar: Math.min(sel.startBar, Math.max(0, lastFull)), endBar: Math.max(0, lastFull) };
}

export function shouldWrap(t: number, range: LoopTimes): boolean {
  return t >= range.end;
}
