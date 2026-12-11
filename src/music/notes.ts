import { Key } from '@tonaljs/tonal';

/** Pitch class: 0 = C … 11 = B */
export type Pc = number;
export type KeyMode = 'major' | 'minor';

/** Index 0 = 1st string (high e) … 5 = 6th string (low E). */
export const OPEN_STRINGS: Pc[] = [4, 11, 7, 2, 9, 4];
export const OPEN_MIDI = [64, 59, 55, 50, 45, 40];
export const MAX_FRET = 22;

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const TONAL_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TONAL_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const ROOT_LABELS = ['C', 'C♯/D♭', 'D', 'E♭', 'E', 'F', 'F♯/G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const DEGREES = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];

export const mod12 = (n: number) => ((n % 12) + 12) % 12;

function keyAlteration(tonic: Pc, mode: KeyMode): number {
  // Prefer the spelling with fewer accidentals for the tonic itself.
  const candidates = [TONAL_SHARP[tonic], TONAL_FLAT[tonic]];
  let best: number | null = null;
  for (const name of candidates) {
    const alt = mode === 'major' ? Key.majorKey(name).alteration : Key.minorKey(name).alteration;
    if (best === null || Math.abs(alt) < Math.abs(best)) best = alt;
  }
  return best ?? 0;
}

export function usesFlats(keyTonic: Pc, keyMode: KeyMode): boolean {
  return keyAlteration(keyTonic, keyMode) < 0;
}

export function spellPc(pc: Pc, keyTonic: Pc, keyMode: KeyMode): string {
  return (usesFlats(keyTonic, keyMode) ? FLAT_NAMES : SHARP_NAMES)[mod12(pc)];
}

export function degreeLabel(pc: Pc, rootPc: Pc): string {
  return DEGREES[mod12(pc - rootPc)];
}

export function pcName(pc: Pc): string {
  return ROOT_LABELS[mod12(pc)];
}
