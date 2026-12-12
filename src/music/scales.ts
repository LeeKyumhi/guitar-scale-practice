import type { KeyMode, Pc } from './notes';
import { mod12 } from './notes';

export type ScaleType =
  | 'minorPentatonic'
  | 'majorPentatonic'
  | 'blues'
  | 'major'
  | 'naturalMinor'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'locrian'
  | 'harmonicMinor'
  | 'melodicMinor'
  | 'phrygianDominant';
export type PentatonicType = 'minorPentatonic' | 'majorPentatonic';

export const SCALE_LABELS: Record<ScaleType, string> = {
  minorPentatonic: '마이너 펜타토닉',
  majorPentatonic: '메이저 펜타토닉',
  blues: '블루스',
  major: '메이저 (이오니안)',
  naturalMinor: '내추럴 마이너 (에올리안)',
  dorian: '도리안',
  phrygian: '프리지안',
  lydian: '리디안',
  mixolydian: '믹솔리디안',
  locrian: '로크리안',
  harmonicMinor: '하모닉 마이너',
  melodicMinor: '멜로딕 마이너',
  phrygianDominant: '프리지안 도미넌트',
};

/** Short names for tight spots (the chord's scale under "지금"). */
export const SCALE_SHORT: Record<ScaleType, string> = {
  minorPentatonic: '마이너 펜타',
  majorPentatonic: '메이저 펜타',
  blues: '블루스',
  major: '메이저',
  naturalMinor: '에올리안',
  dorian: '도리안',
  phrygian: '프리지안',
  lydian: '리디안',
  mixolydian: '믹솔리디안',
  locrian: '로크리안',
  harmonicMinor: '하모닉 마이너',
  melodicMinor: '멜로딕 마이너',
  phrygianDominant: '프리지안 도미넌트',
};

export const SCALE_GROUPS: { label: string; types: ScaleType[] }[] = [
  { label: '펜타토닉 · 블루스', types: ['minorPentatonic', 'majorPentatonic', 'blues'] },
  { label: '메이저 · 마이너', types: ['major', 'naturalMinor'] },
  { label: '모드', types: ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'] },
  { label: '마이너 계열', types: ['harmonicMinor', 'melodicMinor', 'phrygianDominant'] },
];

export const SCALE_TYPES: ScaleType[] = SCALE_GROUPS.flatMap((g) => g.types);

const INTERVALS: Record<ScaleType, number[]> = {
  minorPentatonic: [0, 3, 5, 7, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  melodicMinor: [0, 2, 3, 5, 7, 9, 11],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
};

export function scaleIntervals(type: ScaleType): number[] {
  return INTERVALS[type];
}

export function scalePcs(rootPc: Pc, type: ScaleType): Pc[] {
  return INTERVALS[type].map((i) => mod12(rootPc + i));
}

export function defaultScaleFor(mode: KeyMode): ScaleType {
  return mode === 'minor' ? 'minorPentatonic' : 'majorPentatonic';
}

/** The pentatonic a scale's boxes are built on: major-third scales use the major pentatonic. */
export function pentatonicOf(type: ScaleType): PentatonicType {
  return INTERVALS[type].includes(4) ? 'majorPentatonic' : 'minorPentatonic';
}
