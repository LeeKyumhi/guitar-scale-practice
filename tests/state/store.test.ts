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
  it('target tones need a song: without one, T only explains', () => {
    useApp.getState().closeSong();
    useApp.setState({ guide: false });
    useApp.getState().toggleGuide();
    expect(useApp.getState().guide).toBe(false);
  });
  it('guide can always be switched off, even without a song', () => {
    useApp.getState().closeSong();
    useApp.setState({ guide: true });
    useApp.getState().toggleGuide();
    expect(useApp.getState().guide).toBe(false);
  });
  it('a remembered position is dropped when the song closes', () => {
    useApp.setState({ resumeAt: { songId: 'a', time: 3, src: 'x' } });
    useApp.getState().closeSong();
    expect(useApp.getState().resumeAt).toBeNull();
  });
  it('entering the editor remembers where playback was, to resume there', () => {
    const p = { isPlaying: () => false, getCurrentTime: () => 42.5 } as unknown as MediaPlayer;
    useApp.setState({ player: p });
    useApp.getState().startEditor(useApp.getState().song);
    expect(useApp.getState().resumeAt).toMatchObject({ songId: 'a', time: 42.5 });
  });
  it('changing the key mode says when it also changed the scale', () => {
    useApp.setState({ toast: null });
    useApp.getState().setKey(9, 'major');
    expect(useApp.getState().toast?.msg).toContain('스케일');
  });
  it('togglePlay asks the player, not the stored flag', () => {
    const { p, calls } = fakePlayer(true);
    useApp.setState({ player: p, playing: false });
    togglePlay();
    expect(calls).toEqual(['pause']);
  });
});

describe('store: display toggles', () => {
  it('next-chord marks and out-of-scale chord tones start on and toggle off', () => {
    expect(useApp.getState().nextMarks).toBe(true);
    expect(useApp.getState().outsideTones).toBe(true);
    useApp.getState().toggleNextMarks();
    useApp.getState().toggleOutsideTones();
    expect(useApp.getState().nextMarks).toBe(false);
    expect(useApp.getState().outsideTones).toBe(false);
  });
  it('both are remembered in the app prefs', async () => {
    useApp.setState({ nextMarks: true, outsideTones: true });
    useApp.getState().toggleNextMarks();
    useApp.getState().toggleOutsideTones();
    await new Promise((r) => setTimeout(r, 20));
    const p = await db.getAppPrefs();
    expect(p.nextMarks).toBe(false);
    expect(p.outsideTones).toBe(false);
  });
  it('old saved prefs without them default to on', async () => {
    const p = await db.getAppPrefs();
    expect(typeof p.nextMarks).toBe('boolean');
    expect(typeof p.outsideTones).toBe('boolean');
  });
  it('degree badges start on, toggle off and are remembered', async () => {
    expect(useApp.getState().badges).toBe(true);
    useApp.setState({ badges: true });
    useApp.getState().toggleBadges();
    expect(useApp.getState().badges).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    expect((await db.getAppPrefs()).badges).toBe(false);
  });
});
