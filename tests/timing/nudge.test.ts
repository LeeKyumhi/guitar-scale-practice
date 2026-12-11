import { describe, it, expect } from 'vitest';
import { nudgeT0, clickForBeat } from '../../src/timing/nudge';

describe('nudgeT0', () => {
  it('shifts the first beat by milliseconds and never below zero', () => {
    expect(nudgeT0(2, 10)).toBeCloseTo(2.01);
    expect(nudgeT0(2, -50)).toBeCloseTo(1.95);
    expect(nudgeT0(0.005, -10)).toBe(0);
  });
  it('rounds to the millisecond', () => {
    expect(nudgeT0(1.0004, 10)).toBe(1.01);
  });
});

describe('clickForBeat', () => {
  it('clicks only when exactly one new beat starts, accenting bar starts', () => {
    expect(clickForBeat(3, 4, 4)).toEqual({ accent: true });
    expect(clickForBeat(4, 5, 4)).toEqual({ accent: false });
    expect(clickForBeat(4, 4, 4)).toBeNull();
    expect(clickForBeat(4, 9, 4)).toBeNull();
    expect(clickForBeat(null, 1, 4)).toBeNull();
    expect(clickForBeat(-2, -1, 4)).toBeNull();
  });
});
