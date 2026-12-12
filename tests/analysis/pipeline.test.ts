import { describe, it, expect } from 'vitest';
import raw from './synth-raw.json';
import { draftFromAnalysis, type RawAnalysis } from '../../src/analysis/draft';

// Real BTC + beat_this output for docs/test-audio/am-g-f-e7-100bpm-2s.wav (analyzer/make_test_track.py):
// Am | G | F | E7 x4, 100 BPM, first downbeat at 2.000 s, 4/4.
describe('analyzer pipeline on a track with a known answer', () => {
  it('recovers the progression, tempo, first downbeat and key', () => {
    const d = draftFromAnalysis(raw as RawAnalysis);
    expect(d.progressionText).toBe('[Am | G | F | E7] x4');
    expect(d.bpm).toBeCloseTo(100, 0);
    expect(Math.abs(d.t0 - 2)).toBeLessThan(0.02);
    expect(d.beatsPerBar).toBe(4);
    expect({ k: d.keyTonic, m: d.keyMode }).toEqual({ k: 9, m: 'minor' });
    expect(d.drifting).toBe(false);
  });
});
