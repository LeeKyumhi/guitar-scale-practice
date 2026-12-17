import { guideTones, soundingPcs, type ChordInfo } from '../music/chords';
import { MAX_FRET, OPEN_MIDI, degreeLabel, mod12, spellPc, type KeyMode, type Pc } from '../music/notes';
import { getPosition, type Position, type PositionNumber } from '../music/positions';
import { scalePcs, type ScaleType } from '../music/scales';
import { arpeggioPcs, chordSpelling } from '../music/theory';

export type MarkerKind = 'root' | 'chord' | 'scale' | 'next' | 'extra';
export type LabelMode = 'name' | 'degree' | 'chord';
/** Interval mode: the clicked cell, the same note elsewhere, its 1-3-5-7, and everything else. */
export type IntervalRole = 'cell' | 'octave' | 'arp' | 'dim';
export type Cell = { string: number; fret: number };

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
  /** A guide tone (3rd / 7th) of the current chord, in guide mode. */
  guide: boolean;
  /** A guide tone of the next chord, shown shortly before the change in guide mode. */
  target: boolean;
  interval: IntervalRole | null;
  label: string;
  /** Degree of this note from the current chord's root (the scale root without a chord), shown beside the note name. */
  badge?: string;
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
  /** Root of the scale shown (defaults to the key tonic; differs when the scale follows the chord). */
  scaleRoot?: Pc;
  /** Highlighted shape; when given it replaces the key position computed from `position`. */
  pattern?: Position | null;
  /** Guide mode: ring the current chord's guide tones. */
  guide?: boolean;
  /** With guide mode: also mark the next chord's guide tones (the app turns this on shortly before the change). */
  targets?: boolean;
  /** Overlay the notes of another scale on the same root that the shown scale lacks. */
  compare?: ScaleType | null;
  /** Interval mode: label every note as a degree of this cell's note and mark the 1-3-5-7 built on it. */
  intervalFrom?: Cell | null;
  /** Only the scale's own notes: chord tones, next-chord notes and targets outside the scale are left out (comparison notes stay). */
  scaleOnly?: boolean;
  /** Degree badges: with note-name labels, mark each root/chord/scale note in the position with its degree from the current chord. */
  badges?: boolean;
};

function labelFor(pc: Pc, a: MarkerArgs, spelled?: Map<Pc, string>): string {
  if (a.labelMode === 'name') return spelled?.get(pc) ?? spellPc(pc, a.keyTonic, a.keyMode);
  if (a.labelMode === 'chord' && a.current && a.current.rootPc !== null) return degreeLabel(pc, a.current.rootPc);
  return degreeLabel(pc, a.keyTonic);
}

export function computeMarkers(a: MarkerArgs): Marker[] {
  const scaleRoot = a.scaleRoot ?? a.keyTonic;
  const scale = new Set(scalePcs(scaleRoot, a.scale));
  const cur = new Set(a.current ? soundingPcs(a.current) : []);
  const nextPcs = new Set(a.showNext && a.next ? a.next.pcs.filter((p) => !cur.has(p)) : []);
  const pos = a.pattern !== undefined ? a.pattern : a.position === 0 ? null : getPosition(scaleRoot, a.scale, a.position);
  const posCells = new Set(pos?.cells.map((c) => c.string + ':' + c.fret));
  const rootPc = a.current ? a.current.rootPc : scaleRoot;
  const guides = new Set(a.guide && a.current ? guideTones(a.current) : []);
  const targets = new Set(a.guide && a.targets && a.next ? guideTones(a.next) : []);
  const spelled = a.current && a.current.rootPc !== null ? chordSpelling(a.current) : undefined;
  const ivPc = a.intervalFrom ? mod12(OPEN_MIDI[a.intervalFrom.string] + a.intervalFrom.fret) : null;
  const arp = new Set(ivPc === null ? [] : arpeggioPcs(ivPc, scale));
  const extras = new Set(a.compare ? scalePcs(scaleRoot, a.compare).filter((p) => !scale.has(p)) : []);
  // Badges only next to note names: degree labels already say it, and interval mode labels from the clicked note.
  const badgeRoot = a.badges && a.labelMode === 'name' && !a.intervalFrom ? (a.current && a.current.rootPc !== null ? a.current.rootPc : scaleRoot) : null;

  const out: Marker[] = [];
  for (let s = 0; s < 6; s++) {
    for (let f = 0; f <= MAX_FRET; f++) {
      const pc = mod12(OPEN_MIDI[s] + f);
      const inScale = scale.has(pc);
      const inCur = cur.has(pc);
      // The next chord's notes, like its targets, only where the hand is.
      const inNext = nextPcs.has(pc) && (!pos || (f >= pos.minFret && f <= pos.maxFret));
      // Next-chord targets only where the hand is: inside the position's fret range (anywhere without a position).
      const isTarget = targets.has(pc) && (!pos || (f >= pos.minFret && f <= pos.maxFret));
      const isExtra = extras.has(pc);
      if (!inScale && !inCur && !inNext && !isTarget && !isExtra) continue;
      if (a.scaleOnly && !inScale && !isExtra) continue;

      let kind: MarkerKind = 'scale';
      if (a.current ? inCur && pc === rootPc : pc === scaleRoot) kind = 'root';
      else if (inCur) kind = 'chord';
      else if ((inNext || isTarget) && !inScale) kind = 'next';
      else if (isExtra) kind = 'extra';

      const inPosition = !pos || (inScale ? posCells.has(s + ':' + f) : f >= pos.minFret && f <= pos.maxFret);
      if (a.view === 'position' && !inPosition) continue;
      if (a.view === 'chordTones' && a.current && kind === 'scale' && !(inNext && inScale) && !(isTarget && inPosition)) continue;
      if (a.view === 'chordTones' && a.current && kind === 'extra') continue;

      const m: Marker = {
        string: s,
        fret: f,
        pc,
        kind,
        outOfScale: !inScale,
        inPosition,
        nextRing: inNext && inScale,
        // Rings only inside the chosen shape: that is where the hand is (everywhere when no position is chosen).
        guide: guides.has(pc) && inCur && inPosition,
        target: isTarget && inPosition,
        interval:
          ivPc === null ? null
          : a.intervalFrom!.string === s && a.intervalFrom!.fret === f ? 'cell'
          : pc === ivPc ? 'octave'
          : arp.has(pc) ? 'arp'
          : 'dim',
        label: ivPc !== null ? degreeLabel(pc, ivPc) : kind === 'extra' ? degreeLabel(pc, scaleRoot) : labelFor(pc, a, inCur ? spelled : undefined),
      };
      if (badgeRoot !== null && inPosition && (kind === 'root' || kind === 'chord' || kind === 'scale')) m.badge = degreeLabel(pc, badgeRoot);
      out.push(m);
    }
  }
  return out;
}
