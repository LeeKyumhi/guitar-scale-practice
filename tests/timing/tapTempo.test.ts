import { describe, it, expect } from 'vitest';
import { fitTaps } from '../../src/timing/tapTempo';

describe('fitTaps', () => {
  it('recovers tempo and first beat from exact taps', () => {
    const r = fitTaps([2.0, 2.6667, 3.3333, 4.0]);
    expect(r).not.toBeNull();
    expect(r!.bpm).toBeCloseTo(90, 1);
    expect(Math.abs(r!.t0 - 2.0)).toBeLessThan(0.005);
  });
  it('stays within 1 BPM with ±20ms jitter over 8 taps', () => {
    const jitter = [0.02, -0.015, 0.01, -0.02, 0.018, -0.01, 0.005, -0.02];
    const taps = jitter.map((j, i) => 2.0 + i * (60 / 120) + j);
    const r = fitTaps(taps)!;
    expect(Math.abs(r.bpm - 120)).toBeLessThan(1);
  });
  it('needs at least 4 taps', () => {
    expect(fitTaps([1, 1.5, 2])).toBeNull();
  });
});
