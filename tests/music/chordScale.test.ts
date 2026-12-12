import { describe, it, expect } from 'vitest';
import { chordScaleFor } from '../../src/music/chordScale';
import { parseChord, type ChordInfo } from '../../src/music/chords';

const chord = (s: string): ChordInfo => {
  const r = parseChord(s);
  if ('error' in r) throw new Error(r.error);
  return r;
};
const A = 9, C = 0;
const mode = (s: string, tonic = A, km: 'major' | 'minor' = 'minor') => chordScaleFor(chord(s), tonic, km, 'mode');
const penta = (s: string, tonic = A, km: 'major' | 'minor' = 'minor') => chordScaleFor(chord(s), tonic, km, 'penta');

describe('chordScaleFor — modes', () => {
  it('diatonic chords in A minor get the mode of the key on their root', () => {
    expect(mode('Am')).toEqual({ root: 9, scale: 'naturalMinor' });
    expect(mode('Am7')).toEqual({ root: 9, scale: 'naturalMinor' });
    expect(mode('Dm')).toEqual({ root: 2, scale: 'dorian' });
    expect(mode('Em')).toEqual({ root: 4, scale: 'phrygian' });
    expect(mode('F')).toEqual({ root: 5, scale: 'lydian' });
    expect(mode('Fmaj7')).toEqual({ root: 5, scale: 'lydian' });
    expect(mode('G')).toEqual({ root: 7, scale: 'mixolydian' });
    expect(mode('C')).toEqual({ root: 0, scale: 'major' });
    expect(mode('Bm7b5')).toEqual({ root: 11, scale: 'locrian' });
  });
  it('the major V of a minor key gets phrygian dominant', () => {
    expect(mode('E7')).toEqual({ root: 4, scale: 'phrygianDominant' });
    expect(mode('E')).toEqual({ root: 4, scale: 'phrygianDominant' });
  });
  it('diatonic chords in C major', () => {
    expect(mode('G7', C, 'major')).toEqual({ root: 7, scale: 'mixolydian' });
    expect(mode('Dm7', C, 'major')).toEqual({ root: 2, scale: 'dorian' });
    expect(mode('Am', C, 'major')).toEqual({ root: 9, scale: 'naturalMinor' });
  });
  it('non-diatonic chords fall back on their quality', () => {
    expect(mode('D7', C, 'major')).toEqual({ root: 2, scale: 'mixolydian' });
    expect(mode('Fm', C, 'major')).toEqual({ root: 5, scale: 'dorian' });
    expect(mode('CmMaj7', C, 'major')).toEqual({ root: 0, scale: 'melodicMinor' });
    expect(mode('Bb', C, 'major')).toEqual({ root: 10, scale: 'mixolydian' }); // ♭VII borrowed from C aeolian
    expect(mode('Dsus4', A, 'minor')).toEqual({ root: 2, scale: 'dorian' }); // D G A is diatonic to A minor
    expect(mode('Bbsus4', C, 'major')).toEqual({ root: 10, scale: 'mixolydian' });
    expect(mode('F#m7b5', C, 'major')).toEqual({ root: 6, scale: 'locrian' });
  });
  it('a 7#9 is a dominant chord, not a minor one', () => {
    expect(mode('E7#9')).toEqual({ root: 4, scale: 'phrygianDominant' });
    expect(mode('C7#9', C, 'major')).toEqual({ root: 0, scale: 'blues' });
    expect(penta('E7#9', 4, 'major')).toEqual({ root: 4, scale: 'minorPentatonic' }); // the Hendrix chord: the ♯9 is the minor 3rd
  });
  it('a diminished seventh gets the harmonic minor a half step above', () => {
    expect(mode('G#dim7')).toEqual({ root: 9, scale: 'harmonicMinor' });
  });
  it('augmented chords and N.C. keep the key scale (null)', () => {
    expect(mode('Caug', C, 'major')).toBeNull();
    expect(mode('N.C.')).toBeNull();
  });
});

describe('chordScaleFor — audit fixes', () => {
  it('non-diatonic major triads take the mode their origin implies', () => {
    expect(mode('D', C, 'major')).toEqual({ root: 2, scale: 'mixolydian' }); // V/V
    expect(mode('G', 2, 'minor')).toEqual({ root: 7, scale: 'mixolydian' }); // dorian IV
    expect(mode('E', 11, 'minor')).toEqual({ root: 4, scale: 'mixolydian' }); // Hotel California IV
    expect(mode('C', 4, 'major')).toEqual({ root: 0, scale: 'lydian' }); // Hey Joe ♭VI
    expect(mode('Ab', C, 'major')).toEqual({ root: 8, scale: 'lydian' });
    expect(mode('Bb', A, 'minor')).toEqual({ root: 10, scale: 'lydian' }); // ♭II
  });
  it('dominants with ♭9/♭13 or resolving to a minor chord get phrygian dominant', () => {
    expect(mode('E7b9', C, 'major')).toEqual({ root: 4, scale: 'phrygianDominant' });
    expect(mode('A7', C, 'major')).toEqual({ root: 9, scale: 'phrygianDominant' }); // V7/ii
    expect(mode('D7', C, 'major')).toEqual({ root: 2, scale: 'mixolydian' }); // V7/V (major target)
    expect(mode('G7#5', C, 'major')).toEqual({ root: 7, scale: 'phrygianDominant' });
  });
});

describe('chordScaleFor — pentatonic', () => {
  it('minor chords get the minor pentatonic on their root, major and dominant chords the major pentatonic', () => {
    expect(penta('Am')).toEqual({ root: 9, scale: 'minorPentatonic' });
    expect(penta('Dm7')).toEqual({ root: 2, scale: 'minorPentatonic' });
    expect(penta('G7')).toEqual({ root: 7, scale: 'majorPentatonic' });
    expect(penta('F')).toEqual({ root: 5, scale: 'majorPentatonic' });
  });
  it('half-diminished and diminished chords use the minor pentatonic on the ♭3 (no clash with the ♭5)', () => {
    expect(penta('Bm7b5')).toEqual({ root: 2, scale: 'minorPentatonic' });
  });
  it('chords without a third (power, sus) take the third the key gives them', () => {
    expect(penta('E5', 4, 'minor')).toEqual({ root: 4, scale: 'minorPentatonic' });
    expect(penta('A5', 4, 'minor')).toEqual({ root: 9, scale: 'minorPentatonic' });
    expect(penta('G5', 4, 'minor')).toEqual({ root: 7, scale: 'majorPentatonic' });
    expect(penta('Csus4', C, 'major')).toEqual({ root: 0, scale: 'majorPentatonic' });
    expect(penta('Dsus4', C, 'major')).toEqual({ root: 2, scale: 'minorPentatonic' });
  });
  it('N.C. and augmented keep the key scale', () => {
    expect(penta('N.C.')).toBeNull();
    expect(penta('Caug')).toBeNull();
    expect(penta('C7#5', C, 'major')).toBeNull(); // the major pentatonic's natural 5 would clash with the ♯5
  });
});
