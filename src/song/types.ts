import type { PositionChoice, LabelMode, ViewMode } from '../fretboard/markers';
import type { KeyMode, Pc } from '../music/notes';
import type { ScaleType } from '../music/scales';
import type { PositionSystem } from '../music/positions';
import type { ChordScaleMap, Follow } from '../music/activeScale';

export type SongSource = { kind: 'youtube'; videoId: string } | { kind: 'file'; blobKey: string; fileName: string };

export type Song = {
  id: string;
  title: string;
  source: SongSource;
  keyTonic: Pc;
  keyMode: KeyMode;
  defaultScale: ScaleType;
  beatsPerBar: 3 | 4;
  progressionText: string;
  bpm: number;
  t0: number;
  createdAt: number;
  updatedAt: number;
};

export type LoopSel = { startBar: number; endBar: number };

export type SongPrefs = {
  scale: ScaleType;
  position: PositionChoice;
  loop: LoopSel | null;
  /** Added later: absent in older data, read as 'key' / {}. */
  follow?: Follow;
  chordScales?: ChordScaleMap;
};

export type AppPrefs = { lastSongId: string | null; labelMode: LabelMode; view: ViewMode; system: PositionSystem; guide: boolean; nextMarks: boolean; outsideTones: boolean; badges: boolean };
