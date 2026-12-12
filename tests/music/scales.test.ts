import { describe, it, expect } from 'vitest';
import { scalePcs, defaultScaleFor, pentatonicOf, SCALE_TYPES, SCALE_GROUPS, SCALE_LABELS, scaleIntervals } from '../../src/music/scales';

describe('scalePcs', () => {
  it('builds scales from the root in order', () => {
    expect(scalePcs(9, 'minorPentatonic')).toEqual([9, 0, 2, 4, 7]);
    expect(scalePcs(9, 'majorPentatonic')).toEqual([9, 11, 1, 4, 6]);
    expect(scalePcs(0, 'major')).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scalePcs(9, 'naturalMinor')).toEqual([9, 11, 0, 2, 4, 5, 7]);
  });
  it('knows blues, the modes and the minor family', () => {
    expect(scaleIntervals('blues')).toEqual([0, 3, 5, 6, 7, 10]);
    expect(scaleIntervals('dorian')).toEqual([0, 2, 3, 5, 7, 9, 10]);
    expect(scaleIntervals('phrygian')).toEqual([0, 1, 3, 5, 7, 8, 10]);
    expect(scaleIntervals('lydian')).toEqual([0, 2, 4, 6, 7, 9, 11]);
    expect(scaleIntervals('mixolydian')).toEqual([0, 2, 4, 5, 7, 9, 10]);
    expect(scaleIntervals('locrian')).toEqual([0, 1, 3, 5, 6, 8, 10]);
    expect(scaleIntervals('harmonicMinor')).toEqual([0, 2, 3, 5, 7, 8, 11]);
    expect(scaleIntervals('melodicMinor')).toEqual([0, 2, 3, 5, 7, 9, 11]);
    expect(scaleIntervals('phrygianDominant')).toEqual([0, 1, 4, 5, 7, 8, 10]);
  });
  it('lists 13 scales, each labelled and in exactly one group', () => {
    expect(SCALE_TYPES).toHaveLength(13);
    const grouped = SCALE_GROUPS.flatMap((g) => g.types);
    expect([...grouped].sort()).toEqual([...SCALE_TYPES].sort());
    for (const t of SCALE_TYPES) expect(SCALE_LABELS[t]).toBeTruthy();
  });
});

describe('defaults', () => {
  it('picks pentatonic matching the key mode', () => {
    expect(defaultScaleFor('minor')).toBe('minorPentatonic');
    expect(defaultScaleFor('major')).toBe('majorPentatonic');
  });
  it('maps 7-note scales to their pentatonic', () => {
    expect(pentatonicOf('major')).toBe('majorPentatonic');
    expect(pentatonicOf('naturalMinor')).toBe('minorPentatonic');
    expect(pentatonicOf('minorPentatonic')).toBe('minorPentatonic');
  });
});
