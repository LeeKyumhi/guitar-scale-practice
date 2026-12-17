import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import * as db from '../../src/storage/db';
import type { Song } from '../../src/song/types';

const song = (id: string, updatedAt: number): Song => ({
  id, title: 'T' + id, source: { kind: 'file', blobKey: 'b-' + id, fileName: 'x.mp3' },
  keyTonic: 9, keyMode: 'minor', defaultScale: 'minorPentatonic', beatsPerBar: 4,
  progressionText: 'Am | G', bpm: 90, t0: 2, createdAt: 0, updatedAt,
});

describe('storage', () => {
  it('saves and lists songs newest first', async () => {
    await db.saveSong(song('a', 1));
    await db.saveSong(song('b', 2));
    const ids = (await db.listSongs()).map((s) => s.id);
    expect(ids.indexOf('b')).toBeLessThan(ids.indexOf('a'));
    expect((await db.getSong('a'))?.title).toBe('Ta');
  });
  it('round-trips blobs and prefs, and delete removes them', async () => {
    await db.saveSong(song('c', 3));
    await db.putBlob('b-c', new Blob(['abc']));
    await db.saveSongPrefs('c', { scale: 'major', position: 2, loop: { startBar: 0, endBar: 3 } });
    expect((await db.getSongPrefs('c'))?.position).toBe(2);
    expect(await db.getBlob('b-c')).toBeTruthy();
    await db.deleteSong('c');
    expect(await db.getSong('c')).toBeUndefined();
    expect(await db.getBlob('b-c')).toBeUndefined();
    expect(await db.getSongPrefs('c')).toBeUndefined();
  });
  it('stores app prefs', async () => {
    expect(await db.getAppPrefs()).toEqual({ lastSongId: null, labelMode: 'name', view: 'all', system: 'box', guide: false, nextMarks: true, outsideTones: true, badges: true });
    const p = { lastSongId: 'a', labelMode: 'degree', view: 'chordTones', system: '3nps', guide: true, nextMarks: false, outsideTones: false, badges: false } as const;
    await db.saveAppPrefs(p);
    expect(await db.getAppPrefs()).toEqual(p);
  });
});
