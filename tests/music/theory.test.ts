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
    expect(inC('Db')).toMatchObject({ numeral: '♭II', fn: 'S', tag: 'neapolitan' });
    expect(inC('Gb')).toMatchObject({ fn: null, tag: 'chromatic' });
    expect(analyzeChord(c('N.C.'), 0, 'major')).toBeNull();
  });
});

describe('review fixes', () => {
  const inA = (s: string) => analyzeChord(c(s), 9, 'major');
  it('blues: dominant I7 and IV7 in a major key are tonic and subdominant, not secondary', () => {
    expect(inA('A7')).toMatchObject({ numeral: 'I7', fn: 'T', tag: 'blues' });
    expect(inA('D7')).toMatchObject({ numeral: 'IV7', fn: 'S', tag: 'blues' });
    expect(inA('E7')).toMatchObject({ numeral: 'V7', fn: 'D' });
    expect(outOfKeyNotes(c('A7'), 9, 'major')[0].reason).toContain('블루스');
    expect(outOfKeyNotes(c('D7'), 9, 'major')[0].reason).toContain('블루스');
  });
  it('maj7 chords are never secondary dominants; plain triads try borrowed first', () => {
    expect(inC('Cmaj7#11')?.tag).not.toBe('secondary');
    expect(inAm('Amaj7')?.tag).not.toBe('secondary');
    expect(inAm('A')).toMatchObject({ tag: 'borrowed', fn: 'T' });
    expect(inAm('D')).toMatchObject({ numeral: 'IV', tag: 'borrowed', fn: 'S' });
    expect(inAm('D7')).toMatchObject({ numeral: 'IV7', tag: 'borrowed', fn: 'S' });
    expect(inC('E')).toMatchObject({ numeral: 'V/vi', tag: 'secondary' });
  });
  it('diminished passing chords lead to the chord a half step above', () => {
    expect(inC('C#dim7')).toMatchObject({ numeral: 'vii°7/ii', fn: 'D', tag: 'secondary' });
    expect(inC('D#dim7')).toMatchObject({ numeral: 'vii°7/iii', tag: 'secondary' });
    expect(inC('Bdim7')).toMatchObject({ numeral: 'vii°7', fn: 'D' });
    expect(outOfKeyNotes(c('D#dim7'), 0, 'major').find((n) => n.pc === 3)?.reason).toContain('이끎음');
  });
  it('altered chord tones get their own reason, never "borrowed"', () => {
    expect(outOfKeyNotes(c('Caug'), 0, 'major')[0].reason).toContain('♯5');
    expect(outOfKeyNotes(c('Gaug'), 0, 'major')[0].reason).toContain('♯5');
    const r = outOfKeyNotes(c('C7#9#11'), 9, 'minor');
    expect(r.find((n) => n.pc === 6)?.reason).toContain('♯11');
    expect(r.find((n) => n.pc === 3)?.reason).toContain('♯9');
    expect(outOfKeyNotes(c('A7'), 0, 'major').find((n) => n.pc !== 1)?.reason ?? '').not.toContain('빌려');
  });
  it('spells chord tones from the chord root', () => {
    const names = (s: string, k: number, m: 'major' | 'minor') => chordAnatomy(c(s), k, m)!.tones.map((t) => t.name);
    expect(names('Bb', 0, 'major')).toEqual(['B♭', 'D', 'F']);
    expect(names('Fm', 0, 'major')).toEqual(['F', 'A♭', 'C']);
    expect(names('Ab', 7, 'major')).toEqual(['A♭', 'C', 'E♭']);
    expect(names('E7', 9, 'minor')).toEqual(['E', 'G♯', 'B', 'D']);
  });
  it('extensions over a seventh read as 9 and 11', () => {
    expect(chordAnatomy(c('C11'), 0, 'major')!.tones.map((t) => t.degree)).toEqual(['1', '5', '♭7', '9', '11']);
    expect(chordAnatomy(c('C9sus4'), 0, 'major')!.tones.map((t) => t.degree)).toEqual(['1', '5', '♭7', '9', '11']);
  });
});

describe('theory audit fixes', () => {
  it('blues entered in a minor key: dominant I7 is still the blues tonic', () => {
    expect(inAm('A7')).toMatchObject({ numeral: 'I7', fn: 'T', tag: 'blues' });
    expect(analyzeChord(c('E7'), 4, 'minor')).toMatchObject({ numeral: 'I7', fn: 'T', tag: 'blues' });
  });
  it('altered dominants on V keep their dominant function', () => {
    expect(inC('G7b9')).toMatchObject({ numeral: 'V7', fn: 'D' });
    expect(inC('G7#5')?.fn).toBe('D');
    expect(inAm('E7#5')?.fn).toBe('D');
  });
  it('minor tonic with a major 6th or 7th is still the tonic', () => {
    expect(inAm('Am6')).toMatchObject({ fn: 'T', tag: 'melodicMinor' });
    expect(inAm('AmMaj7')).toMatchObject({ fn: 'T', tag: 'melodicMinor' });
  });
  it('I7 heading to a plain IV reads as V7/IV; to IV7 it stays blues', () => {
    expect(analyzeChord(c('C7'), 0, 'major', c('F'))).toMatchObject({ numeral: 'V7/IV', tag: 'secondary' });
    expect(analyzeChord(c('C7'), 0, 'major', c('F7'))).toMatchObject({ numeral: 'I7', tag: 'blues' });
    expect(analyzeChord(c('C7'), 0, 'major')).toMatchObject({ tag: 'blues' });
  });
  it('reasons agree with the header when I7 heads to IV', () => {
    const r = outOfKeyNotes(c('C7'), 0, 'major', c('F'));
    expect(r[0].reason).not.toContain('블루스');
    expect(r[0].reason).toContain('V7/IV');
  });
  it('augmented sevenths keep their + in numeral and name', () => {
    expect(inC('C7#5')?.numeral).toBe('I+7');
    expect(chordAnatomy(c('C7#5'), 0, 'major')!.quality).toBe('오그먼트 7');
  });
  it('double accidentals fall back to the plain name', () => {
    expect(chordAnatomy(c('E7#9'), 9, 'minor')!.tones.find((t) => t.pc === 7)?.name).toBe('G');
  });
  it('the most telling reason comes first', () => {
    const r = outOfKeyNotes(c('C7#9#11'), 9, 'minor');
    expect(r[r.length - 1].reason).toContain('구성음');
  });
});

describe('polish', () => {
  it('slash chords: the bass is named as a key degree; F/G works as the dominant', () => {
    expect(inC('C/E')).toMatchObject({ numeral: 'I', bass: '3', fn: 'T' });
    expect(inC('F/G')).toMatchObject({ numeral: 'IV', bass: '5', fn: 'D' });
    expect(inC('C')?.bass).toBeUndefined();
    const a = chordAnatomy(c('F/G'), 0, 'major')!;
    expect(a.tones.find((t) => t.pc === 7)).toMatchObject({ bass: true, degree: '9' });
    expect(outOfKeyNotes(c('Am/G#'), 9, 'minor').map((n) => n.pc)).toEqual([8]);
  });
  it('a slash bass never changes the chord type; its degree follows the written letter', () => {
    expect(inC('C/Bb')).toMatchObject({ numeral: 'I', bass: '♭7', tag: 'diatonic' });
    expect(inC('E/G#')?.bass).toBe('♯5');
    expect(inC('A/C#')?.bass).toBe('♯1');
  });
  it('Neapolitan and tritone substitute get a function', () => {
    expect(inC('Db')).toMatchObject({ fn: 'S', tag: 'neapolitan' });
    expect(inC('Db7')).toMatchObject({ fn: 'D', tag: 'tritoneSub' });
  });
  it('power and sus chords take the case of the key triad on that degree', () => {
    expect(inC('E5')?.numeral).toBe('iii5');
    expect(inC('Dsus4')?.numeral).toBe('iisus');
    expect(inC('G5')?.numeral).toBe('V5');
  });
  it('a 7sus4 names its suspended note 4, not 11', () => {
    expect(chordAnatomy(c('G7sus4'), 0, 'major')!.tones.map((t) => t.degree)).toEqual(['1', '4', '5', '♭7']);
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
