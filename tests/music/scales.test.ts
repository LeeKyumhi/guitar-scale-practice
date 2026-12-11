import { describe, it, expect } from 'vitest';
import { scalePcs, defaultScaleFor, pentatonicOf } from '../../src/music/scales';

describe('scalePcs', () => {
  it('builds scales from the root in order', () => {
    expect(scalePcs(9, 'minorPentatonic')).toEqual([9, 0, 2, 4, 7]);
    expect(scalePcs(9, 'majorPentatonic')).toEqual([9, 11, 1, 4, 6]);
    expect(scalePcs(0, 'major')).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scalePcs(9, 'naturalMinor')).toEqual([9, 11, 0, 2, 4, 5, 7]);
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
