import { describe, it, expect } from 'vitest';
import { scaleTones, relativeOf, positionText, relativeRootName } from '../../src/music/scaleInfo';
import { parseChord, type ChordInfo } from '../../src/music/chords';
import { getPosition } from '../../src/music/positions';
const chord = (s: string) => parseChord(s) as ChordInfo;

describe('scaleTones', () => {
  it('A minor pentatonic over Am: formula order, chord tones lit', () => {
    expect(scaleTones(9, 'minorPentatonic', 9, 'minor', chord('Am'))).toEqual([
      { pc: 9, name: 'A', degree: '1', inChord: true }, { pc: 0, name: 'C', degree: '♭3', inChord: true },
      { pc: 2, name: 'D', degree: '4', inChord: false }, { pc: 4, name: 'E', degree: '5', inChord: true },
      { pc: 7, name: 'G', degree: '♭7', inChord: false },
    ]);
  });
  it('no chord or N.C.: nothing lit', () => {
    expect(scaleTones(9, 'minorPentatonic', 9, 'minor', null).some((t) => t.inChord)).toBe(false);
    expect(scaleTones(9, 'minorPentatonic', 9, 'minor', { symbol: 'N.C.', rootPc: null, pcs: [] }).some((t) => t.inChord)).toBe(false);
  });
  it('D dorian in A minor: degrees from D', () => {
    expect(scaleTones(2, 'dorian', 9, 'minor', null).map((t) => t.name + t.degree).join(' ')).toBe('D1 E2 F♭3 G4 A5 B6 C♭7');
  });
  it('slash chord bass is lit too', () => {
    expect(scaleTones(0, 'majorPentatonic', 0, 'major', chord('C/D')).find((t) => t.pc === 2)!.inChord).toBe(true);
  });
  it('flat key spells with flats', () => {
    expect(scaleTones(2, 'naturalMinor', 2, 'minor', null).map((t) => t.name)).toContain('B♭');
  });
});

describe('relativeOf', () => {
  it.each([
    ['minorPentatonic', 9, { label: '나란한조', root: 0, scale: 'majorPentatonic' }],
    ['majorPentatonic', 0, { label: '나란한조', root: 9, scale: 'minorPentatonic' }],
    ['naturalMinor', 9, { label: '나란한조', root: 0, scale: 'major' }],
    ['major', 0, { label: '나란한조', root: 9, scale: 'naturalMinor' }],
    ['dorian', 2, { label: '같은 음', root: 0, scale: 'major' }],
    ['phrygian', 4, { label: '같은 음', root: 0, scale: 'major' }],
    ['lydian', 5, { label: '같은 음', root: 0, scale: 'major' }],
    ['mixolydian', 7, { label: '같은 음', root: 0, scale: 'major' }],
    ['locrian', 11, { label: '같은 음', root: 0, scale: 'major' }],
  ] as const)('%s on %i', (scale, root, rel) => expect(relativeOf(root, scale)).toEqual(rel));
  it.each(['blues', 'harmonicMinor', 'melodicMinor', 'phrygianDominant'] as const)('%s has none', (s) => expect(relativeOf(9, s)).toBeNull());
});

describe('positionText', () => {
  const p1 = getPosition(9, 'minorPentatonic', 1);
  it('numbered, nearest shape and whole neck', () => {
    expect(positionText(1, p1, true)).toBe('1 · 5–8프렛');
    expect(positionText(1, p1, false)).toBe('5–8프렛');
    expect(positionText(0, null, true)).toBe('전체');
  });
});

describe('spelling in a following view (final review)', () => {
  it('root and chord tones are spelled like the title and the fretboard: A♭ chord in C major', () => {
    const names = scaleTones(8, 'majorPentatonic', 0, 'major', chord('A♭'));
    expect(names[0].name).toBe('A♭');
    expect(names.find((t) => t.pc === 3)!.name).toBe('E♭');
  });
  it('A7 in D minor: the chord\'s 3rd reads C♯, as on the fretboard', () => {
    expect(scaleTones(9, 'majorPentatonic', 2, 'minor', chord('A7')).find((t) => t.pc === 1)!.name).toBe('C♯');
  });
  it('relative root is spelled from the scale root by interval', () => {
    expect(relativeRootName('B♭', relativeOf(10, 'mixolydian')!, 10, 0, 'major')).toBe('E♭');
    expect(relativeRootName('A', relativeOf(9, 'majorPentatonic')!, 9, 2, 'minor')).toBe('F♯');
    expect(relativeRootName('A', relativeOf(9, 'minorPentatonic')!, 9, 9, 'minor')).toBe('C');
    expect(relativeRootName('E♭', relativeOf(3, 'major')!, 3, 3, 'major')).toBe('C');
  });
});
