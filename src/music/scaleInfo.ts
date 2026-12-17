import { soundingPcs, type ChordInfo } from './chords';
import { degreeLabel, mod12, spellPc, type KeyMode, type Pc } from './notes';
import type { Position, PositionNumber } from './positions';
import { scalePcs, type ScaleType } from './scales';

/** One note of the scale on screen: its name in the key, its degree in the scale, and whether the current chord sounds it. */
export type StripTone = { pc: Pc; name: string; degree: string; inChord: boolean };

export function scaleTones(root: Pc, scale: ScaleType, keyTonic: Pc, keyMode: KeyMode, chord: ChordInfo | null): StripTone[] {
  const sounding = new Set(chord ? soundingPcs(chord) : []);
  return scalePcs(root, scale).map((pc) => ({ pc, name: spellPc(pc, keyTonic, keyMode), degree: degreeLabel(pc, root), inChord: sounding.has(pc) }));
}

/** The scale that shares these notes: relative major/minor for pentatonics and the two diatonic scales, the parent major for modes. */
export type Relative = { label: '나란한조' | '같은 음'; root: Pc; scale: ScaleType };

const RELATIVES: Partial<Record<ScaleType, { label: Relative['label']; shift: number; scale: ScaleType }>> = {
  minorPentatonic: { label: '나란한조', shift: 3, scale: 'majorPentatonic' },
  majorPentatonic: { label: '나란한조', shift: 9, scale: 'minorPentatonic' },
  naturalMinor: { label: '나란한조', shift: 3, scale: 'major' },
  major: { label: '나란한조', shift: 9, scale: 'naturalMinor' },
  dorian: { label: '같은 음', shift: 10, scale: 'major' },
  phrygian: { label: '같은 음', shift: 8, scale: 'major' },
  lydian: { label: '같은 음', shift: 7, scale: 'major' },
  mixolydian: { label: '같은 음', shift: 5, scale: 'major' },
  locrian: { label: '같은 음', shift: 1, scale: 'major' },
};

export function relativeOf(root: Pc, scale: ScaleType): Relative | null {
  const r = RELATIVES[scale];
  return r ? { label: r.label, root: mod12(root + r.shift), scale: r.scale } : null;
}

/** "1 · 5–8프렛" for a numbered key shape, "5–8프렛" for a nearest (following) shape, "전체" for the whole neck. */
export function positionText(position: 0 | PositionNumber, pattern: Position | null, numbered: boolean): string {
  if (position === 0 || !pattern) return '전체';
  const frets = `${pattern.minFret}–${pattern.maxFret}프렛`;
  return numbered ? `${position} · ${frets}` : frets;
}
