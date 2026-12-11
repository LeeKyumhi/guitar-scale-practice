import { describe, it, expect } from 'vitest';
import { parseYouTubeId } from '../../src/player/youtubeId';

describe('parseYouTubeId', () => {
  it('extracts ids from common link shapes', () => {
    for (const u of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://m.youtube.com/watch?list=PL1&v=dQw4w9WgXcQ',
      '  dQw4w9WgXcQ ',
    ]) expect(parseYouTubeId(u)).toBe('dQw4w9WgXcQ');
  });
  it('returns null for other urls', () => {
    expect(parseYouTubeId('https://example.com')).toBeNull();
    expect(parseYouTubeId('')).toBeNull();
  });
});
