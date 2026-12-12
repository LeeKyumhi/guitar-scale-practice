import { describe, it, expect } from 'vitest';
import { timelineAt, barStartTime, beatIndexAt, chordAfter, type Sync } from '../../src/timing/timeline';
import { parseProgression, type Bar } from '../../src/music/progression';

const sync: Sync = { bpm: 90, t0: 2.0, beatsPerBar: 4 };
const bars = (t: string): Bar[] => {
  const r = parseProgression(t, 4);
  if ('errors' in r) throw new Error(r.errors.join());
  return r.bars;
};
const prog = bars('Am | G | F | G');
const BAR = 60 / 90 * 4;

describe('barStartTime', () => {
  it('computes bar start from t0 and tempo', () => {
    expect(barStartTime(0, sync)).toBeCloseTo(2.0);
    expect(barStartTime(1, sync)).toBeCloseTo(2 + BAR);
  });
});

describe('beatIndexAt', () => {
  it('counts beats from t0, negative in the intro', () => {
    expect(beatIndexAt(2.0, sync)).toBe(0);
    expect(beatIndexAt(2.0 + 60 / 90 - 0.001, sync)).toBe(0);
    expect(beatIndexAt(2.0 + 60 / 90, sync)).toBe(1);
    expect(beatIndexAt(1.9, sync)).toBe(-1);
  });
});

describe('timelineAt', () => {
  it('starts the first chord at t0 with the next different chord known', () => {
    const s = timelineAt(2.0, prog, sync);
    if (s.phase !== 'playing') throw new Error('expected playing');
    expect(s.barAbs).toBe(0);
    expect(s.current.symbol).toBe('Am');
    expect(s.next?.symbol).toBe('G');
    expect(s.showNext).toBe(false);
  });
  it('shows the next chord from one beat before the change', () => {
    const at = (t: number) => timelineAt(t, prog, sync);
    const a = at(4.0);
    const b = at(3.9);
    expect(a.phase === 'playing' && a.showNext).toBe(true);
    expect(b.phase === 'playing' && b.showNext).toBe(false);
  });
  it('switches chord at the bar line', () => {
    const s = timelineAt(2 + BAR + 0.001, prog, sync);
    if (s.phase !== 'playing') throw new Error();
    expect(s.barAbs).toBe(1);
    expect(s.current.symbol).toBe('G');
  });
  it('reports intro before t0 with beats remaining and the first chord as next', () => {
    const s = timelineAt(1.0, prog, sync);
    expect(s).toMatchObject({ phase: 'intro', beatsUntilStart: 2 });
    expect(s.next?.symbol).toBe('Am');
  });
  it('repeats the progression forever', () => {
    const s = timelineAt(2 + 4 * BAR + 0.01, prog, sync);
    if (s.phase !== 'playing') throw new Error();
    expect(s.barAbs).toBe(4);
    expect(s.barInProg).toBe(0);
    expect(s.current.symbol).toBe('Am');
  });
  it('skips repeated identical chords when finding next', () => {
    const s = timelineAt(2.0, bars('Am | Am | G'), sync);
    expect(s.phase === 'playing' && s.next?.symbol).toBe('G');
  });
  it('has no next chord when the progression is one chord', () => {
    const s = timelineAt(2.0, bars('Am'), sync);
    expect(s.phase === 'playing' && s.next).toBeNull();
  });
  it('handles N.C. bars', () => {
    const s = timelineAt(2.0, bars('N.C. | Am'), sync);
    if (s.phase !== 'playing') throw new Error();
    expect(s.current.pcs).toEqual([]);
    expect(s.next?.symbol).toBe('Am');
  });
  it('handles chord changes inside a bar', () => {
    const p = bars('F G');
    const beat = 60 / 90;
    const s = timelineAt(2.0 + beat * 1.0, p, sync);
    expect(s.phase === 'playing' && s.showNext).toBe(true);
    const s2 = timelineAt(2.0 + beat * 2.01, p, sync);
    expect(s2.phase === 'playing' && s2.current.symbol).toBe('G');
    expect(s2.phase === 'playing' && s2.next?.symbol).toBe('F');
  });
  it('reports beat position inside the bar', () => {
    const s = timelineAt(2.0 + (60 / 90) * 2.5, prog, sync);
    if (s.phase !== 'playing') throw new Error();
    expect(s.beatInBar).toBeCloseTo(2.5);
    expect(s.progressInBar).toBeCloseTo(2.5 / 4);
  });
});

describe('chordAfter', () => {
  const p = bars('Am | Dm G | E7');
  it('is the next slot, wrapping the progression', () => {
    expect(chordAfter(p, 0, 0).symbol).toBe('Dm');
    expect(chordAfter(p, 1, 0).symbol).toBe('G');
    expect(chordAfter(p, 2, 0).symbol).toBe('Am');
  });
  it('wraps to the loop start at the loop end', () => {
    expect(chordAfter(p, 1, 1, { startBar: 0, endBar: 1 }).symbol).toBe('Am');
    expect(chordAfter(p, 4, 1, { startBar: 3, endBar: 4 }).symbol).toBe('Am'); // bars 3–4 = Am | Dm G
  });
});

describe('loop-aware next chord', () => {
  const BEAT = 60 / 90;
  const p = bars('Am | Dm | G | E7');
  const loop = { startBar: 1, endBar: 2 };
  const at = (beat: number) => {
    const s = timelineAt(2 + beat * BEAT, p, sync, loop);
    if (s.phase !== 'playing') throw new Error('not playing');
    return s;
  };
  it('at the end of the loop the next chord is the loop start', () => {
    const s = at(8 + 2.5); // bar 3 (G), last bar of the loop
    expect(s.next?.symbol).toBe('Dm');
    expect(s.beatsUntilNext).toBe(2);
    expect(s.targetsDue).toBe(true);
  });
  it('inside the loop nothing changes', () => {
    expect(at(4 + 1).next?.symbol).toBe('G');
  });
  it('a loop over one chord has no next chord', () => {
    const s = timelineAt(2 + 5 * BEAT, p, sync, { startBar: 1, endBar: 1 });
    if (s.phase !== 'playing') throw new Error('not playing');
    expect(s.next).toBeNull();
  });
});

describe('targetsDue', () => {
  const BEAT = 60 / 90;
  const due = (p: Bar[], beat: number, s: Sync = sync) => {
    const st = timelineAt(s.t0 + beat * BEAT, p, s);
    if (st.phase !== 'playing') throw new Error('not playing');
    return st.targetsDue;
  };
  it('4-beat chords: the last 2 beats', () => {
    const p = bars('Am | G');
    expect(due(p, 1.5)).toBe(false);
    expect(due(p, 2.5)).toBe(true);
  });
  it('2-beat chords: only the last beat', () => {
    const p = bars('F G | Am');
    expect(due(p, 0.5)).toBe(false);
    expect(due(p, 1.5)).toBe(true);
  });
  it('3/4, one chord per bar: only the last beat', () => {
    const s3: Sync = { ...sync, beatsPerBar: 3 };
    const r = parseProgression('Am | G', 3);
    if ('errors' in r) throw new Error(r.errors.join());
    const p = r.bars;
    expect(due(p, 1.5, s3)).toBe(false);
    expect(due(p, 2.5, s3)).toBe(true);
  });
  it('never when the chord never changes', () => {
    expect(due(bars('Am | Am'), 3.5)).toBe(false);
  });
});

describe('beatsUntilNext', () => {
  const BEAT = 60 / 90;
  it('counts whole beats left before the next different chord (ceil), across repeated chords', () => {
    const p = bars('Am | Am | G');
    const at = (beat: number) => {
      const s = timelineAt(2 + beat * BEAT, p, sync);
      if (s.phase !== 'playing') throw new Error('not playing');
      return s.beatsUntilNext;
    };
    expect(at(0)).toBe(8);
    expect(at(0.5)).toBe(8);
    expect(at(1)).toBe(7);
    expect(at(7.2)).toBe(1);
    expect(at(8)).toBe(4); // on G: Am comes back after the cycle
  });
  it('is null when the progression never changes chord', () => {
    const s = timelineAt(3, bars('Am | Am'), sync);
    if (s.phase !== 'playing') throw new Error('not playing');
    expect(s.beatsUntilNext).toBeNull();
  });
});
