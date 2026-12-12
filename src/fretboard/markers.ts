import type { ChordInfo } from '../music/chords';
import { MAX_FRET, OPEN_MIDI, degreeLabel, mod12, spellPc, type KeyMode, type Pc } from '../music/notes';
import { getPosition, type PositionNumber } from '../music/positions';
import { scalePcs, type ScaleType } from '../music/scales';

export type MarkerKind = 'root' | 'chord' | 'scale' | 'next';
export type LabelMode = 'name' | 'degree' | 'chord';

/** D key: note names ↔ key degrees (chord-relative mode returns to names). */
export function nextLabelMode(m: LabelMode): LabelMode {
  return m === 'name' ? 'degree' : 'name';
}
export type ViewMode = 'all' | 'position' | 'chordTones';
export type PositionChoice = 0 | PositionNumber;

export type Marker = {
  string: number;
  fret: number;
  pc: Pc;
  kind: MarkerKind;
  outOfScale: boolean;
  inPosition: boolean;
  nextRing: boolean;
  label: string;
};

export type MarkerArgs = {
  keyTonic: Pc;
  keyMode: KeyMode;
  scale: ScaleType;
  position: PositionChoice;
  labelMode: LabelMode;
  current: ChordInfo | null;
  next: ChordInfo | null;
  showNext: boolean;
  view?: ViewMode;
};

function labelFor(pc: Pc, a: MarkerArgs): string {
  if (a.labelMode === 'name') return spellPc(pc, a.keyTonic, a.keyMode);
  if (a.labelMode === 'chord' && a.current && a.current.rootPc !== null) return degreeLabel(pc, a.current.rootPc);
  return degreeLabel(pc, a.keyTonic);
}

export function computeMarkers(a: MarkerArgs): Marker[] {
  const scale = new Set(scalePcs(a.keyTonic, a.scale));
  const cur = new Set(a.current?.pcs ?? []);
  const nextPcs = new Set(a.showNext && a.next ? a.next.pcs.filter((p) => !cur.has(p)) : []);
  const pos = a.position === 0 ? null : getPosition(a.keyTonic, a.scale, a.position);
  const posCells = new Set(pos?.cells.map((c) => c.string + ':' + c.fret));
  const rootPc = a.current ? a.current.rootPc : a.keyTonic;

  const out: Marker[] = [];
  for (let s = 0; s < 6; s++) {
    for (let f = 0; f <= MAX_FRET; f++) {
      const pc = mod12(OPEN_MIDI[s] + f);
      const inScale = scale.has(pc);
      const inCur = cur.has(pc);
      const inNext = nextPcs.has(pc);
      if (!inScale && !inCur && !inNext) continue;

      let kind: MarkerKind = 'scale';
      if (a.current ? inCur && pc === rootPc : pc === a.keyTonic) kind = 'root';
      else if (inCur) kind = 'chord';
      else if (inNext && !inScale) kind = 'next';

      const inPosition = !pos || (inScale ? posCells.has(s + ':' + f) : f >= pos.minFret && f <= pos.maxFret);
      if (a.view === 'position' && !inPosition) continue;
      if (a.view === 'chordTones' && a.current && kind === 'scale' && !(inNext && inScale)) continue;

      out.push({
        string: s,
        fret: f,
        pc,
        kind,
        outOfScale: !inScale,
        inPosition,
        nextRing: inNext && inScale,
        label: labelFor(pc, a),
      });
    }
  }
  return out;
}
