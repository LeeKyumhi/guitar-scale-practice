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

export function timelineAt(t: number, bars: Bar[], sync: Sync): TimelineState {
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
