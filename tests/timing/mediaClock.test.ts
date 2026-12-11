import { describe, it, expect } from 'vitest';
import { MediaClock } from '../../src/timing/mediaClock';

describe('MediaClock', () => {
  it('interpolates forward while playing', () => {
    const c = new MediaClock();
    c.sample(10, 1, true, 0);
    expect(c.now(500)).toBeCloseTo(10.5);
  });
  it('scales interpolation by playback rate', () => {
    const c = new MediaClock();
    c.sample(10, 0.75, true, 0);
    expect(c.now(1000)).toBeCloseTo(10.75);
  });
  it('ignores tiny backwards jitter from coarse reports', () => {
    const c = new MediaClock();
    c.sample(10, 1, true, 0);
    c.sample(10.49, 1, true, 500);
    expect(c.now(500)).toBeCloseTo(10.5);
  });
  it('re-anchors on a real jump (seek or loop)', () => {
    const c = new MediaClock();
    c.sample(10, 1, true, 0);
    c.sample(30, 1, true, 500);
    expect(c.now(500)).toBeCloseTo(30);
    c.sample(4, 1, true, 600);
    expect(c.now(600)).toBeCloseTo(4);
  });
  it('holds still when paused', () => {
    const c = new MediaClock();
    c.sample(10, 1, false, 0);
    expect(c.now(2000)).toBeCloseTo(10);
  });
  it('reset sets an exact anchor', () => {
    const c = new MediaClock();
    c.sample(10, 1, true, 0);
    c.reset(3, 100);
    expect(c.now(100)).toBeCloseTo(3);
  });
});
