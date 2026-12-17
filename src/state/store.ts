import { create } from 'zustand';
import { nextLabelMode, type Cell, type LabelMode, type PositionChoice, type ViewMode } from '../fretboard/markers';
import type { KeyMode, Pc } from '../music/notes';
import type { ChordScaleMap, Follow } from '../music/activeScale';
import type { ScaleChoice } from '../music/chordScale';
import { parseProgression, type Bar } from '../music/progression';
import { defaultScaleFor, SCALE_LABELS, type ScaleType } from '../music/scales';
import { clampPosition, positionCount, stepPosition, type PositionSystem } from '../music/positions';
import type { MediaPlayer, Rate } from '../player/types';
import type { AppPrefs, LoopSel, Song, SongPrefs } from '../song/types';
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
  system: PositionSystem;
  setSystem: (s: PositionSystem) => void;
  /** Guide mode: 3rd/7th of the chord ringed, next chord's guide tones shown before the change. */
  guide: boolean;
  setGuide: (on: boolean) => void;
  toggleGuide: () => void;
  /** Ring the next chord's notes shortly before the change. */
  nextMarks: boolean;
  toggleNextMarks: () => void;
  /** Draw the current chord's notes that the scale lacks. */
  outsideTones: boolean;
  toggleOutsideTones: () => void;
  /** Degree badges beside note names, measured from the current chord. */
  badges: boolean;
  toggleBadges: () => void;
  /** Overlay another scale on the same root (session only). */
  compare: ScaleType | null;
  setCompare: (s: ScaleType | null) => void;
  /** Outline the neighbouring shapes (session only). */
  neighbours: boolean;
  toggleNeighbours: () => void;
  /** Interval mode: the clicked note every label is measured from (session only). */
  intervalFrom: Cell | null;
  /** Click on a note: start interval mode from it, or stop when it is the same note. */
  toggleIntervalFrom: (c: Cell | null) => void;
  toggleLabel: () => void;
  /** Per song: does the scale follow the chords? */
  follow: Follow;
  chordScales: ChordScaleMap;
  setFollow: (f: Follow) => void;
  cycleFollow: () => void;
  setChordScale: (symbol: string, choice: ScaleChoice | null) => void;

  screen: Screen;
  libraryOpen: boolean;
  songs: Song[];
  song: Song | null;
  bars: Bar[] | null;
  editing: Song | null;
  setLibraryOpen: (open: boolean) => void;
  refreshSongs: () => Promise<void>;
  /** Open a song; the one already open is left as is unless reload (its stored data changed). */
  openSong: (id: string, opts?: { reload?: boolean }) => Promise<void>;
  closeSong: () => void;
  startEditor: (song: Song | null) => void;
  /** Playback position to restore when the practice player comes back after the editor. */
  resumeAt: { songId: string; time: number; src: string } | null;
  takeResumeAt: (songId: string) => number | null;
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
  chordScalesOpen: boolean;
  setChordScalesOpen: (open: boolean) => void;
  toast: { msg: string; id: number } | null;
  showToast: (msg: string) => void;
  nudgeSync: (deltaMs: number) => void;
};

const VIEWS: ViewMode[] = ['all', 'position', 'chordTones'];
const FOLLOWS: Follow[] = ['key', 'penta', 'mode'];
export const FOLLOW_LABELS: Record<Follow, string> = { key: '키 고정', penta: '코드별 펜타', mode: '코드별 모드' };

export const useApp = create<AppState>((set, get) => ({
  keyTonic: 9,
  keyMode: 'minor',
  scale: 'minorPentatonic',
  position: 1,
  labelMode: 'name',
  view: 'all',
  setView: (view) => set({ view }),
  cycleView: () => set((s) => ({ view: VIEWS[(VIEWS.indexOf(s.view) + 1) % VIEWS.length] })),
  setKey: (keyTonic, keyMode) => {
    const s = get();
    const scale = s.keyMode === keyMode ? s.scale : defaultScaleFor(keyMode);
    set({ keyTonic, keyMode, scale, position: clampPosition(s.position, positionCount(s.system, scale)) });
    if (scale !== s.scale) get().showToast('스케일: ' + SCALE_LABELS[scale] + ' (키에 맞춰 바꿈)');
  },
  setScale: (scale) => set((s) => ({ scale, position: clampPosition(s.position, positionCount(s.system, scale)) })),
  setPosition: (position) =>
    set((s) => (position <= positionCount(s.system, s.scale) ? { position } : {})),
  cyclePosition: (delta) => set((s) => ({ position: stepPosition(s.position, delta, positionCount(s.system, s.scale)) })),
  guide: false,
  setGuide: (guide) => set({ guide }),
  toggleGuide: () => {
    const on = !get().guide;
    // Switching on needs a song; switching off always works (a saved "on" must not get stuck).
    if (on && !get().song) return get().showToast('목표음은 곡을 재생할 때 쓰는 기능이에요');
    set({ guide: on });
    get().showToast(on ? '목표음 켬 · 3도·7도 강조, 다음 코드 목표음은 2박 전부터' : '목표음 끔');
  },
  nextMarks: true,
  toggleNextMarks: () => {
    const on = !get().nextMarks;
    set({ nextMarks: on });
    get().showToast(on ? '다음 코드 표시 켬' : '다음 코드 표시 끔');
  },
  outsideTones: true,
  toggleOutsideTones: () => {
    const on = !get().outsideTones;
    set({ outsideTones: on });
    get().showToast(on ? '스케일 밖 코드음 표시 켬' : '스케일 밖 코드음 숨김 · 스케일 음만');
  },
  badges: true,
  toggleBadges: () => {
    const on = !get().badges;
    set({ badges: on });
    get().showToast(on ? '도수 배지 켬 · 음이름 옆에 지금 코드 기준 도수' : '도수 배지 끔');
  },
  compare: null,
  setCompare: (compare) => set({ compare }),
  neighbours: false,
  toggleNeighbours: () => {
    const on = !get().neighbours;
    set({ neighbours: on });
    get().showToast(on ? '이웃 포지션 보기 켬' : '이웃 포지션 보기 끔');
  },
  intervalFrom: null,
  toggleIntervalFrom: (c) =>
    set((s) => ({ intervalFrom: !c || (s.intervalFrom && s.intervalFrom.string === c.string && s.intervalFrom.fret === c.fret) ? null : c })),
  system: 'box',
  setSystem: (system) => set((s) => ({ system, position: clampPosition(s.position, positionCount(system, s.scale)) })),
  setLabelMode: (labelMode) => set({ labelMode }),
  toggleLabel: () => set((s) => ({ labelMode: nextLabelMode(s.labelMode) })),
  follow: 'key',
  chordScales: {},
  setFollow: (follow) => set((s) => ({ follow, chordScalesOpen: follow === 'key' ? false : s.chordScalesOpen })),
  cycleFollow: () => {
    const follow = FOLLOWS[(FOLLOWS.indexOf(get().follow) + 1) % FOLLOWS.length];
    set((s) => ({ follow, chordScalesOpen: follow === 'key' ? false : s.chordScalesOpen }));
    get().showToast('스케일 따라가기: ' + FOLLOW_LABELS[follow]);
  },
  setChordScale: (symbol, choice) =>
    set((s) => {
      const chordScales = { ...s.chordScales };
      if (choice) chordScales[symbol] = choice;
      else delete chordScales[symbol];
      return { chordScales };
    }),

  screen: 'practice',
  libraryOpen: false,
  songs: [],
  song: null,
  bars: null,
  editing: null,
  setLibraryOpen: (libraryOpen) => set({ libraryOpen }),
  refreshSongs: async () => set({ songs: await db.listSongs() }),
  openSong: async (id, opts) => {
    if (!opts?.reload && get().song?.id === id) {
      set({ screen: 'practice', libraryOpen: false });
      return;
    }
    const song = await db.getSong(id);
    if (!song) return;
    if (get().resumeAt && get().resumeAt!.songId !== id) set({ resumeAt: null });
    const parsed = parseProgression(song.progressionText, song.beatsPerBar);
    const prefs: SongPrefs = (await db.getSongPrefs(id)) ?? { scale: song.defaultScale, position: 1, loop: null };
    set({
      song,
      bars: 'bars' in parsed ? parsed.bars : null,
      keyTonic: song.keyTonic,
      keyMode: song.keyMode,
      scale: prefs.scale,
      position: clampPosition(prefs.position, positionCount(get().system, prefs.scale)),
      loop: prefs.loop,
      follow: prefs.follow ?? 'key',
      chordScales: prefs.chordScales ?? {},
      loopOn: false,
      pendingLoopStart: null,
      playback: null,
      // A reload keeps the same player, so keep its real state.
      playing: opts?.reload ? (get().player?.isPlaying() ?? false) : false,
      playerError: null,
      screen: 'practice',
      libraryOpen: opts?.reload ? get().libraryOpen : false,
    });
    await db.saveAppPrefs(appPrefs(get(), id));
  },
  closeSong: () => {
    set({ song: null, bars: null, playback: null, playing: false, loop: null, loopOn: false, playerError: null, follow: 'key', chordScales: {}, chordScalesOpen: false, resumeAt: null });
    void db.saveAppPrefs(appPrefs(get(), null));
  },
  startEditor: (editing) => {
    const { song, player } = get();
    // The practice player goes away in the editor; remember where it was so coming back resumes there.
    set({ editing, screen: 'editor', libraryOpen: false, resumeAt: song && player ? { songId: song.id, time: player.getCurrentTime(), src: JSON.stringify(song.source) } : null });
  },
  resumeAt: null,
  takeResumeAt: (songId) => {
    const r = get().resumeAt;
    if (!r) return null;
    set({ resumeAt: null });
    // Same song and same audio only: a replaced video or file starts from the top.
    return r.songId === songId && r.src === JSON.stringify(get().song?.source) ? r.time : null;
  },
  leaveEditor: () => set({ editing: null, screen: 'practice' }),
  removeSong: async (id) => {
    await db.deleteSong(id);
    if (get().song?.id === id) get().closeSong();
    await get().refreshSongs();
  },

  player: null,
  setPlayer: (player) => set(player ? { player } : { player, playing: false }),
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
  chordScalesOpen: false,
  setChordScalesOpen: (chordScalesOpen) => set({ chordScalesOpen }),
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

function appPrefs(s: AppState, lastSongId: string | null): AppPrefs {
  return { lastSongId, labelMode: s.labelMode, view: s.view, system: s.system, guide: s.guide, nextMarks: s.nextMarks, outsideTones: s.outsideTones, badges: s.badges };
}

/** Persist per-song view prefs and app prefs whenever they change. */
useApp.subscribe((s, prev) => {
  const changed =
    s.scale !== prev.scale || s.position !== prev.position || s.loop !== prev.loop || s.follow !== prev.follow || s.chordScales !== prev.chordScales;
  if (s.song && changed && s.song.id === prev.song?.id) {
    void db.saveSongPrefs(s.song.id, { scale: s.scale, position: s.position, loop: s.loop, follow: s.follow, chordScales: s.chordScales });
  }
  if (
    s.labelMode !== prev.labelMode || s.view !== prev.view || s.system !== prev.system || s.guide !== prev.guide ||
    s.nextMarks !== prev.nextMarks || s.outsideTones !== prev.outsideTones || s.badges !== prev.badges
  ) {
    void db.saveAppPrefs(appPrefs(s, s.song?.id ?? null));
  }
});
