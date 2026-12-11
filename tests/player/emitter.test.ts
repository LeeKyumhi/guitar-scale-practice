import { describe, it, expect } from 'vitest';
import { Emitter } from '../../src/player/types';

describe('Emitter', () => {
  it('replays the last error to late subscribers', () => {
    const e = new Emitter();
    e.emit('error', 'embed-blocked');
    let got: unknown = null;
    e.on('error', (p) => (got = p));
    expect(got).toBe('embed-blocked');
  });
  it('does not replay state events', () => {
    const e = new Emitter();
    e.emit('state');
    let n = 0;
    e.on('state', () => n++);
    expect(n).toBe(0);
  });
});
