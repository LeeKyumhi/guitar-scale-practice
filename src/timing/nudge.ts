/** Shift a song's first-beat time by deltaMs, clamped at 0 and rounded to 1 ms. */
export function nudgeT0(t0: number, deltaMs: number): number {
  return Math.max(0, Math.round((t0 + deltaMs / 1000) * 1000) / 1000);
}

/** A metronome click is due when playback moves forward by exactly one beat (not on seeks or in the intro). */
export function clickForBeat(prev: number | null, cur: number, beatsPerBar: number): { accent: boolean } | null {
  if (prev === null || cur !== prev + 1 || cur < 0) return null;
  return { accent: cur % beatsPerBar === 0 };
}
