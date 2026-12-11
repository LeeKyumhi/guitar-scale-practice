import { OPEN_MIDI, mod12, type Pc } from './notes';
import { pentatonicOf, scalePcs, type ScaleType } from './scales';

export type Cell = { string: number; fret: number };
export type Position = { cells: Cell[]; minFret: number; maxFret: number };
export type PositionNumber = 1 | 2 | 3 | 4 | 5;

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

export function getPosition(rootPc: Pc, type: ScaleType, n: PositionNumber): Position {
  let notes = pentatonicBox(rootPc, type, n);
  if (type === 'major' || type === 'naturalMinor') notes = addExtraNotes(notes, rootPc, type);
  const cells = notes.map(({ string, fret }) => ({ string, fret }));
  const frets = cells.map((c) => c.fret);
  return { cells, minFret: Math.min(...frets), maxFret: Math.max(...frets) };
}
