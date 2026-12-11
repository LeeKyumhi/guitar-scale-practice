/** A tap is a fresh Space press; auto-repeat from a held key is not a tap. */
export function isTapKey(e: { key: string; repeat: boolean }): boolean {
  return e.key === ' ' && !e.repeat;
}

/** Least-squares fit of tap times (one per beat) → tempo and the time of the first beat. */
export function fitTaps(mediaTimes: number[]): { bpm: number; t0: number } | null {
  const n = mediaTimes.length;
  if (n < 4) return null;
  const meanX = (n - 1) / 2;
  const meanY = mediaTimes.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  mediaTimes.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  const beat = num / den;
  if (!(beat > 0)) return null;
  return { bpm: 60 / beat, t0: meanY - beat * meanX };
}
