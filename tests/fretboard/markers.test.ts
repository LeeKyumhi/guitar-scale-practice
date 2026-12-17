import { describe, it, expect } from 'vitest';
import { computeMarkers, nextLabelMode, type Marker } from '../../src/fretboard/markers';
import { parseChord, type ChordInfo } from '../../src/music/chords';
import { OPEN_MIDI, MAX_FRET } from '../../src/music/notes';

const chord = (s: string): ChordInfo => {
  const r = parseChord(s);
  if ('error' in r) throw new Error(r.error);
  return r;
};
const base = {
  keyTonic: 9, keyMode: 'minor' as const, scale: 'minorPentatonic' as const, position: 1 as const,
  labelMode: 'name' as const, current: null, next: null, showNext: false, view: 'all' as const,
};
const at = (ms: Marker[], s: number, f: number) => ms.find((m) => m.string === s && m.fret === f);

describe('computeMarkers', () => {
  it('shows every scale note on the neck with the key root highlighted when no chord plays', () => {
    const ms = computeMarkers(base);
    const scale = new Set([9, 0, 2, 4, 7]);
    let expected = 0;
    for (let s = 0; s < 6; s++) for (let f = 0; f <= MAX_FRET; f++) if (scale.has((OPEN_MIDI[s] + f) % 12)) expected++;
    expect(ms).toHaveLength(expected);
    expect(at(ms, 5, 5)?.kind).toBe('root');
    expect(at(ms, 5, 3)?.kind).toBe('scale');
    expect(at(ms, 5, 3)?.inPosition).toBe(false);
    expect(at(ms, 5, 5)?.inPosition).toBe(true);
  });
  it('colours the current chord: root, chord tones, then plain scale', () => {
    const ms = computeMarkers({ ...base, current: chord('Am') });
    expect(at(ms, 5, 5)?.kind).toBe('root');
    expect(at(ms, 5, 8)?.kind).toBe('chord');
    expect(at(ms, 4, 5)?.kind).toBe('scale');
  });
  it('draws out-of-scale chord tones', () => {
    const ms = computeMarkers({ ...base, current: chord('E') });
    const gs = ms.filter((m) => m.pc === 8);
    expect(gs.length).toBeGreaterThan(0);
    expect(gs.every((m) => m.outOfScale && m.kind === 'chord')).toBe(true);
    expect(at(ms, 3, 6)?.inPosition).toBe(true);
    expect(at(ms, 5, 4)?.inPosition).toBe(false);
  });
  it('rings next-chord tones and adds out-of-scale ones as next markers', () => {
    const ms = computeMarkers({ ...base, current: chord('Am'), next: chord('G'), showNext: true });
    expect(at(ms, 3, 5)?.nextRing).toBe(true); // G inside position 1
    expect(at(ms, 5, 3)?.nextRing).toBe(false); // G at fret 3: outside the position, no ring
    expect(at(ms, 4, 5)?.nextRing).toBe(true);
    const b = ms.filter((m) => m.pc === 11);
    expect(b.length).toBeGreaterThan(0);
    expect(b.every((m) => m.kind === 'next' && m.outOfScale)).toBe(true);
  });
  it('scaleOnly drops every note outside the scale (chord tones, next chord, targets)', () => {
    const ms = computeMarkers({ ...base, current: chord('E7'), next: chord('F'), showNext: true, guide: true, targets: true, scaleOnly: true });
    expect(ms.every((m) => !m.outOfScale)).toBe(true);
    expect(ms.some((m) => m.pc === 8 || m.pc === 5 || m.pc === 11)).toBe(false); // G#, F, B
    expect(at(ms, 4, 7)?.kind).toBe('root'); // E: in the scale, still the chord root
    expect(at(ms, 4, 5)?.kind).toBe('chord'); // D (♭7 of E7): in the scale, still a chord tone
  });
  it('scaleOnly keeps the comparison notes the user asked for', () => {
    const ms = computeMarkers({ ...base, current: chord('E'), compare: 'naturalMinor', scaleOnly: true });
    expect(ms.some((m) => m.kind === 'extra' && m.pc === 5)).toBe(true); // F from natural minor
    expect(ms.some((m) => m.pc === 8)).toBe(false);
  });
  it('hides next-chord markers until showNext', () => {
    const ms = computeMarkers({ ...base, current: chord('Am'), next: chord('G'), showNext: false });
    expect(ms.some((m) => m.nextRing || m.kind === 'next')).toBe(false);
  });
  it('labels by degree from the key root', () => {
    const ms = computeMarkers({ ...base, labelMode: 'degree' });
    expect(at(ms, 5, 8)?.label).toBe('♭3');
    expect(at(ms, 5, 5)?.label).toBe('1');
  });
  it('position view hides everything outside the current position', () => {
    const ms = computeMarkers({ ...base, current: chord('Am'), view: 'position' });
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every((m) => m.inPosition)).toBe(true);
  });
  it('chord-tone view keeps only current and next chord tones while a chord plays', () => {
    const ms = computeMarkers({ ...base, current: chord('Am'), next: chord('F'), showNext: true, view: 'chordTones' });
    expect(ms.every((m) => m.kind !== 'scale' || m.nextRing)).toBe(true);
    expect(at(ms, 5, 5)?.kind).toBe('root');
    expect(at(ms, 4, 5)).toBeUndefined(); // D: plain scale tone, hidden
    expect(at(ms, 5, 3)).toBeUndefined(); // G: plain scale tone, hidden
  });
  it('chord-tone view falls back to the scale when nothing plays', () => {
    expect(computeMarkers({ ...base, view: 'chordTones' })).toHaveLength(computeMarkers(base).length);
  });
  it('labels intervals from the current chord root in chord mode', () => {
    const ms = computeMarkers({ ...base, current: chord('G'), labelMode: 'chord' });
    expect(at(ms, 5, 3)?.label).toBe('1');
    expect(at(ms, 5, 7)?.label).toBe('3');
    expect(at(ms, 4, 5)?.label).toBe('5');
    expect(at(ms, 5, 5)?.label).toBe('2');
  });
  it('chord mode falls back to key degrees with no chord', () => {
    expect(at(computeMarkers({ ...base, labelMode: 'chord' }), 5, 8)?.label).toBe('♭3');
  });
  it('treats every note as in position when position is 0 (all)', () => {
    const ms = computeMarkers({ ...base, position: 0 });
    expect(ms.every((m) => m.inPosition)).toBe(true);
  });
});

describe('nextLabelMode (D key)', () => {
  it('toggles between note names and key degrees', () => {
    expect(nextLabelMode('name')).toBe('degree');
    expect(nextLabelMode('degree')).toBe('name');
  });
  it('leaves chord-relative mode back to note names', () => {
    expect(nextLabelMode('chord')).toBe('name');
  });
  it('uses the given scale root and pattern (chord-following scale)', () => {
    const pattern = { cells: [{ string: 5, fret: 10 }, { string: 5, fret: 12 }], minFret: 10, maxFret: 12 };
    const ms = computeMarkers({ ...base, scale: 'dorian', scaleRoot: 2, pattern, current: chord('Dm') });
    const dDorian = new Set([2, 4, 5, 7, 9, 11, 0]);
    for (const m of ms) expect(dDorian.has(m.pc)).toBe(true);
    expect(ms.filter((m) => m.pc === 11).length).toBeGreaterThan(0); // B: in D dorian, not in A minor pentatonic
    expect(at(ms, 5, 10)?.inPosition).toBe(true);
    expect(at(ms, 5, 5)?.inPosition).toBe(false);
    expect(at(ms, 5, 10)?.kind).toBe('root');
  });
  it('guide mode rings the current chord\'s 3rd and 7th', () => {
    const ms = computeMarkers({ ...base, current: chord('Am7'), guide: true });
    const guides = new Set(ms.filter((m) => m.guide).map((m) => m.pc));
    expect([...guides].sort((a, b) => a - b)).toEqual([0, 7]);
    expect(computeMarkers({ ...base, current: chord('Am7') }).some((m) => m.guide)).toBe(false);
  });
  it('guide mode with targets marks the next chord\'s guide tones, even outside the scale', () => {
    const ms = computeMarkers({ ...base, current: chord('Am'), next: chord('E7'), guide: true, targets: true });
    const targets = new Set(ms.filter((m) => m.target).map((m) => m.pc));
    expect([...targets].sort((a, b) => a - b)).toEqual([2, 8]); // D, G#
    expect(ms.find((m) => m.pc === 8)?.outOfScale).toBe(true);
    expect(computeMarkers({ ...base, current: chord('Am'), next: chord('E7'), guide: true, targets: false }).some((m) => m.target)).toBe(false);
    expect(ms.filter((m) => m.target).every((m) => m.inPosition)).toBe(true);
    expect(at(ms, 5, 10)?.target).toBe(false); // D at fret 10: outside position 1
    expect(computeMarkers({ ...base, position: 0, current: chord('Am'), next: chord('E7'), guide: true, targets: true }).find((m) => m.string === 5 && m.fret === 10)?.target).toBe(true);
  });
  it('a comparison scale adds the notes it has and the shown scale lacks', () => {
    const ms = computeMarkers({ ...base, compare: 'naturalMinor' });
    const extra = ms.filter((m) => m.kind === 'extra');
    expect([...new Set(extra.map((m) => m.pc))].sort((a, b) => a - b)).toEqual([5, 11]); // F, B
    expect(extra.every((m) => m.outOfScale)).toBe(true);
    expect(at(ms, 5, 7)?.kind).toBe('extra'); // B on the low E string
    const dorian = computeMarkers({ ...base, compare: 'dorian' }).filter((m) => m.kind === 'extra');
    expect([...new Set(dorian.map((m) => m.pc))].sort((a, b) => a - b)).toEqual([6, 11]); // F#, B
  });
  it('interval mode labels every note from the clicked one and marks its arpeggio', () => {
    const ms = computeMarkers({ ...base, intervalFrom: { string: 5, fret: 5 } }); // A on the low E string
    expect(at(ms, 5, 8)?.label).toBe('♭3'); // C
    expect(at(ms, 5, 5)?.interval).toBe('cell');
    expect(at(ms, 3, 7)?.interval).toBe('octave'); // A on the D string
    expect(at(ms, 4, 7)?.interval).toBe('arp'); // E on the A string
    expect(at(ms, 4, 5)?.interval).toBe('dim'); // D on the A string
    expect(computeMarkers(base).every((m) => m.interval === null)).toBe(true);
  });
  it('chord tones are spelled from the chord (B♭ in C, not A♯)', () => {
    const ms = computeMarkers({ ...base, keyTonic: 0, keyMode: 'major', scale: 'majorPentatonic', current: chord('Bb') });
    expect(ms.find((m) => m.pc === 10)?.label).toBe('B♭');
  });
  it('next-chord rings stay inside the position range', () => {
    const ms = computeMarkers({ ...base, current: chord('Am'), next: chord('E7'), showNext: true });
    expect(ms.filter((m) => m.nextRing || m.kind === 'next').every((m) => m.fret >= 5 && m.fret <= 8)).toBe(true);
    expect(ms.some((m) => m.kind === 'next')).toBe(true);
  });
  it('out-of-scale targets stay inside the position range', () => {
    const ms = computeMarkers({ ...base, current: chord('Am'), next: chord('E7'), guide: true, targets: true });
    const gs = ms.filter((m) => m.pc === 8); // G#
    expect(gs.length).toBeGreaterThan(0);
    expect(gs.every((m) => m.fret >= 5 && m.fret <= 8)).toBe(true);
  });
  it('chord-tones view keeps only in-position targets and drops comparison notes', () => {
    const ms = computeMarkers({ ...base, view: 'chordTones', current: chord('Am'), next: chord('E7'), guide: true, targets: true, compare: 'naturalMinor' });
    expect(ms.filter((m) => m.kind === 'scale').every((m) => m.target || m.nextRing)).toBe(true);
    expect(ms.some((m) => m.kind === 'extra')).toBe(false);
  });
  it('comparison notes are labelled as degrees of the shown scale root', () => {
    const ms = computeMarkers({ ...base, scaleRoot: 2, scale: 'majorPentatonic', compare: 'mixolydian' });
    const label = (pc: number) => ms.find((m) => m.kind === 'extra' && m.pc === pc)?.label;
    expect(label(7)).toBe('4'); // G over D
    expect(label(0)).toBe('♭7'); // C over D
  });
});

describe('computeMarkers: degree badges', () => {
  const on = { ...base, badges: true };
  it('measures from the current chord root, inside the position only', () => {
    const ms = computeMarkers({ ...on, current: chord('Am') });
    expect(at(ms, 5, 5)?.badge).toBe('1');   // A
    expect(at(ms, 0, 8)?.badge).toBe('♭3');  // C
    expect(at(ms, 4, 5)?.badge).toBe('4');   // D
    expect(at(ms, 5, 3)?.badge).toBeUndefined(); // G, outside box 1
  });
  it('follows a non-tonic chord: over G, A is 2 and C is 4', () => {
    const ms = computeMarkers({ ...on, current: chord('G') });
    expect(at(ms, 5, 5)?.badge).toBe('2');
    expect(at(ms, 0, 8)?.badge).toBe('4');
  });
  it('slash chord: measured from the chord root, not the bass', () => {
    const ms = computeMarkers({ ...on, current: chord('C/D') });
    expect(at(ms, 0, 8)?.badge).toBe('1'); // C
  });
  it('no chord or N.C.: measured from the scale root', () => {
    expect(at(computeMarkers(on), 0, 8)?.badge).toBe('♭3');
    expect(at(computeMarkers({ ...on, current: chord('N.C.') }), 0, 8)?.badge).toBe('♭3');
    expect(at(computeMarkers({ ...on, position: 0, scaleRoot: 2, scale: 'dorian' }), 3, 0)?.badge).toBe('1'); // open D
  });
  it('whole neck (position 0): every root/chord/scale marker has a badge', () => {
    const ms = computeMarkers({ ...on, position: 0 });
    expect(ms.every((m) => typeof m.badge === 'string')).toBe(true);
  });
  it('off, degree labels, chord-degree labels and interval mode: no badges', () => {
    for (const ms of [
      computeMarkers(base),
      computeMarkers({ ...on, labelMode: 'degree' }),
      computeMarkers({ ...on, labelMode: 'chord', current: chord('Am') }),
      computeMarkers({ ...on, intervalFrom: { string: 5, fret: 5 } }),
    ]) expect(ms.some((m) => m.badge !== undefined)).toBe(false);
  });
  it('next-chord and comparison notes get no badge', () => {
    const ms = computeMarkers({ ...on, position: 0, current: chord('Am'), next: chord('E7'), showNext: true, compare: 'blues' });
    expect(ms.filter((m) => m.kind === 'next' || m.kind === 'extra').every((m) => m.badge === undefined)).toBe(true);
  });
});
