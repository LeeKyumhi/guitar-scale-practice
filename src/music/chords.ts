import { Chord, Note } from '@tonaljs/tonal';
import type { Pc } from './notes';

export type ChordInfo =
  | { symbol: string; rootPc: Pc; pcs: Pc[]; /** Slash-chord bass; pcs stay the chord itself, so the bass never changes its type. */ bass?: Pc }
  | { symbol: 'N.C.'; rootPc: null; pcs: Pc[]; bass?: undefined };

export function isNoChord(c: ChordInfo): c is Extract<ChordInfo, { rootPc: null }> {
  return c.rootPc === null;
}

export function parseChord(symbol: string): ChordInfo | { error: string } {
  const s = symbol.trim();
  if (/^n\.?c\.?$/i.test(s)) return { symbol: 'N.C.', rootPc: null, pcs: [] };
  const whole = Chord.get(s.replace(/♯/g, '#').replace(/♭/g, 'b'));
  if (!whole.empty && whole.tonic && /^[A-G]/.test(s) && /6\/9/.test(s)) {
    const pcs = [...new Set(whole.notes.map((n) => Note.chroma(n)!))];
    return { symbol: s, rootPc: Note.chroma(whole.tonic)!, pcs };
  }
  const [main, ...rest] = s.split('/');
  if (rest.length > 1 || (rest.length === 1 && !/^[A-G](#{1,2}|b{1,2}|♯|♭)?$/.test(rest[0]))) {
    return { error: `알 수 없는 코드: ${s}` };
  }
  const normalized = main.replace(/♯/g, '#').replace(/♭/g, 'b');
  const chord = Chord.get(normalized);
  if (!main || chord.empty || !chord.tonic) return { error: `알 수 없는 코드: ${s}` };
  const pcs = [...new Set(chord.notes.map((n) => Note.chroma(n)!))];
  if (rest.length === 1) {
    const bass = Note.chroma(rest[0].replace(/♯/g, '#').replace(/♭/g, 'b'))!;
    return { symbol: s, rootPc: Note.chroma(chord.tonic)!, pcs, bass };
  }
  return { symbol: s, rootPc: Note.chroma(chord.tonic)!, pcs };
}

/** A slash bass that is not one of the chord's notes (G in F/G; none for the inversion C/E). */
export function foreignBass(c: ChordInfo): Pc | undefined {
  return c.bass !== undefined && !c.pcs.includes(c.bass) ? c.bass : undefined;
}

/** The notes that sound: the chord plus a foreign bass. */
export function soundingPcs(c: ChordInfo): Pc[] {
  const b = foreignBass(c);
  return b === undefined ? c.pcs : [...c.pcs, b];
}

export function sameChord(a: ChordInfo | null, b: ChordInfo | null): boolean {
  if (!a || !b) return a === b;
  if (a.rootPc !== b.rootPc) return false;
  if (foreignBass(a) !== foreignBass(b)) return false;
  const x = [...a.pcs].sort((p, q) => p - q).join(',');
  const y = [...b.pcs].sort((p, q) => p - q).join(',');
  return x === y;
}

/** The notes that define the chord's sound: its third (or suspended 4th/2nd) and its seventh (or sixth). */
export function guideTones(c: ChordInfo): Pc[] {
  if (c.rootPc === null) return [];
  const root = c.rootPc;
  const has = new Set(c.pcs.map((p) => (((p - root) % 12) + 12) % 12));
  const third = [4, 3, 5, 2].find((i) => has.has(i));
  const seventh = [10, 11, 9].find((i) => has.has(i));
  return [third, seventh].filter((i): i is number => i !== undefined).map((i) => (root + i) % 12);
}
