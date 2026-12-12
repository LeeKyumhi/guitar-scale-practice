import type { ChordInfo } from './chords';
import { chordScaleFor, type ScaleChoice } from './chordScale';
import { MAX_FRET, type KeyMode, type Pc } from './notes';
import { clampPosition, getPattern, positionCount, type Position, type PositionNumber, type PositionSystem } from './positions';
import type { ScaleType } from './scales';

/** key: the key's scale all the time; penta / mode: the scale follows each chord. */
export type Follow = 'key' | 'penta' | 'mode';
/** Per-chord choices keyed by chord symbol as written in the progression. */
export type ChordScaleMap = Record<string, ScaleChoice>;

export type ActiveArgs = {
  keyTonic: Pc;
  keyMode: KeyMode;
  scale: ScaleType;
  position: 0 | PositionNumber;
  follow: Follow;
  chordScales?: ChordScaleMap;
  current: ChordInfo | null;
  system?: PositionSystem;
};

export type ActiveView = { root: Pc; scale: ScaleType; pattern: Position | null; source: 'key' | 'auto' | 'custom' };

const centreOf = (p: Position) => (p.minFret + p.maxFret) / 2;

function shifted(p: Position, by: number): Position {
  return { cells: p.cells.map((c) => ({ ...c, fret: c.fret + by })), minFret: p.minFret + by, maxFret: p.maxFret + by };
}

/** The shape of a scale (any position, also an octave up or down) whose centre is closest to `anchor`. Ties: lower on the neck. */
export function nearestPattern(root: Pc, scale: ScaleType, anchor: number, system: PositionSystem = 'box'): Position {
  // Ties are broken by where the shape sits on the neck, never by its number: modes of one key number
  // the same shapes differently, and the hand must not move when only the chord's root changes.
  const candidates: { p: Position; d: number }[] = [];
  for (let n = 1; n <= positionCount(system, scale); n++) {
    const p = getPattern(root, scale, system, n as PositionNumber);
    for (const by of [-12, 0, 12]) {
      if (p.minFret + by < 0 || p.maxFret + by > MAX_FRET) continue;
      candidates.push({ p: shifted(p, by), d: Math.abs(centreOf(p) + by - anchor) });
    }
  }
  candidates.sort((x, y) => (Math.abs(x.d - y.d) > 1e-9 ? x.d - y.d : x.p.minFret - y.p.minFret || x.p.maxFret - y.p.maxFret));
  return candidates[0].p;
}

/** What the fretboard shows right now: which scale, on which root, in which shape. */
export function activeView(a: ActiveArgs): ActiveView {
  const system = a.system ?? 'box';
  const pos = clampPosition(a.position, positionCount(system, a.scale));
  const keyPattern = pos === 0 ? null : getPattern(a.keyTonic, a.scale, system, pos);
  const keyView: ActiveView = { root: a.keyTonic, scale: a.scale, pattern: keyPattern, source: 'key' };
  const cur = a.current;
  if (a.follow === 'key' || !cur || cur.rootPc === null) return keyView;

  const custom = a.chordScales?.[cur.symbol];
  const choice = custom ?? chordScaleFor(cur, a.keyTonic, a.keyMode, a.follow);
  if (!choice) return keyView;
  const source = custom ? 'custom' : 'auto';
  if (choice.root === a.keyTonic && choice.scale === a.scale) return { ...keyView, source };
  const pattern = keyPattern ? nearestPattern(choice.root, choice.scale, centreOf(keyPattern), system) : null;
  return { root: choice.root, scale: choice.scale, pattern, source };
}
