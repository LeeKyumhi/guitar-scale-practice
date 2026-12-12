import { describe, it, expect } from 'vitest';
import { overrideRoots } from '../../src/music/chordScale';

describe('overrideRoots', () => {
  it('offers the chord root and the key tonic, plus a stored root that is neither', () => {
    expect(overrideRoots(4, 9)).toEqual([4, 9]);
    expect(overrideRoots(9, 9)).toEqual([9]);
    expect(overrideRoots(4, 9, { root: 2, scale: 'dorian' })).toEqual([4, 9, 2]);
    expect(overrideRoots(4, 9, { root: 9, scale: 'harmonicMinor' })).toEqual([4, 9]);
  });
});
