import { MAX_FRET, OPEN_MIDI, mod12, type Pc } from './notes';
import { pentatonicOf, scalePcs, type ScaleType } from './scales';

export type Cell = { string: number; fret: number };
export type Position = { cells: Cell[]; minFret: number; maxFret: number };
export type PositionNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** box: the 5 pentatonic-based (CAGED) positions; 3nps: 7 three-notes-per-string patterns (7-note scales only). */
export type PositionSystem = 'box' | '3nps';

type Note = Cell & { midi: number };

const LOW_E = 5;

function nextScaleMidi(midi: number, pcs: Set<Pc>): number {
  let m = midi + 1;
  while (!pcs.has(mod12(m))) m++;
  return m;
}

function pentatonicBox(rootPc: Pc, type: ScaleType, n: PositionNumber): Note[] {
  const pcsInOrder = scalePcs(rootPc, pentatonicOf(type));
  const pcs = new Set(pcsInOrder);
  const startFret = mod12(pcsInOrder[n - 1] - 4);
  const notes: Note[] = [];
  let midi = OPEN_MIDI[LOW_E] + startFret;
  for (let s = LOW_E; s >= 0; s--) {
    const first = s === LOW_E ? midi : nextScaleMidi(midi, pcs);
    const second = nextScaleMidi(first, pcs);
    notes.push({ string: s, fret: first - OPEN_MIDI[s], midi: first });
    notes.push({ string: s, fret: second - OPEN_MIDI[s], midi: second });
    midi = second;
  }
  if (notes.some((c) => c.fret < 0)) {
    for (const c of notes) {
      c.fret += 12;
      c.midi += 12;
    }
  }
  return notes;
}

function span(frets: number[]): number {
  return Math.max(...frets) - Math.min(...frets);
}

function addExtraNotes(box: Note[], rootPc: Pc, type: ScaleType): Note[] {
  const all = new Set(scalePcs(rootPc, type));
  const sorted = [...box].sort((a, b) => a.midi - b.midi);
  const minF = Math.min(...box.map((c) => c.fret));
  const maxF = Math.max(...box.map((c) => c.fret));
  const center = (minF + maxF) / 2;
  const result: Note[] = [...box];
  const fretsOn = (s: number) => result.filter((c) => c.string === s).map((c) => c.fret);

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    for (let m = a.midi + 1; m < b.midi; m++) {
      if (!all.has(mod12(m))) continue;
      if (a.string === b.string) {
        result.push({ string: a.string, fret: m - OPEN_MIDI[a.string], midi: m });
        continue;
      }
      // Candidates: the lower string (a) or the higher string (b). Lower string wins ties.
      const candidates = [a.string, b.string]
        .map((s) => ({ string: s, fret: m - OPEN_MIDI[s], midi: m }))
        .filter((c) => c.fret >= 0);
      candidates.sort((x, y) => {
        const sx = span([...fretsOn(x.string), x.fret]);
        const sy = span([...fretsOn(y.string), y.fret]);
        if (sx !== sy) return sx - sy;
        const dx = Math.abs(x.fret - center);
        const dy = Math.abs(y.fret - center);
        if (dx !== dy) return dx - dy;
        return y.string - x.string;
      });
      result.push(candidates[0]);
    }
  }
  return result;
}

/** Diatonic modes: semitones above the parent major's root. They reuse its cells, so a chord change inside one key keeps the hand still. */
const MODE_OFFSET: Partial<Record<ScaleType, number>> = { dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, locrian: 11 };
const MAJOR_PENTA_DEGREES = [0, 2, 4, 7, 9];
const MINOR_PENTA_DEGREES = [0, 3, 5, 7, 10];

/** Position 1 of a scale rooted on `offset` within the parent is the parent box whose 6th string starts at or just below that root. */
function rotated(offset: number, degrees: number[], n: PositionNumber): PositionNumber {
  let k = 0;
  degrees.forEach((d, i) => {
    if (d <= offset) k = i;
  });
  return (((k + n - 1) % 5) + 1) as PositionNumber;
}

/** Moves the given scale degrees (relative to root) up a semitone: same string if the span stays ≤ 4 frets, else a neighbouring string. */
function raise(notes: Note[], rootPc: Pc, degrees: number[]): Note[] {
  const out = notes.map((c) => ({ ...c }));
  for (const c of out) {
    if (!degrees.includes(mod12(c.midi - rootPc))) continue;
    const midi = c.midi + 1;
    const fits = (s: number, fret: number) => {
      if (s < 0 || s > 5 || fret < 0) return false;
      const others = out.filter((o) => o !== c && o.string === s);
      if (others.some((o) => o.fret === fret)) return false;
      const frets = [...others.map((o) => o.fret), fret];
      return Math.max(...frets) - Math.min(...frets) <= 4;
    };
    const target = [c.string, c.string - 1, c.string + 1].find((s) => fits(s, midi - OPEN_MIDI[s])) ?? c.string;
    c.string = target;
    c.fret = midi - OPEN_MIDI[target];
    c.midi = midi;
  }
  return out;
}

function buildNotes(rootPc: Pc, type: ScaleType, n: PositionNumber): Note[] {
  const mode = MODE_OFFSET[type];
  if (mode !== undefined) return buildNotes(mod12(rootPc - mode), 'major', rotated(mode, MAJOR_PENTA_DEGREES, n));
  switch (type) {
    case 'minorPentatonic':
    case 'majorPentatonic':
      return pentatonicBox(rootPc, type, n);
    case 'harmonicMinor':
      return raise(buildNotes(rootPc, 'naturalMinor', n), rootPc, [10]);
    case 'melodicMinor':
      return raise(buildNotes(rootPc, 'naturalMinor', n), rootPc, [8, 10]);
    case 'phrygianDominant':
      return buildNotes(mod12(rootPc + 5), 'harmonicMinor', rotated(7, MINOR_PENTA_DEGREES, n));
    default:
      return addExtraNotes(pentatonicBox(rootPc, type, n), rootPc, type);
  }
}

function toPosition(notes: Note[]): Position {
  const cells = notes.map(({ string, fret }) => ({ string, fret }));
  const frets = cells.map((c) => c.fret);
  return { cells, minFret: Math.min(...frets), maxFret: Math.max(...frets) };
}

function threeNps(rootPc: Pc, type: ScaleType, n: PositionNumber): Note[] {
  const ordered = scalePcs(rootPc, type);
  const pcs = new Set(ordered);
  const notes: Note[] = [];
  let midi = OPEN_MIDI[LOW_E] + mod12(ordered[n - 1] - OPEN_MIDI[LOW_E]);
  for (let s = LOW_E; s >= 0; s--) {
    for (let i = 0; i < 3; i++) {
      if (s !== LOW_E || i > 0) midi = nextScaleMidi(midi, pcs);
      notes.push({ string: s, fret: midi - OPEN_MIDI[s], midi });
    }
  }
  if (notes.some((c) => c.fret < 0)) for (const c of notes) c.fret += 12;
  return notes;
}

export function effectiveSystem(system: PositionSystem, type: ScaleType): PositionSystem {
  return system === '3nps' && scalePcs(0, type).length === 7 ? '3nps' : 'box';
}

export function positionCount(system: PositionSystem, type: ScaleType): number {
  return effectiveSystem(system, type) === '3nps' ? 7 : 5;
}

/** Keeps a position choice (0 = whole neck) inside 0…count. */
export function clampPosition(p: number, count: number): 0 | PositionNumber {
  return Math.max(0, Math.min(count, Math.round(p))) as 0 | PositionNumber;
}

/** ←/→: 1 … count, then 0 (whole neck), wrapping. */
export function stepPosition(p: number, delta: 1 | -1, count: number): 0 | PositionNumber {
  return (((clampPosition(p, count) + delta) % (count + 1)) + count + 1) % (count + 1) as 0 | PositionNumber;
}

/** The shapes of the same scale sitting just below and just above `pattern` on the neck (for connecting positions). */
export function neighbourPatterns(rootPc: Pc, type: ScaleType, system: PositionSystem, pattern: Position | null): Position[] {
  if (!pattern) return [];
  const centre = (p: Position) => (p.minFret + p.maxFret) / 2;
  const c = centre(pattern);
  let below: Position | null = null;
  let above: Position | null = null;
  for (let n = 1; n <= positionCount(system, type); n++) {
    const base = getPattern(rootPc, type, system, n as PositionNumber);
    for (const by of [-12, 0, 12]) {
      if (base.minFret + by < 0 || base.maxFret + by > MAX_FRET) continue;
      const p = { cells: base.cells.map((x) => ({ ...x, fret: x.fret + by })), minFret: base.minFret + by, maxFret: base.maxFret + by };
      const pc = centre(p);
      if (pc < c - 0.25 && (!below || pc > centre(below))) below = p;
      if (pc > c + 0.25 && (!above || pc < centre(above))) above = p;
    }
  }
  return [below, above].filter((p): p is Position => p !== null);
}

export function getPattern(rootPc: Pc, type: ScaleType, system: PositionSystem, n: PositionNumber): Position {
  if (effectiveSystem(system, type) === '3nps') return toPosition(threeNps(rootPc, type, n));
  return getPosition(rootPc, type, Math.min(n, 5) as PositionNumber);
}

export function getPosition(rootPc: Pc, type: ScaleType, n: PositionNumber): Position {
  const notes = buildNotes(rootPc, type, n);
  const cells = notes.map(({ string, fret }) => ({ string, fret }));
  const frets = cells.map((c) => c.fret);
  return { cells, minFret: Math.min(...frets), maxFret: Math.max(...frets) };
}
