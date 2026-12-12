import { describe, it, expect } from 'vitest';
import { parseChord, guideTones, sameChord } from '../../src/music/chords';

const pcs = (s: string) => {
  const r = parseChord(s);
  if ('error' in r) throw new Error(r.error);
  return [...r.pcs].sort((a, b) => a - b);
};

describe('parseChord', () => {
  it('parses common symbols to pitch classes', () => {
    expect(pcs('Am')).toEqual([0, 4, 9]);
    expect(pcs('E7')).toEqual([2, 4, 8, 11]);
    expect(pcs('Bm7b5')).toEqual([2, 5, 9, 11]);
    expect(pcs('Dm7')).toEqual([0, 2, 5, 9]);
    expect(pcs('F')).toEqual([0, 5, 9]);
  });
  it('reports the chord root', () => {
    const r = parseChord('Am');
    expect('error' in r ? null : r.rootPc).toBe(9);
  });
  it('adds a slash bass that is not a chord tone, and reports it', () => {
    const r = parseChord('F/G');
    if ('error' in r) throw new Error(r.error);
    expect(r.bass).toBe(7);
    expect([...r.pcs].sort((a, b) => a - b)).toEqual([0, 5, 9]); // the chord itself; the bass is reported apart
    const e = parseChord('C/E');
    if ('error' in e) throw new Error(e.error);
    expect(e.bass).toBe(4);
    expect([...e.pcs].sort((a, b) => a - b)).toEqual([0, 4, 7]);
  });
  it('a foreign bass makes a different chord for change detection; an inversion does not', () => {
    const p = (s: string) => { const r = parseChord(s); if ('error' in r) throw new Error(r.error); return r; };
    expect(sameChord(p('C'), p('C/Bb'))).toBe(false);
    expect(sameChord(p('C'), p('C/E'))).toBe(true);
  });
  it('keeps the chord notes of slash chords', () => {
    const r = parseChord('G/B');
    expect('error' in r ? null : r.rootPc).toBe(7);
    expect(pcs('G/B')).toEqual([2, 7, 11]);
  });
  it('accepts N.C.', () => {
    const r = parseChord('N.C.');
    expect('error' in r ? null : r.pcs).toEqual([]);
    expect('error' in r ? 'x' : r.rootPc).toBeNull();
  });
  it('rejects unknown symbols', () => {
    expect('error' in parseChord('Hm')).toBe(true);
  });
  it('rejects slash chords with an invalid or missing bass', () => {    expect('error' in parseChord('G/H')).toBe(true);
    expect('error' in parseChord('Am/')).toBe(true);
    expect('error' in parseChord('C/E')).toBe(false);
  });
});

describe('parseChord: 6/9 chords', () => {
  it('reads C6/9 as a sixth-added-ninth chord, not a slash chord', () => {
    const c = parseChord('C6/9');
    if ('error' in c) throw new Error(c.error);
    expect(c.rootPc).toBe(0);
    expect([...c.pcs].sort((a, b) => a - b)).toEqual([0, 2, 4, 7, 9]);
  });
  it('still rejects an invalid bass', () => {
    expect('error' in parseChord('G/H')).toBe(true);
    expect('error' in parseChord('Am/')).toBe(true);
  });
});

describe('guideTones', () => {
  const g = (s: string) => {
    const r = parseChord(s);
    if ('error' in r) throw new Error(r.error);
    return guideTones(r);
  };
  it('returns the third and the seventh (or sixth) of the chord', () => {
    expect(g('G7')).toEqual([11, 5]); // B, F
    expect(g('Am7')).toEqual([0, 7]); // C, G
    expect(g('Cmaj7')).toEqual([4, 11]); // E, B
    expect(g('C6')).toEqual([4, 9]); // E, A
    expect(g('Bm7b5')).toEqual([2, 9]); // D, A
  });
  it('triads give just the third; sus chords their suspended note', () => {
    expect(g('Am')).toEqual([0]);
    expect(g('E')).toEqual([8]);
    expect(g('Dsus4')).toEqual([7]);
    expect(g('Dsus2')).toEqual([4]);
    expect(g('E7#9')).toEqual([8, 2]); // the #9 is not the third
  });
  it('N.C. has none', () => {
    expect(g('N.C.')).toEqual([]);
  });
});
