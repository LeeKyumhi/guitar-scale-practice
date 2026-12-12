import { describe, it, expect } from 'vitest';
import labels from './btc-labels.json';
import { btcToSymbol, draftFromAnalysis, compressBars, estimateKey, type RawAnalysis } from '../../src/analysis/draft';
import { parseChord } from '../../src/music/chords';
import { parseProgression } from '../../src/music/progression';

const QUALITY_INTERVALS: Record<string, number[]> = {
  maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], min6: [0, 3, 7, 9], maj6: [0, 4, 7, 9],
  min7: [0, 3, 7, 10], minmaj7: [0, 3, 7, 11], maj7: [0, 4, 7, 11], '7': [0, 4, 7, 10], dim7: [0, 3, 6, 9],
  hdim7: [0, 3, 6, 10], sus2: [0, 2, 7], sus4: [0, 5, 7],
};
const PC: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

describe('btcToSymbol', () => {
  it('maps all 170 BTC labels to chords Fretline parses, with the right notes', () => {
    expect(labels).toHaveLength(170);
    for (const l of labels as string[]) {
      const sym = btcToSymbol(l);
      const c = parseChord(sym);
      if ('error' in c) throw new Error(l + ' -> ' + sym + ': ' + c.error);
      if (l === 'N' || l === 'X') {
        expect(c.rootPc).toBeNull();
        continue;
      }
      const [root, q = 'maj'] = l.split(':');
      const want = QUALITY_INTERVALS[q].map((i) => (PC[root] + i) % 12).sort((a, b) => a - b);
      expect([...c.pcs].sort((a, b) => a - b), l + ' -> ' + sym).toEqual(want);
      expect(c.rootPc).toBe(PC[root]);
    }
  });
  it('writes common chords the way guitarists do', () => {
    expect(btcToSymbol('A:min')).toBe('Am');
    expect(btcToSymbol('E:7')).toBe('E7');
    expect(btcToSymbol('G')).toBe('G');
    expect(btcToSymbol('B:hdim7')).toBe('Bm7b5');
    expect(btcToSymbol('N')).toBe('N.C.');
  });
});

describe('compressBars', () => {
  it('folds a repeating phrase into [..] xN', () => {
    expect(compressBars(['Am', 'G', 'F', 'E7', 'Am', 'G', 'F', 'E7', 'Am', 'G', 'F', 'E7'])).toBe('[Am | G | F | E7] x3');
  });
  it('keeps a non-repeating run as plain bars', () => {
    expect(compressBars(['C', 'Am', 'F', 'G'])).toBe('C | Am | F | G');
  });
  it('mixes plain and repeated parts', () => {
    expect(compressBars(['C', 'G', 'Am', 'G', 'Am', 'F'])).toBe('C | [G | Am] x2 | F');
  });
});

describe('estimateKey', () => {
  it('finds A minor for Am G F E7', () => {
    expect(estimateKey([['Am', 1], ['G', 1], ['F', 1], ['E7', 1]])).toEqual({ keyTonic: 9, keyMode: 'minor' });
  });
  it('finds C major for C F G C', () => {
    expect(estimateKey([['C', 2], ['F', 1], ['G', 1]])).toEqual({ keyTonic: 0, keyMode: 'major' });
  });
});

/** A steady track: bpm, first downbeat at t0, pickup beats before it, chords per bar. */
function synth(bpm: number, t0: number, bpb: 3 | 4, bars: string[][], opts: { jitter?: number; drift?: number; blip?: boolean; ghosts?: boolean; quantize?: boolean } = {}): RawAnalysis {
  const beat = 60 / bpm;
  const beats: number[] = [];
  const downbeats: number[] = [];
  for (let i = -2; i < bars.length * bpb; i++) {
    const drift = opts.drift ? opts.drift * Math.max(0, i) ** 2 : 0;
    const t = t0 + i * beat + drift + (opts.jitter ? ((i * 7919) % 11 - 5) / 5 * opts.jitter : 0);
    if (t < 0) continue;
    const q = opts.quantize ? Math.round(t * 50) / 50 : t;
    beats.push(q);
    if (i >= 0 && i % bpb === 0) downbeats.push(q);
    if (opts.ghosts && i > 0 && i % 13 === 0) beats.push(q + beat - 0.08);
  }
  const segments: [number, number, string][] = [[0, t0 + 0.03, 'N']];
  bars.forEach((chords, k) => {
    const bs = t0 + k * bpb * beat;
    const part = (bpb * beat) / chords.length;
    chords.forEach((c, j) => {
      const s = Math.max(bs + j * part + 0.03, segments[segments.length - 1][1]);
      segments.push([s, bs + (j + 1) * part + 0.03, c]);
    });
  });
  if (opts.blip) {
    const b = segments[2];
    segments.splice(2, 1, [b[0], b[0] + 0.5, b[2]], [b[0] + 0.5, b[0] + 0.7, 'B:sus2'], [b[0] + 0.7, b[1], b[2]]);
  }
  return { beats, downbeats, segments, duration: segments[segments.length - 1][1] + 1 };
}

const AM = [['A:min'], ['G'], ['F'], ['E:7']];

describe('draftFromAnalysis', () => {
  it('recovers tempo, first downbeat, meter, chords and key from a steady 4/4 track', () => {
    const d = draftFromAnalysis(synth(100, 2, 4, [...AM, ...AM, ...AM, ...AM], { jitter: 0.008, blip: true }));
    expect(d.bpm).toBeCloseTo(100, 0);
    expect(Math.abs(d.t0 - 2)).toBeLessThan(0.02);
    expect(d.beatsPerBar).toBe(4);
    expect(d.progressionText).toBe('[Am | G | F | E7] x4');
    expect(d.keyTonic).toBe(9);
    expect(d.keyMode).toBe('minor');
    expect(d.drifting).toBe(false);
    expect('bars' in parseProgression(d.progressionText, d.beatsPerBar)).toBe(true);
  });
  it('detects 3/4', () => {
    const d = draftFromAnalysis(synth(120, 1, 3, [['C'], ['F'], ['G'], ['C'], ['C'], ['F'], ['G'], ['C']]));
    expect(d.beatsPerBar).toBe(3);
    expect(d.progressionText).toBe('[C | F | G | C] x2');
  });
  it('writes two chords in a bar only when each half is clearly one chord', () => {
    const d = draftFromAnalysis(synth(90, 1.5, 4, [['A:min', 'G'], ['F'], ['A:min', 'G'], ['F'], ['C'], ['C']]));
    expect(d.progressionText).toBe('[Am G | F] x2 | [C] x2');
  });
  it('skips silent bars at the start and moves the first beat to the first chord', () => {
    const d = draftFromAnalysis(synth(100, 2, 4, [['N'], ['N'], ...AM]));
    expect(Math.abs(d.t0 - (2 + 2 * 2.4))).toBeLessThan(0.02);
    expect(d.progressionText).toBe('Am | G | F | E7');
  });
  it('stays on tempo over a long song despite ghost beats and 20 ms frame quantization (beat_this output)', () => {
    const long = Array.from({ length: 24 }, () => AM).flat();
    const d = draftFromAnalysis(synth(113.6, 1.36, 4, long, { ghosts: true, quantize: true }));
    expect(Math.abs(d.bpm - 113.6)).toBeLessThan(0.05);
    expect(Math.abs(d.t0 - 1.36)).toBeLessThan(0.02);
    expect(d.drifting).toBe(false);
    expect(d.progressionText).toBe('[Am | G | F | E7] x24');
  });
  it('flags a drifting tempo', () => {
    const d = draftFromAnalysis(synth(100, 2, 4, [...AM, ...AM, ...AM, ...AM], { drift: 0.0004 }));
    expect(d.drifting).toBe(true);
  });
  it('fails clearly when there are too few beats', () => {
    expect(() => draftFromAnalysis({ beats: [1, 2], downbeats: [1], segments: [[0, 3, 'C']], duration: 3 })).toThrow();
  });
});
