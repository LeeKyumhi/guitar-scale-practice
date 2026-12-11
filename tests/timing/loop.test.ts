import { describe, it, expect } from 'vitest';
import { loopRange, cycleLoopAt, shouldWrap } from '../../src/timing/loop';
import type { Sync } from '../../src/timing/timeline';

const sync: Sync = { bpm: 90, t0: 2.0, beatsPerBar: 4 };

describe('loop', () => {
  it('turns a bar selection into media times', () => {
    const r = loopRange({ startBar: 1, endBar: 2 }, sync);
    expect(r.start).toBeCloseTo(2 + 8 / 3);
    expect(r.end).toBeCloseTo(10.0);
  });
  it('picks the progression cycle around a bar', () => {
    expect(cycleLoopAt(5, 4)).toEqual({ startBar: 4, endBar: 7 });
    expect(cycleLoopAt(0, 4)).toEqual({ startBar: 0, endBar: 3 });
  });
  it('wraps at the loop end', () => {
    const r = loopRange({ startBar: 1, endBar: 2 }, sync);
    expect(shouldWrap(10.0, r)).toBe(true);
    expect(shouldWrap(9.99, r)).toBe(false);
  });
});
