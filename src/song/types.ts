import type { PositionChoice, LabelMode, ViewMode } from '../fretboard/markers';
import type { KeyMode, Pc } from '../music/notes';
import type { ScaleType } from '../music/scales';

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

export type SongPrefs = { scale: ScaleType; position: PositionChoice; loop: LoopSel | null };

export type AppPrefs = { lastSongId: string | null; labelMode: LabelMode; view: ViewMode };
