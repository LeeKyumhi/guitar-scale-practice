import { describe, it, expect } from 'vitest';
import { getPosition, neighbourPatterns, getPattern, positionCount, effectiveSystem, clampPosition, stepPosition, type Position } from '../../src/music/positions';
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
  it('A minor pentatonic positions 3–5 match the standard boxes (lowest instance on the neck)', () => {
    expect(fretsByString(getPosition(9, 'minorPentatonic', 3))).toEqual([[10, 12], [10, 13], [9, 12], [10, 12], [10, 12], [10, 12]]);
    expect(fretsByString(getPosition(9, 'minorPentatonic', 4))).toEqual([[0, 3], [1, 3], [0, 2], [0, 2], [0, 3], [0, 3]]);
    expect(fretsByString(getPosition(9, 'minorPentatonic', 5))).toEqual([[3, 5], [3, 5], [2, 5], [2, 5], [3, 5], [3, 5]]);
  });
  it('G major pentatonic position 1 sits at the 3rd fret', () => {
    expect(fretsByString(getPosition(7, 'majorPentatonic', 1))).toEqual([[3, 5], [3, 5], [2, 4], [2, 5], [2, 5], [3, 5]]);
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
    expect([p.minFret, p.maxFret]).toEqual([4, 7]);
  });
});

describe('7-note CAGED positions', () => {
  it('A natural minor position 1', () => {
    expect(fretsByString(getPosition(9, 'naturalMinor', 1))).toEqual([[5, 7, 8], [5, 6, 8], [4, 5, 7], [5, 7], [5, 7, 8], [5, 7, 8]]);
  });
});

describe('modes reuse the parent major positions', () => {
  it('D dorian 1 = C major 2, F lydian 1 = C major 3, G mixolydian 1 = C major 4, B locrian 1 = C major 5, E phrygian 1 = C major 3', () => {
    const same = (a: Position, b: Position) => expect([...a.cells.map(key)].sort()).toEqual([...b.cells.map(key)].sort());
    same(getPosition(2, 'dorian', 1), getPosition(0, 'major', 2));
    same(getPosition(5, 'lydian', 1), getPosition(0, 'major', 3));
    same(getPosition(7, 'mixolydian', 1), getPosition(0, 'major', 4));
    same(getPosition(11, 'locrian', 1), getPosition(0, 'major', 5));
    same(getPosition(4, 'phrygian', 1), getPosition(0, 'major', 3));
    same(getPosition(2, 'dorian', 5), getPosition(0, 'major', 1));
  });
});

describe('altered minor scales', () => {
  it('A harmonic minor position 1 raises the G on the B and D strings', () => {
    expect(fretsByString(getPosition(9, 'harmonicMinor', 1))).toEqual([[5, 7, 8], [5, 6, 9], [4, 5, 7], [6, 7], [5, 7, 8], [5, 7, 8]]);
  });
  it('E phrygian dominant uses the A harmonic minor shapes', () => {
    const hm = new Set([1, 2, 3, 4, 5].flatMap((n) => getPosition(9, 'harmonicMinor', n as 1).cells.map(key)));
    for (const n of [1, 2, 3, 4, 5] as const) for (const c of getPosition(4, 'phrygianDominant', n).cells) expect(hm.has(key(c))).toBe(true);
  });
  it('A blues position 1 is the minor pentatonic box plus the ♭5', () => {
    const p = getPosition(9, 'blues', 1);
    const mine = new Set(p.cells.map(key));
    for (const c of getPosition(9, 'minorPentatonic', 1).cells) expect(mine.has(key(c))).toBe(true);
    expect(p.cells.filter((c) => pcOf(c.string, c.fret) === 3).length).toBeGreaterThanOrEqual(1);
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
          expect(new Set(p.cells.map((c) => pcOf(c.string, c.fret))).size).toBe(pcs.size);
          expect(new Set(p.cells.map(key)).size).toBe(p.cells.length);
          if (type === 'minorPentatonic' || type === 'majorPentatonic') {
            for (const s of strings) expect(s.length).toBe(2);
          } else {
            for (const s of strings) expect(s[s.length - 1] - s[0]).toBeLessThanOrEqual(4);
          }
          if (type === 'major' || type === 'naturalMinor' || type === 'blues') {
            const penta = getPosition(root, pentatonicOf(type), n);
            const mine = new Set(p.cells.map(key));
            for (const c of penta.cells) expect(mine.has(key(c))).toBe(true);
          }
        });
      }
    }
  }
});

describe('neighbourPatterns', () => {
  it('returns the shapes just below and just above on the neck', () => {
    const key = (p: Position) => p.minFret + '-' + p.maxFret;
    expect(neighbourPatterns(9, 'minorPentatonic', 'box', getPosition(9, 'minorPentatonic', 1)).map(key)).toEqual([key(getPosition(9, 'minorPentatonic', 5)), key(getPosition(9, 'minorPentatonic', 2))]);
    expect(neighbourPatterns(9, 'naturalMinor', '3nps', getPattern(9, 'naturalMinor', '3nps', 3))).toHaveLength(2);
    expect(neighbourPatterns(9, 'minorPentatonic', 'box', null)).toEqual([]);
  });
});

describe('3 notes per string', () => {
  it('A natural minor pattern 1 starts on A at fret 5 with three notes on every string', () => {
    expect(fretsByString(getPattern(9, 'naturalMinor', '3nps', 1))).toEqual([[7, 8, 10], [6, 8, 10], [5, 7, 9], [5, 7, 9], [5, 7, 8], [5, 7, 8]]);
  });
  it('every 7-note scale has 7 patterns, ascending, 18 notes, all on the neck', () => {
    for (let root = 0; root < 12; root++) {
      for (const type of SCALE_TYPES.filter((t) => scalePcs(0, t).length === 7)) {
        expect(positionCount('3nps', type)).toBe(7);
        for (let n = 1; n <= 7; n++) {
          const p = getPattern(root, type, '3nps', n as 1);
          expect(p.cells).toHaveLength(18);
          const midis = [...p.cells].sort((a, b) => b.string - a.string || a.fret - b.fret).map((c) => OPEN_MIDI[c.string] + c.fret);
          for (let i = 1; i < midis.length; i++) expect(midis[i]).toBeGreaterThan(midis[i - 1]);
          const pcs = new Set(scalePcs(root, type));
          for (const c of p.cells) {
            expect(pcs.has(pcOf(c.string, c.fret))).toBe(true);
            expect(c.fret).toBeGreaterThanOrEqual(0);
            expect(c.fret).toBeLessThanOrEqual(MAX_FRET);
          }
          expect(pcOf(5, Math.min(...p.cells.filter((c) => c.string === 5).map((c) => c.fret)))).toBe(scalePcs(root, type)[n - 1]);
        }
      }
    }
  });
  it('pentatonic and blues fall back to the 5 box positions', () => {
    expect(effectiveSystem('3nps', 'minorPentatonic')).toBe('box');
    expect(effectiveSystem('3nps', 'blues')).toBe('box');
    expect(positionCount('3nps', 'blues')).toBe(5);
    expect(getPattern(9, 'minorPentatonic', '3nps', 1)).toEqual(getPosition(9, 'minorPentatonic', 1));
    expect(positionCount('box', 'major')).toBe(5);
  });
  it('clamps and steps positions within the available count (0 = whole neck)', () => {
    expect(clampPosition(7, 5)).toBe(5);
    expect(clampPosition(0, 5)).toBe(0);
    expect(clampPosition(3, 7)).toBe(3);
    expect(stepPosition(5, 1, 5)).toBe(0);
    expect(stepPosition(0, 1, 7)).toBe(1);
    expect(stepPosition(0, -1, 7)).toBe(7);
    expect(stepPosition(7, 1, 7)).toBe(0);
  });
});
