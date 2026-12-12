import type { ChordInfo } from './chords';
import { mod12, type KeyMode, type Pc } from './notes';
import { scalePcs, type ScaleType } from './scales';

export type ScaleChoice = { root: Pc; scale: ScaleType };
export type FollowLevel = 'penta' | 'mode';

export type Quality = 'major' | 'dom' | 'minor' | 'mMaj7' | 'halfDim' | 'dim' | 'dim7' | 'aug' | 'sus';

export function chordQuality(rootPc: Pc, pcs: Pc[]): Quality {
  const i = new Set(pcs.map((p) => mod12(p - rootPc)));
  // With a major third present, interval 3 is a #9 (E7#9), not a minor third.
  const M3 = i.has(4), m3 = i.has(3) && !M3, b5 = i.has(6), p5 = i.has(7), s5 = i.has(8), b7 = i.has(10), M7 = i.has(11);
  if (m3 && b5 && !p5) return b7 ? 'halfDim' : i.has(9) ? 'dim7' : 'dim';
  if (M3 && s5 && !p5) return 'aug';
  if (m3 && M7) return 'mMaj7';
  if (m3) return 'minor';
  if (M3) return b7 ? 'dom' : 'major';
  return 'sus';
}

/** Modes of the major scale by semitones above its root. */
const MODE_AT: Record<number, ScaleType> = { 0: 'major', 2: 'dorian', 4: 'phrygian', 5: 'lydian', 7: 'mixolydian', 9: 'naturalMinor', 11: 'locrian' };

/** The scale to show over a chord, or null to keep the key's own scale (N.C., augmented). */
export function chordScaleFor(chord: ChordInfo, keyTonic: Pc, keyMode: KeyMode, level: FollowLevel): ScaleChoice | null {
  if (chord.rootPc === null) return null;
  const root = chord.rootPc;
  const q = chordQuality(root, chord.pcs);

  if (level === 'penta') {
    if (q === 'aug') return null;
    if (q === 'halfDim' || q === 'dim' || q === 'dim7') return { root: mod12(root + 3), scale: 'minorPentatonic' };
    if (q === 'minor' || q === 'mMaj7') return { root, scale: 'minorPentatonic' };
    if (q === 'sus') {
      // Power and sus chords have no third: take the one the key gives (E5 in E minor → minor).
      const keyPcs = new Set(scalePcs(keyTonic, keyMode === 'major' ? 'major' : 'naturalMinor'));
      const minorThird = keyPcs.has(mod12(root + 3)) && !keyPcs.has(mod12(root + 4));
      return { root, scale: minorThird ? 'minorPentatonic' : 'majorPentatonic' };
    }
    return { root, scale: 'majorPentatonic' };
  }

  const keyScale = new Set(scalePcs(keyTonic, keyMode === 'major' ? 'major' : 'naturalMinor'));
  if (chord.pcs.every((p) => keyScale.has(p))) {
    const parentMajor = keyMode === 'major' ? keyTonic : mod12(keyTonic + 3);
    return { root, scale: MODE_AT[mod12(root - parentMajor)] };
  }
  if (keyMode === 'minor' && root === mod12(keyTonic + 7) && (q === 'major' || q === 'dom')) return { root, scale: 'phrygianDominant' };
  switch (q) {
    case 'dom':
    case 'sus':
      return { root, scale: 'mixolydian' };
    case 'major':
      return { root, scale: 'major' };
    case 'minor':
      return { root, scale: 'dorian' };
    case 'mMaj7':
      return { root, scale: 'melodicMinor' };
    case 'halfDim':
      return { root, scale: 'locrian' };
    case 'dim':
    case 'dim7':
      return { root: mod12(root + 1), scale: 'harmonicMinor' };
    default:
      return null;
  }
}

/** Roots offered for a per-chord override: the chord's root, the key tonic, and a stored root that is neither (so the menu shows it). */
export function overrideRoots(chordRoot: Pc, keyTonic: Pc, custom?: ScaleChoice): Pc[] {
  return [...new Set([chordRoot, keyTonic, ...(custom ? [custom.root] : [])])];
}
