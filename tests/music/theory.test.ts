import { describe, it, expect } from 'vitest';
import { analyzeChord, chordAnatomy, outOfKeyNotes, arpeggioPcs } from '../../src/music/theory';
import { parseChord, type ChordInfo } from '../../src/music/chords';
import { scalePcs } from '../../src/music/scales';

const c = (s: string): ChordInfo => {
  const r = parseChord(s);
  if ('error' in r) throw new Error(r.error);
  return r;
};
const inAm = (s: string) => analyzeChord(c(s), 9, 'minor');
const inC = (s: string) => analyzeChord(c(s), 0, 'major');

describe('analyzeChord (roman numerals and function)', () => {
  it('A minor diatonic', () => {
    expect(inAm('Am')).toMatchObject({ numeral: 'i', fn: 'T', tag: 'diatonic' });
    expect(inAm('Dm')).toMatchObject({ numeral: 'iv', fn: 'S' });
    expect(inAm('G')).toMatchObject({ numeral: '♭VII', fn: 'D' });
    expect(inAm('F')).toMatchObject({ numeral: '♭VI', fn: 'S' });
    expect(inAm('C')).toMatchObject({ numeral: '♭III', fn: 'T' });
    expect(inAm('Bm7b5')).toMatchObject({ numeral: 'iiø7', fn: 'S' });
  });
  it('minor key V from harmonic minor', () => {
    expect(inAm('E7')).toMatchObject({ numeral: 'V7', fn: 'D', tag: 'harmonicMinor' });
    expect(inAm('E')).toMatchObject({ numeral: 'V', tag: 'harmonicMinor' });
    expect(inAm('G#dim7')).toMatchObject({ numeral: 'vii°7', fn: 'D', tag: 'harmonicMinor' });
  });
  it('C major diatonic with sevenths and suffixes', () => {
    expect(inC('Cmaj7')).toMatchObject({ numeral: 'Imaj7', fn: 'T' });
    expect(inC('Dm7')).toMatchObject({ numeral: 'ii7', fn: 'S' });
    expect(inC('G7')).toMatchObject({ numeral: 'V7', fn: 'D' });
    expect(inC('Am')).toMatchObject({ numeral: 'vi', fn: 'T' });
    expect(inC('Bdim')).toMatchObject({ numeral: 'vii°', fn: 'D' });
    expect(inC('C6')).toMatchObject({ numeral: 'I6' });
    expect(inC('Csus4')).toMatchObject({ numeral: 'Isus' });
    expect(inC('C5')).toMatchObject({ numeral: 'I5' });
  });
  it('secondary dominants', () => {
    expect(inC('A7')).toMatchObject({ numeral: 'V7/ii', fn: 'D', tag: 'secondary' });
    expect(inC('E7')).toMatchObject({ numeral: 'V7/vi', tag: 'secondary' });
    expect(inC('D7')).toMatchObject({ numeral: 'V7/V', tag: 'secondary' });
    expect(inC('B7')).toMatchObject({ numeral: 'V7/iii', tag: 'secondary' });
    expect(inC('F#7')?.tag).toBe('chromatic'); // target B° is diminished
  });
  it('borrowed chords and the rest', () => {
    expect(inC('Fm')).toMatchObject({ numeral: 'iv', fn: 'S', tag: 'borrowed' });
    expect(inC('Bb')).toMatchObject({ numeral: '♭VII', fn: 'S', tag: 'borrowed' });
    expect(inC('Ab')).toMatchObject({ numeral: '♭VI', tag: 'borrowed' });
    expect(inC('Db')).toMatchObject({ numeral: '♭II', fn: null, tag: 'chromatic' });
    expect(analyzeChord(c('N.C.'), 0, 'major')).toBeNull();
  });
});

describe('chordAnatomy', () => {
  const deg = (s: string, k = 9, m: 'major' | 'minor' = 'minor') => chordAnatomy(c(s), k, m)!.tones.map((t) => t.degree);
  it('names chord tones as degrees of the chord root, extensions as 9/11/13', () => {
    expect(deg('Am7')).toEqual(['1', '♭3', '5', '♭7']);
    expect(deg('C9', 0, 'major')).toEqual(['1', '3', '5', '♭7', '9']);
    expect(deg('E7#9')).toEqual(['1', '3', '5', '♭7', '♯9']);
    expect(deg('Csus4', 0, 'major')).toEqual(['1', '4', '5']);
    expect(deg('C6', 0, 'major')).toEqual(['1', '3', '5', '6']);
    expect(deg('Bdim7', 0, 'major')).toEqual(['1', '♭3', '♭5', '𝄫7']);
  });
  it('gives a quality name and marks tones outside the key', () => {
    const a = chordAnatomy(c('E7'), 9, 'minor')!;
    expect(a.quality).toBe('도미넌트 7');
    expect(a.tones.map((t) => t.inKey)).toEqual([true, false, true, true]);
    expect(chordAnatomy(c('Am7'), 9, 'minor')!.quality).toBe('마이너 7');
    expect(chordAnatomy(c('N.C.'), 9, 'minor')).toBeNull();
  });
});

describe('outOfKeyNotes', () => {
  it('explains why a note outside the key is there', () => {
    const e7 = outOfKeyNotes(c('E7'), 9, 'minor');
    expect(e7.map((n) => n.pc)).toEqual([8]);
    expect(e7[0].reason).toContain('하모닉 마이너');
    const a7 = outOfKeyNotes(c('A7'), 0, 'major');
    expect(a7.map((n) => n.pc)).toEqual([1]);
    expect(a7[0].reason).toContain('D');
    expect(outOfKeyNotes(c('Fm'), 0, 'major')[0].reason).toContain('빌려');
    expect(outOfKeyNotes(c('Am7'), 9, 'minor')).toEqual([]);
  });
});

describe('arpeggioPcs', () => {
  it('stacks 1-3-5-7 from a note using the notes of the scale', () => {
    const penta = new Set(scalePcs(9, 'minorPentatonic'));
    expect(arpeggioPcs(9, penta)).toEqual([9, 0, 4, 7]); // A C E G
    expect(arpeggioPcs(0, penta)).toEqual([0, 4, 7, 9]); // C E G A (no 7th → 6th)
    expect(arpeggioPcs(4, new Set(scalePcs(0, 'major')))).toEqual([4, 7, 11, 2]); // E G B D
  });
});
