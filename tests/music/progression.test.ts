import { describe, it, expect } from 'vitest';
import { parseProgression } from '../../src/music/progression';

const ok = (text: string, bpb: 3 | 4 = 4) => {
  const r = parseProgression(text, bpb);
  if ('errors' in r) throw new Error(r.errors.join(', '));
  return r.bars;
};
const errs = (text: string) => {
  const r = parseProgression(text, 4);
  return 'errors' in r ? r.errors : [];
};

describe('parseProgression', () => {
  it('splits bars on |', () => {
    const bars = ok('Am | G | F | G');
    expect(bars).toHaveLength(4);
    expect(bars.map((b) => b.slots[0].chord.symbol)).toEqual(['Am', 'G', 'F', 'G']);
    for (const b of bars) expect(b.slots).toEqual([expect.objectContaining({ startBeat: 0, beats: 4 })]);
  });
  it('expands repeats and splits multi-chord bars', () => {
    const bars = ok('[Am | G] x2 | F G');
    expect(bars).toHaveLength(5);
    expect(bars.map((b) => b.slots.map((s) => s.chord.symbol).join(' '))).toEqual(['Am', 'G', 'Am', 'G', 'F G']);
    expect(bars[4].slots.map((s) => [s.startBeat, s.beats])).toEqual([[0, 2], [2, 2]]);
  });
  it('splits evenly in 3/4', () => {
    const bars = ok('C G Am', 3);
    expect(bars[0].slots.map((s) => [s.startBeat, s.beats])).toEqual([[0, 1], [1, 1], [2, 1]]);
  });
  it('treats newlines as bar lines', () => {
    expect(ok('Am | G\nF | G')).toHaveLength(4);
  });
  it('rejects bad input with reasons', () => {
    expect(errs('').length).toBeGreaterThan(0);
    expect(errs('Am || G').length).toBeGreaterThan(0);
    expect(errs('[Am | G x2').length).toBeGreaterThan(0);
    expect(errs('[Am] x0').length).toBeGreaterThan(0);
    expect(errs('[Am] x65').length).toBeGreaterThan(0);
    expect(errs('[Am] x64').length).toBe(0);
    const e = errs('Am | Xyz');
    expect(e.length).toBeGreaterThan(0);
    expect(e.join(' ')).toContain('Xyz');
  });
});
