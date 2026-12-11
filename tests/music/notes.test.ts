import { describe, it, expect } from 'vitest';
import { spellPc, degreeLabel } from '../../src/music/notes';

describe('spellPc', () => {
  it('uses flats in flat keys', () => {
    expect(spellPc(10, 5, 'major')).toBe('B♭');
    expect(spellPc(3, 0, 'minor')).toBe('E♭');
  });
  it('uses sharps in sharp keys', () => {
    expect(spellPc(1, 9, 'major')).toBe('C♯');
  });
  it('spells naturals plainly', () => {
    expect(spellPc(9, 9, 'minor')).toBe('A');
  });
});

describe('degreeLabel', () => {
  it('measures from the given root', () => {
    expect(degreeLabel(0, 9)).toBe('♭3');
    expect(degreeLabel(7, 9)).toBe('♭7');
    expect(degreeLabel(9, 9)).toBe('1');
  });
});
