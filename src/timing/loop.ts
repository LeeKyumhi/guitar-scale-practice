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

export function shouldWrap(t: number, range: LoopTimes): boolean {
  return t >= range.end;
}
