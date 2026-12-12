import { describe, it, expect } from 'vitest';
import { activeView, nearestPattern } from '../../src/music/activeScale';
import { parseChord, type ChordInfo } from '../../src/music/chords';
import { getPosition, type Position } from '../../src/music/positions';

const chord = (s: string): ChordInfo => {
  const r = parseChord(s);
  if ('error' in r) throw new Error(r.error);
  return r;
};
const cellsOf = (p: Position | null) => (p ? p.cells.map((c) => c.string + ':' + c.fret).sort() : []);
const center = (p: Position) => (p.minFret + p.maxFret) / 2;
const base = { keyTonic: 9, keyMode: 'minor' as const, scale: 'minorPentatonic' as const, position: 1 as const, follow: 'mode' as const, chordScales: {}, current: null };

describe('activeView', () => {
  it('without a chord (or follow = key) shows the key scale at the chosen position', () => {
    const v = activeView(base);
    expect(v).toMatchObject({ root: 9, scale: 'minorPentatonic', source: 'key' });
    expect(cellsOf(v.pattern)).toEqual(cellsOf(getPosition(9, 'minorPentatonic', 1)));
    expect(activeView({ ...base, follow: 'key', current: chord('E7') })).toMatchObject({ root: 9, scale: 'minorPentatonic', source: 'key' });
  });
  it('mode follow: diatonic chords in A minor keep exactly the same cells (only the root changes)', () => {
    const ref = cellsOf(activeView({ ...base, current: chord('Am') }).pattern);
    expect(ref.length).toBeGreaterThan(12);
    for (const s of ['Dm', 'G', 'C', 'F', 'Em', 'Bm7b5', 'Am7', 'Dm7']) {
      const v = activeView({ ...base, current: chord(s) });
      expect(cellsOf(v.pattern), s).toEqual(ref);
      expect(v.source).toBe('auto');
    }
    expect(activeView({ ...base, current: chord('Dm') })).toMatchObject({ root: 2, scale: 'dorian' });
  });
  it('mode follow: E7 switches to E phrygian dominant near the same frets', () => {
    const v = activeView({ ...base, current: chord('E7') });
    expect(v).toMatchObject({ root: 4, scale: 'phrygianDominant', source: 'auto' });
    expect(Math.abs(center(v.pattern!) - center(getPosition(9, 'minorPentatonic', 1)))).toBeLessThanOrEqual(2);
  });
  it('anchored high on the neck, a chord change does not drop an octave', () => {
    const v = activeView({ ...base, position: 3, follow: 'penta', current: chord('Dm') });
    expect(v).toMatchObject({ root: 2, scale: 'minorPentatonic' });
    expect(v.pattern!.minFret).toBeGreaterThanOrEqual(7);
  });
  it('position 0 (전체) shows the chord scale without a box', () => {
    const v = activeView({ ...base, position: 0, current: chord('E7') });
    expect(v).toMatchObject({ root: 4, scale: 'phrygianDominant', pattern: null });
  });
  it('a per-chord choice beats the automatic rule', () => {
    const v = activeView({ ...base, chordScales: { E7: { root: 9, scale: 'harmonicMinor' } }, current: chord('E7') });
    expect(v).toMatchObject({ root: 9, scale: 'harmonicMinor', source: 'custom' });
  });
  it('N.C. keeps the key scale', () => {
    expect(activeView({ ...base, current: chord('N.C.') })).toMatchObject({ root: 9, scale: 'minorPentatonic', source: 'key' });
  });
});

describe('activeView with 3 notes per string', () => {
  it('keeps the same 3NPS cells across diatonic chords and uses the chosen pattern for the key', () => {
    const b = { ...base, scale: 'naturalMinor' as const, system: '3nps' as const, position: 6 as const };
    const key = activeView(b);
    expect(key.pattern!.cells).toHaveLength(18);
    const ref = cellsOf(activeView({ ...b, current: chord('Am') }).pattern);
    expect(ref).toEqual(cellsOf(key.pattern));
    for (const s of ['Dm', 'G', 'C', 'F', 'Em']) expect(cellsOf(activeView({ ...b, current: chord(s) }).pattern), s).toEqual(ref);
  });
  it('with a pentatonic key scale on 3NPS, diatonic chords still keep the same cells', () => {
    for (const [tonic, km, scale] of [[9, 'minor', 'minorPentatonic'], [9, 'minor', 'blues'], [0, 'major', 'majorPentatonic']] as const) {
      for (const position of [1, 2, 3, 4, 5] as const) {
        const b = { ...base, keyTonic: tonic, keyMode: km, scale, system: '3nps' as const, position };
        const names = km === 'minor' ? ['Am', 'Dm', 'G', 'C', 'F', 'Em', 'Bm7b5'] : ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bm7b5'];
        const ref = cellsOf(activeView({ ...b, current: chord(names[0]) }).pattern);
        for (const s of names) expect(cellsOf(activeView({ ...b, current: chord(s) }).pattern), scale + ' ' + position + ' ' + s).toEqual(ref);
      }
    }
  });
  it('a position beyond 5 falls back inside the range for 5-position scales', () => {
    expect(activeView({ ...base, position: 7 as const, system: '3nps' as const }).pattern).toEqual(getPosition(9, 'minorPentatonic', 5));
  });
});

describe('nearestPattern', () => {
  it('picks the shape whose centre is closest to the anchor, trying the octave above too', () => {
    const p = nearestPattern(9, 'minorPentatonic', 17.5);
    expect(cellsOf(p)).toEqual(cellsOf({ ...getPosition(9, 'minorPentatonic', 1), cells: getPosition(9, 'minorPentatonic', 1).cells.map((c) => ({ ...c, fret: c.fret + 12 })) }));
    expect(p.minFret).toBe(17);
  });
  it('breaks ties by neck location (lower frets win), not by position number', () => {
    expect(cellsOf(nearestPattern(9, 'minorPentatonic', 6.5))).toEqual(cellsOf(getPosition(9, 'minorPentatonic', 1)));
    const a = nearestPattern(9, 'naturalMinor', 6.5, '3nps');
    const d = nearestPattern(2, 'dorian', 6.5, '3nps');
    expect(cellsOf(d)).toEqual(cellsOf(a));
  });
});
