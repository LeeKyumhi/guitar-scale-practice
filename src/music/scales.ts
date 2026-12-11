import type { KeyMode, Pc } from './notes';
import { mod12 } from './notes';

export type ScaleType = 'minorPentatonic' | 'majorPentatonic' | 'major' | 'naturalMinor';
export type PentatonicType = 'minorPentatonic' | 'majorPentatonic';

export const SCALE_TYPES: ScaleType[] = ['minorPentatonic', 'majorPentatonic', 'major', 'naturalMinor'];

export const SCALE_LABELS: Record<ScaleType, string> = {
  minorPentatonic: '마이너 펜타토닉',
  majorPentatonic: '메이저 펜타토닉',
  major: '메이저',
  naturalMinor: '내추럴 마이너',
};

const INTERVALS: Record<ScaleType, number[]> = {
  minorPentatonic: [0, 3, 5, 7, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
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

export function pentatonicOf(type: ScaleType): PentatonicType {
  if (type === 'major' || type === 'majorPentatonic') return 'majorPentatonic';
  return 'minorPentatonic';
}
