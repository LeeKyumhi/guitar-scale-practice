import { describe, it, expect } from 'vitest';
import { stringSpans, outlinePolygons, polygonPath } from '../../src/fretboard/outline';
import { getPosition, getPattern } from '../../src/music/positions';

const unit = { left: (f: number) => f, right: (f: number) => f + 1, top: (s: number) => s, bottom: (s: number) => s + 1 };

describe('stringSpans', () => {
  it('A minor pentatonic box 1: G·D·A strings stop at fret 7', () => {
    expect(stringSpans(getPosition(9, 'minorPentatonic', 1))).toEqual([
      { string: 0, from: 5, to: 8 }, { string: 1, from: 5, to: 8 }, { string: 2, from: 5, to: 7 },
      { string: 3, from: 5, to: 7 }, { string: 4, from: 5, to: 7 }, { string: 5, from: 5, to: 8 },
    ]);
  });
  it('3NPS shape: each span is the min/max of that string\'s cells', () => {
    const p = getPattern(9, 'naturalMinor', '3nps', 1);
    for (const sp of stringSpans(p)) {
      const frets = p.cells.filter((c) => c.string === sp.string).map((c) => c.fret);
      expect(sp.from).toBe(Math.min(...frets));
      expect(sp.to).toBe(Math.max(...frets));
    }
  });
});

describe('outlinePolygons', () => {
  it('box 1 becomes one stepped polygon without duplicate or collinear points', () => {
    expect(outlinePolygons(stringSpans(getPosition(9, 'minorPentatonic', 1)), unit)).toEqual([
      [[9, 0], [9, 2], [8, 2], [8, 5], [9, 5], [9, 6], [5, 6], [5, 0]],
    ]);
  });
  it('splits where neighbouring strings do not overlap', () => {
    expect(outlinePolygons([{ string: 0, from: 1, to: 3 }, { string: 1, from: 5, to: 7 }], unit)).toEqual([
      [[4, 0], [4, 1], [1, 1], [1, 0]],
      [[8, 1], [8, 2], [5, 2], [5, 1]],
    ]);
  });
  it('open-position shape starts at the open-string column', () => {
    const polys = outlinePolygons(stringSpans(getPosition(4, 'minorPentatonic', 1)), unit);
    expect(Math.min(...polys.flat().map(([x]) => x))).toBe(0);
  });
  it('polygonPath writes an SVG path', () => {
    expect(polygonPath([[1, 2], [3, 4], [5, 6]])).toBe('M1 2 L3 4 L5 6 Z');
  });
});
