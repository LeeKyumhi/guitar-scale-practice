import { sameChord, type ChordInfo } from '../music/chords';
import type { Bar } from '../music/progression';

export type Sync = { bpm: number; t0: number; beatsPerBar: 3 | 4 };

export type TimelineState =
  | { phase: 'intro'; beatsUntilStart: number; next: ChordInfo | null }
  | {
      phase: 'playing';
      barAbs: number;
      barInProg: number;
      beatInBar: number;
      progressInBar: number;
      current: ChordInfo;
      next: ChordInfo | null;
      showNext: boolean;
      /** Whole beats left until the next different chord (1 = it changes on the next beat); null if it never changes. */
      beatsUntilNext: number | null;
      /** Time to show the next chord's target tones: the last 2 beats, or the last beat when the current slot is short. */
      targetsDue: boolean;
    };

const EPS = 1e-6;

export const beatLength = (sync: Sync) => 60 / sync.bpm;

export function barStartTime(barAbs: number, sync: Sync): number {
  return sync.t0 + barAbs * sync.beatsPerBar * beatLength(sync);
}

export function beatIndexAt(t: number, sync: Sync): number {
  return Math.floor((t - sync.t0) / beatLength(sync) + EPS);
}

type FlatSlot = { chord: ChordInfo; start: number; beats: number };

function flatten(bars: Bar[], bpb: number): FlatSlot[] {
  const out: FlatSlot[] = [];
  bars.forEach((bar, i) => {
    for (const s of bar.slots) out.push({ chord: s.chord, start: i * bpb + s.startBeat, beats: s.beats });
  });
  return out;
}

/** loop (absolute bar numbers, when the loop is on): at its end the next chord is the one at its start. */
export function timelineAt(t: number, bars: Bar[], sync: Sync, loop?: { startBar: number; endBar: number } | null): TimelineState {
  const bpb = sync.beatsPerBar;
  const slots = flatten(bars, bpb);
  const beat = (t - sync.t0) / beatLength(sync);

  if (beat < 0) {
    return { phase: 'intro', beatsUntilStart: Math.ceil(-beat - EPS), next: slots[0]?.chord ?? null };
  }

  const cycleBeats = bars.length * bpb;
  const cycle = Math.floor(beat / cycleBeats);
  const pos = beat - cycle * cycleBeats;
  let i = slots.findIndex((s) => pos >= s.start - EPS && pos < s.start + s.beats - EPS);
  if (i < 0) i = slots.length - 1;
  const current = slots[i].chord;

  let next: ChordInfo | null = null;
  let beatsUntil = Infinity;
  for (let k = 1; k < slots.length; k++) {
    const j = (i + k) % slots.length;
    if (sameChord(slots[j].chord, current)) continue;
    const wrap = i + k >= slots.length ? cycleBeats : 0;
    next = slots[j].chord;
    beatsUntil = cycle * cycleBeats + wrap + slots[j].start - beat;
    break;
  }

  if (loop) {
    const barNow = Math.floor(beat / bpb + EPS);
    const loopEnd = (loop.endBar + 1) * bpb;
    if (barNow >= loop.startBar && barNow <= loop.endBar && (next === null || beat + beatsUntil >= loopEnd - EPS)) {
      // The change, if any, comes from the loop start onwards (within the loop).
      next = null;
      beatsUntil = Infinity;
      outer: for (let b = loop.startBar; b <= loop.endBar; b++) {
        for (const s of bars[b % bars.length].slots) {
          if (sameChord(s.chord, current)) continue;
          if (b * bpb + s.startBeat >= beat - EPS && b <= barNow) break outer; // reached "now": nothing different in between
          next = s.chord;
          beatsUntil = loopEnd - beat + (b - loop.startBar) * bpb + s.startBeat;
          break outer;
        }
      }
    }
  }
  const until = next === null ? null : Math.max(1, Math.ceil(beatsUntil - EPS));
  const barAbs = Math.floor(beat / bpb + EPS);
  const beatInBar = Math.max(0, beat - barAbs * bpb);
  return {
    phase: 'playing',
    barAbs,
    barInProg: barAbs % bars.length,
    beatInBar,
    progressInBar: beatInBar / bpb,
    current,
    next,
    showNext: next !== null && beatsUntil > 0 && beatsUntil <= 1 + EPS,
    beatsUntilNext: until,
    targetsDue: until !== null && until <= Math.max(1, Math.min(2, Math.floor(slots[i].beats / 2))),
  };
}

/** The chord after a slot (bar is absolute); at the end of an active loop, the loop's first chord. */
export function chordAfter(bars: Bar[], bar: number, slot: number, loop?: { startBar: number; endBar: number } | null): ChordInfo {
  const slots = bars[bar % bars.length].slots;
  if (slot + 1 < slots.length) return slots[slot + 1].chord;
  const nextBar = loop && bar === loop.endBar ? loop.startBar : bar + 1;
  return bars[nextBar % bars.length].slots[0].chord;
}
