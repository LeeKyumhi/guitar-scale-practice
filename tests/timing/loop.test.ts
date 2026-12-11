import { describe, it, expect } from 'vitest';
import { loopRange, cycleLoopAt, shouldWrap, loopEntrySeek, fitLoopToDuration } from '../../src/timing/loop';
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
  it('jumps into the loop when it is switched on from outside', () => {
    const r = loopRange({ startBar: 1, endBar: 2 }, sync);
    expect(loopEntrySeek(20, r)).toBeCloseTo(r.start);
    expect(loopEntrySeek(1, r)).toBeCloseTo(r.start);
    expect(loopEntrySeek(6, r)).toBeNull();
  });
  it('pulls a cycle loop that runs past the end of the media back by one cycle', () => {
    // bars are 8/3 s; 60 s media → last full bar index 20; a cycle at 20..23 overflows
    expect(fitLoopToDuration({ startBar: 20, endBar: 23 }, sync, 60, 4)).toEqual({ startBar: 16, endBar: 19 });
    expect(fitLoopToDuration({ startBar: 4, endBar: 7 }, sync, 60, 4)).toEqual({ startBar: 4, endBar: 7 });
    expect(fitLoopToDuration({ startBar: 4, endBar: 7 }, sync, 0, 4)).toEqual({ startBar: 4, endBar: 7 });
  });
  it('wraps at the loop end', () => {
    const r = loopRange({ startBar: 1, endBar: 2 }, sync);
    expect(shouldWrap(10.0, r)).toBe(true);
    expect(shouldWrap(9.99, r)).toBe(false);
  });
});
