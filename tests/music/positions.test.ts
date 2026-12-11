import { describe, it, expect } from 'vitest';
import { getPosition, type Position } from '../../src/music/positions';
import { OPEN_MIDI, MAX_FRET } from '../../src/music/notes';
import { scalePcs, SCALE_TYPES, pentatonicOf, type ScaleType } from '../../src/music/scales';

const fretsByString = (pos: Position): number[][] =>
  [0, 1, 2, 3, 4, 5].map((s) => pos.cells.filter((c) => c.string === s).map((c) => c.fret).sort((a, b) => a - b));
const pcOf = (s: number, f: number) => (OPEN_MIDI[s] + f) % 12;
const key = (c: { string: number; fret: number }) => c.string + ':' + c.fret;

describe('pentatonic boxes', () => {
  it('A minor pentatonic position 1 is the 5th-fret box', () => {
    const p = getPosition(9, 'minorPentatonic', 1);
    expect(fretsByString(p)).toEqual([[5, 8], [5, 8], [5, 7], [5, 7], [5, 7], [5, 8]]);
    expect(p.minFret).toBe(5);
    expect(p.maxFret).toBe(8);
  });
  it('A minor pentatonic position 2', () => {
    expect(fretsByString(getPosition(9, 'minorPentatonic', 2))).toEqual([[8, 10], [8, 10], [7, 9], [7, 10], [7, 10], [8, 10]]);
  });
  it('E minor pentatonic position 1 uses open strings', () => {
    expect(fretsByString(getPosition(4, 'minorPentatonic', 1))).toEqual([[0, 3], [0, 3], [0, 2], [0, 2], [0, 2], [0, 3]]);
  });
  it('C major pentatonic position 1 equals A minor pentatonic position 2', () => {
    expect(fretsByString(getPosition(0, 'majorPentatonic', 1))).toEqual(fretsByString(getPosition(9, 'minorPentatonic', 2)));
  });
  it('A major pentatonic position 1 starts on A at fret 5 of the 6th string (parallel, not relative)', () => {
    const p = getPosition(9, 'majorPentatonic', 1);
    expect(fretsByString(p)[5][0]).toBe(5);
    const allowed = new Set([9, 11, 1, 4, 6]);
    for (const c of p.cells) expect(allowed.has(pcOf(c.string, c.fret))).toBe(true);
  });
});

describe('7-note CAGED positions', () => {
  it('A natural minor position 1', () => {
    expect(fretsByString(getPosition(9, 'naturalMinor', 1))).toEqual([[5, 7, 8], [5, 6, 8], [4, 5, 7], [5, 7], [5, 7, 8], [5, 7, 8]]);
  });
});

describe('all keys, scales and positions', () => {
  for (let root = 0; root < 12; root++) {
    for (const type of SCALE_TYPES as ScaleType[]) {
      for (const n of [1, 2, 3, 4, 5] as const) {
        it(`root ${root} ${type} position ${n} is well-formed`, () => {
          const p = getPosition(root, type, n);
          const strings = fretsByString(p);
          for (const c of p.cells) {
            expect(c.fret).toBeGreaterThanOrEqual(0);
            expect(c.fret).toBeLessThanOrEqual(MAX_FRET);
          }
          const pcs = new Set(scalePcs(root, type));
          for (const c of p.cells) expect(pcs.has(pcOf(c.string, c.fret))).toBe(true);
          if (type === 'minorPentatonic' || type === 'majorPentatonic') {
            for (const s of strings) expect(s.length).toBe(2);
          } else {
            const penta = getPosition(root, pentatonicOf(type), n);
            const mine = new Set(p.cells.map(key));
            for (const c of penta.cells) expect(mine.has(key(c))).toBe(true);
            expect(new Set(p.cells.map((c) => pcOf(c.string, c.fret))).size).toBe(7);
            for (const s of strings) expect(s[s.length - 1] - s[0]).toBeLessThanOrEqual(4);
          }
        });
      }
    }
  }
});
