import { describe, it, expect } from 'vitest';
import { isTapKey } from '../../src/timing/tapTempo';

describe('isTapKey', () => {
  it('counts a fresh Space press', () => {
    expect(isTapKey({ key: ' ', repeat: false })).toBe(true);
  });
  it('ignores auto-repeat from a held key and other keys', () => {
    expect(isTapKey({ key: ' ', repeat: true })).toBe(false);
    expect(isTapKey({ key: 'a', repeat: false })).toBe(false);
  });
});
