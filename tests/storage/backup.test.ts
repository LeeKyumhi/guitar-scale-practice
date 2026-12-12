import { describe, it, expect } from 'vitest';
import { packLibrary, unpackLibrary, BACKUP_VERSION } from '../../src/storage/backup';
import type { Song } from '../../src/song/types';

const song = (id: string, kind: 'youtube' | 'file'): Song => ({
  id, title: 'T' + id,
  source: kind === 'youtube' ? { kind, videoId: 'dQw4w9WgXcQ' } : { kind, blobKey: 'b-' + id, fileName: 'x.mp3' },
  keyTonic: 9, keyMode: 'minor', defaultScale: 'minorPentatonic', beatsPerBar: 4,
  progressionText: 'Am | G', bpm: 90, t0: 2, createdAt: 1, updatedAt: 2,
});

describe('library backup', () => {
  it('round-trips songs and audio files', async () => {
    const blobs = new Map([['b-2', new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'audio/mpeg' })]]);
    const json = await packLibrary([song('1', 'youtube'), song('2', 'file')], (k) => Promise.resolve(blobs.get(k)));
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(BACKUP_VERSION);
    const out = unpackLibrary(json);
    if ('error' in out) throw new Error(out.error);
    expect(out.songs.map((s) => s.id)).toEqual(['1', '2']);
    const b = out.blobs.get('b-2')!;
    expect(b.type).toBe('audio/mpeg');
    expect([...new Uint8Array(await b.arrayBuffer())]).toEqual([1, 2, 3, 250]);
  });
  it('round-trips per-song settings (scale, position, loop)', async () => {
    const prefs = { scale: 'major' as const, position: 3 as const, loop: { startBar: 4, endBar: 7 } };
    const json = await packLibrary([song('1', 'youtube')], () => Promise.resolve(undefined), (id) => Promise.resolve(id === '1' ? prefs : undefined));
    const out = unpackLibrary(json);
    if ('error' in out) throw new Error(out.error);
    expect(out.prefs.get('1')).toEqual(prefs);
  });
  it('round-trips scale-follow settings and cleans malformed ones', async () => {
    const prefs = { scale: 'dorian' as const, position: 2 as const, loop: null, follow: 'mode' as const, chordScales: { E7: { root: 9, scale: 'harmonicMinor' as const } } };
    const json = await packLibrary([song('1', 'youtube')], () => Promise.resolve(undefined), () => Promise.resolve(prefs));
    const out = unpackLibrary(json);
    if ('error' in out) throw new Error(out.error);
    expect(out.prefs.get('1')).toEqual(prefs);

    const bad = JSON.stringify({
      app: 'fretline', version: 1, songs: [song('2', 'youtube')], blobs: {},
      prefs: { '2': { scale: 'weird', position: 9, loop: null, follow: 'sideways', chordScales: { Am: { root: 'x', scale: 'dorian' }, G: { root: 7, scale: 'mixolydian' } } } },
    });
    const out2 = unpackLibrary(bad);
    if ('error' in out2) throw new Error(out2.error);
    expect(out2.prefs.get('2')).toEqual({ scale: 'minorPentatonic', position: 1, loop: null, follow: 'key', chordScales: { G: { root: 7, scale: 'mixolydian' } } });
  });
  it('reads an old backup without the scale-follow fields unchanged', () => {
    const old = JSON.stringify({ app: 'fretline', version: 1, songs: [song('3', 'youtube')], blobs: {}, prefs: { '3': { scale: 'major', position: 4, loop: null } } });
    const out = unpackLibrary(old);
    if ('error' in out) throw new Error(out.error);
    expect(out.prefs.get('3')).toEqual({ scale: 'major', position: 4, loop: null });
  });
  it('drops file songs whose audio is missing', async () => {
    const json = await packLibrary([song('3', 'file')], () => Promise.resolve(undefined));
    const out = unpackLibrary(json);
    if ('error' in out) throw new Error(out.error);
    expect(out.songs).toHaveLength(0);
    expect(out.dropped).toBe(1);
  });
  it('rejects songs with a malformed source or meter', async () => {
    const bad = (patch: object) => JSON.stringify({ app: 'fretline', version: 1, songs: [{ ...song('9', 'youtube'), ...patch }], blobs: {} });
    expect('error' in unpackLibrary(bad({ source: { kind: 'youtube' } }))).toBe(true);
    expect('error' in unpackLibrary(bad({ beatsPerBar: 5 }))).toBe(true);
    expect('error' in unpackLibrary(bad({ keyMode: 'dorian' }))).toBe(true);
  });
  it('rejects files that are not a Fretline backup', () => {
    expect('error' in unpackLibrary('not json')).toBe(true);
    expect('error' in unpackLibrary('{"version":99,"songs":[]}')).toBe(true);
    expect('error' in unpackLibrary('{"version":1,"songs":[{"id":1}]}')).toBe(true);
  });
});
