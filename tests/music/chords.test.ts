import { describe, it, expect } from 'vitest';
import { parseChord } from '../../src/music/chords';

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
  it('ignores the bass of slash chords', () => {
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
