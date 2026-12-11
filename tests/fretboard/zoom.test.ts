import { describe, it, expect } from 'vitest';
import { zoomRange } from '../../src/fretboard/zoom';

describe('zoomRange', () => {
  it('frames the position with a little room on both sides', () => {
    expect(zoomRange({ cells: [], minFret: 5, maxFret: 8 })).toEqual({ start: 3, end: 11 });
  });
  it('stays on the neck at the nut and at the top', () => {
    expect(zoomRange({ cells: [], minFret: 0, maxFret: 3 })).toEqual({ start: 0, end: 8 });
    expect(zoomRange({ cells: [], minFret: 19, maxFret: 22 })).toEqual({ start: 14, end: 22 });
  });
  it('shows the whole neck when no position is chosen', () => {
    expect(zoomRange(null)).toEqual({ start: 0, end: 22 });
  });
});
