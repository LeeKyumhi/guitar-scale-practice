import { MAX_FRET } from '../music/notes';
import type { Position } from '../music/positions';

export type FretRange = { start: number; end: number };

const MIN_WIDTH = 9; // frets shown (inclusive count) when zoomed

/** Frets to draw when zoomed in on a position: 2 below, 3 above, at least MIN_WIDTH wide, kept on the neck. */
export function zoomRange(pos: Position | null): FretRange {
  if (!pos) return { start: 0, end: MAX_FRET };
  let start = Math.max(0, pos.minFret - 2);
  let end = Math.min(MAX_FRET, pos.maxFret + 3);
  while (end - start + 1 < MIN_WIDTH) {
    if (end < MAX_FRET) end++;
    else if (start > 0) start--;
    else break;
  }
  return { start, end };
}
