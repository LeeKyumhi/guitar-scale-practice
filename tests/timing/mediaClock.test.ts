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
  it('softens small backwards corrections instead of jumping back', () => {
    const c = new MediaClock();
    c.sample(10, 1, true, 0);
    c.sample(10.49, 1, true, 500);
    const t = c.now(500);
    expect(t).toBeGreaterThan(10.49);
    expect(t).toBeLessThanOrEqual(10.5);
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
  it('stays within 20ms of true time when reports update in 250ms steps', () => {
    for (const step of [0.1, 0.25]) {
      const c = new MediaClock();
      let maxErr = 0;
      for (let frame = 0; frame < 600; frame++) {
        const nowMs = frame * (1000 / 60);
        const trueT = 5 + nowMs / 1000;
        const reported = 5 + Math.floor((trueT - 5) / step) * step;
        c.sample(reported, 1, true, nowMs);
        if (frame > 60) maxErr = Math.max(maxErr, Math.abs(c.now(nowMs) - trueT));
      }
      expect(maxErr).toBeLessThan(0.02);
    }
  });
  it('re-anchors when the rate changes mid-play', () => {
    const c = new MediaClock();
    c.sample(10, 1, true, 0);
    c.sample(10.5, 0.75, true, 500);
    expect(c.now(1500)).toBeCloseTo(11.25);
  });
  it('ignores stale pre-seek reports right after reset', () => {
    const c = new MediaClock();
    c.sample(17.9, 1, true, 0);
    c.reset(4, 100);
    c.sample(18.0, 1, true, 116);
    expect(c.now(116)).toBeCloseTo(4.016, 2);
  });
  it('does not run far ahead of a stalled report', () => {
    const c = new MediaClock();
    c.sample(10, 1, true, 0);
    for (let ms = 16; ms < 3000; ms += 16) c.sample(10, 1, true, ms);
    expect(c.now(3000)).toBeLessThan(10.6);
  });
});
