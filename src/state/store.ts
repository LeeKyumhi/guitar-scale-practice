import { create } from 'zustand';
import type { LabelMode, PositionChoice, ViewMode } from '../fretboard/markers';
import type { KeyMode, Pc } from '../music/notes';
import { parseProgression, type Bar } from '../music/progression';
import { defaultScaleFor, type ScaleType } from '../music/scales';
import type { MediaPlayer, Rate } from '../player/types';
import type { LoopSel, Song, SongPrefs } from '../song/types';
import * as db from '../storage/db';
import type { TimelineState } from '../timing/timeline';
import { nudgeT0 } from '../timing/nudge';

export type Screen = 'practice' | 'editor';

export type AppState = {
  keyTonic: Pc;
  keyMode: KeyMode;
  scale: ScaleType;
  position: PositionChoice;
  labelMode: LabelMode;
  view: ViewMode;
  setView: (v: ViewMode) => void;
  cycleView: () => void;
  setKey: (tonic: Pc, mode: KeyMode) => void;
  setScale: (scale: ScaleType) => void;
  setPosition: (p: PositionChoice) => void;
  cyclePosition: (delta: 1 | -1) => void;
  setLabelMode: (m: LabelMode) => void;
  toggleLabel: () => void;

  screen: Screen;
  libraryOpen: boolean;
  songs: Song[];
  song: Song | null;
  bars: Bar[] | null;
  editing: Song | null;
  setLibraryOpen: (open: boolean) => void;
  refreshSongs: () => Promise<void>;
  openSong: (id: string) => Promise<void>;
  closeSong: () => void;
  startEditor: (song: Song | null) => void;
  leaveEditor: () => void;
  removeSong: (id: string) => Promise<void>;

  player: MediaPlayer | null;
  setPlayer: (p: MediaPlayer | null) => void;
  playerError: string | null;
  setPlayerError: (e: string | null) => void;
  playback: TimelineState | null;
  setPlayback: (p: TimelineState | null) => void;
  playing: boolean;
  setPlaying: (p: boolean) => void;
  time: number;
  duration: number;
  setTime: (time: number, duration: number) => void;
  rate: Rate;
  setRate: (r: Rate) => void;
  loop: LoopSel | null;
  loopOn: boolean;
  pendingLoopStart: number | null;
  setLoop: (l: LoopSel | null) => void;
  setLoopOn: (on: boolean) => void;
  setPendingLoopStart: (b: number | null) => void;

  clickOn: boolean;
  toggleClick: () => void;
  zoom: boolean;
  toggleZoom: () => void;
  focus: boolean;
  setFocus: (on: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  toast: { msg: string; id: number } | null;
  showToast: (msg: string) => void;
  nudgeSync: (deltaMs: number) => void;
};

const ORDER: PositionChoice[] = [0, 1, 2, 3, 4, 5];
const LABELS: LabelMode[] = ['name', 'degree', 'chord'];
const VIEWS: ViewMode[] = ['all', 'position', 'chordTones'];

export const useApp = create<AppState>((set, get) => ({
  keyTonic: 9,
  keyMode: 'minor',
  scale: 'minorPentatonic',
  position: 1,
  labelMode: 'name',
  view: 'all',
  setView: (view) => set({ view }),
  cycleView: () => set((s) => ({ view: VIEWS[(VIEWS.indexOf(s.view) + 1) % VIEWS.length] })),
  setKey: (keyTonic, keyMode) =>
    set((s) => ({ keyTonic, keyMode, scale: s.keyMode === keyMode ? s.scale : defaultScaleFor(keyMode) })),
  setScale: (scale) => set({ scale }),
  setPosition: (position) => set({ position }),
  cyclePosition: (delta) =>
    set((s) => ({ position: ORDER[(ORDER.indexOf(s.position) + delta + ORDER.length) % ORDER.length] })),
  setLabelMode: (labelMode) => set({ labelMode }),
  toggleLabel: () => set((s) => ({ labelMode: LABELS[(LABELS.indexOf(s.labelMode) + 1) % LABELS.length] })),

  screen: 'practice',
  libraryOpen: false,
  songs: [],
  song: null,
  bars: null,
  editing: null,
  setLibraryOpen: (libraryOpen) => set({ libraryOpen }),
  refreshSongs: async () => set({ songs: await db.listSongs() }),
  openSong: async (id) => {
    const song = await db.getSong(id);
    if (!song) return;
    const parsed = parseProgression(song.progressionText, song.beatsPerBar);
    const prefs: SongPrefs = (await db.getSongPrefs(id)) ?? { scale: song.defaultScale, position: 1, loop: null };
    set({
      song,
      bars: 'bars' in parsed ? parsed.bars : null,
      keyTonic: song.keyTonic,
      keyMode: song.keyMode,
      scale: prefs.scale,
      position: prefs.position,
      loop: prefs.loop,
      loopOn: false,
      pendingLoopStart: null,
      playback: null,
      playing: false,
      playerError: null,
      screen: 'practice',
      libraryOpen: false,
    });
    await db.saveAppPrefs({ lastSongId: id, labelMode: get().labelMode, view: get().view });
  },
  closeSong: () => {
    set({ song: null, bars: null, playback: null, playing: false, loop: null, loopOn: false, playerError: null });
    void db.saveAppPrefs({ lastSongId: null, labelMode: get().labelMode, view: get().view });
  },
  startEditor: (editing) => set({ editing, screen: 'editor', libraryOpen: false }),
  leaveEditor: () => set({ editing: null, screen: 'practice' }),
  removeSong: async (id) => {
    await db.deleteSong(id);
    if (get().song?.id === id) get().closeSong();
    await get().refreshSongs();
  },

  player: null,
  setPlayer: (player) => set({ player }),
  playerError: null,
  setPlayerError: (playerError) => set({ playerError }),
  playback: null,
  setPlayback: (playback) => set({ playback }),
  playing: false,
  setPlaying: (playing) => set({ playing }),
  time: 0,
  duration: 0,
  setTime: (time, duration) => set({ time, duration }),
  rate: 1,
  setRate: (rate) => {
    get().player?.setRate(rate);
    set({ rate });
  },
  loop: null,
  loopOn: false,
  pendingLoopStart: null,
  setLoop: (loop) => set({ loop }),
  setLoopOn: (loopOn) => set({ loopOn }),
  setPendingLoopStart: (pendingLoopStart) => set({ pendingLoopStart }),

  clickOn: false,
  toggleClick: () => {
    const on = !get().clickOn;
    set({ clickOn: on });
    get().showToast(on ? '메트로놈 클릭 켬' : '메트로놈 클릭 끔');
  },
  zoom: false,
  toggleZoom: () => set((s) => ({ zoom: !s.zoom })),
  focus: false,
  setFocus: (focus) => set({ focus }),
  helpOpen: false,
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  toast: null,
  showToast: (msg) => set({ toast: { msg, id: Date.now() } }),
  nudgeSync: (deltaMs) => {
    const song = get().song;
    if (!song) return;
    const updated = { ...song, t0: nudgeT0(song.t0, deltaMs), updatedAt: Date.now() };
    set({ song: updated });
    void db.saveSong(updated);
    const ms = Math.round(updated.t0 * 1000);
    get().showToast(`싱크 ${deltaMs > 0 ? '+' : ''}${deltaMs}ms · 첫 박 ${(ms / 1000).toFixed(3)}초`);
  },
}));

/** Persist per-song view prefs and app prefs whenever they change. */
useApp.subscribe((s, prev) => {
  if (s.song && (s.scale !== prev.scale || s.position !== prev.position || s.loop !== prev.loop) && s.song.id === prev.song?.id) {
    void db.saveSongPrefs(s.song.id, { scale: s.scale, position: s.position, loop: s.loop });
  }
  if (s.labelMode !== prev.labelMode || s.view !== prev.view) {
    void db.saveAppPrefs({ lastSongId: s.song?.id ?? null, labelMode: s.labelMode, view: s.view });
  }
});
