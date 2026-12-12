import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import * as db from '../../src/storage/db';
import { useApp } from '../../src/state/store';
import type { Song } from '../../src/song/types';
import type { MediaPlayer } from '../../src/player/types';
import { togglePlay } from '../../src/ui/Transport';

const song = (id: string, prog = 'Am | G'): Song => ({
  id, title: 'T' + id, source: { kind: 'file', blobKey: 'b-' + id, fileName: 'x.mp3' },
  keyTonic: 9, keyMode: 'minor', defaultScale: 'minorPentatonic', beatsPerBar: 4,
  progressionText: prog, bpm: 90, t0: 2, createdAt: 0, updatedAt: 1,
});
const fakePlayer = (playing: boolean) => {
  const calls: string[] = [];
  const p = { isPlaying: () => playing, play: () => calls.push('play'), pause: () => calls.push('pause') } as unknown as MediaPlayer;
  return { p, calls };
};

describe('store: playback state stays true to the player', () => {
  beforeEach(async () => {
    await db.saveSong(song('a'));
    await useApp.getState().openSong('a');
  });
  it('re-opening the song already open keeps playback and loop state', async () => {
    useApp.setState({ playing: true, loopOn: true });
    await useApp.getState().openSong('a');
    expect(useApp.getState().playing).toBe(true);
    expect(useApp.getState().loopOn).toBe(true);
  });
  it('reload re-reads the stored song even when it is open', async () => {
    await db.saveSong(song('a', 'Dm | C'));
    await useApp.getState().openSong('a', { reload: true });
    expect(useApp.getState().song?.progressionText).toBe('Dm | C');
  });
  it('losing the player clears playing', () => {
    useApp.setState({ playing: true });
    useApp.getState().setPlayer(null);
    expect(useApp.getState().playing).toBe(false);
  });
  it('togglePlay asks the player, not the stored flag', () => {
    const { p, calls } = fakePlayer(true);
    useApp.setState({ player: p, playing: false });
    togglePlay();
    expect(calls).toEqual(['pause']);
  });
});
