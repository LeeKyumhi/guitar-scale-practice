import { parseChord } from '../music/chords';
import { mod12, spellPc, type KeyMode, type Pc } from '../music/notes';

/** What the local analyzer returns: beat_this beats/downbeats and BTC chord segments [start, end, label]. */
export type RawAnalysis = {
  beats: number[];
  downbeats: number[];
  segments: [number, number, string][];
  duration: number;
};

export type SongDraft = {
  bpm: number;
  t0: number;
  beatsPerBar: 3 | 4;
  progressionText: string;
  keyTonic: Pc;
  keyMode: KeyMode;
  /** The tempo wanders (live or rubato): a constant grid will slide out of sync. */
  drifting: boolean;
};

const QUALITY: Record<string, string> = {
  maj: '', min: 'm', dim: 'dim', aug: 'aug', min6: 'm6', maj6: '6', min7: 'm7', minmaj7: 'mMaj7',
  maj7: 'maj7', '7': '7', dim7: 'dim7', hdim7: 'm7b5', sus2: 'sus2', sus4: 'sus4',
};

/** BTC large-vocabulary label ("A:min", "E:7", "G", "N", "X") → Fretline chord symbol. */
export function btcToSymbol(label: string): string {
  if (label === 'N' || label === 'X') return 'N.C.';
  const [root, q = 'maj'] = label.split(':');
  return root + (QUALITY[q] ?? '');
}

const MAX_PERIOD = 8;
const MAX_REPEAT = 64;

/** Bars → progression text, folding back-to-back repeats of a phrase into [..] xN. */
export function compressBars(bars: string[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < bars.length) {
    let best = { p: 1, k: 1 };
    for (let p = 1; p <= MAX_PERIOD && i + 2 * p <= bars.length; p++) {
      let k = 1;
      while (k < MAX_REPEAT && i + (k + 1) * p <= bars.length && bars.slice(i + k * p, i + (k + 1) * p).every((b, j) => b === bars[i + j])) k++;
      if (k >= 2 && p * k > best.p * best.k) best = { p, k };
    }
    const phrase = bars.slice(i, i + best.p).join(' | ');
    out.push(best.k >= 2 ? `[${phrase}] x${best.k}` : phrase);
    i += best.p * best.k;
  }
  return out.join(' | ');
}

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function corr(a: number[], b: number[]): number {
  const ma = a.reduce((s, x) => s + x, 0) / 12;
  const mb = b.reduce((s, x) => s + x, 0) / 12;
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < 12; i++) {
    n += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? n / Math.sqrt(da * db) : 0;
}

/** Krumhansl key finding over chord tones weighted by duration (roots count extra). */
export function estimateKey(chords: [string, number][]): { keyTonic: Pc; keyMode: KeyMode } {
  const v = new Array(12).fill(0);
  for (const [sym, w] of chords) {
    const c = parseChord(sym);
    if ('error' in c || c.rootPc === null) continue;
    for (const pc of c.pcs) v[pc] += w;
    v[c.rootPc] += w * 0.5;
  }
  let best = { keyTonic: 0, keyMode: 'major' as KeyMode, r: -Infinity };
  for (let t = 0; t < 12; t++) {
    for (const [mode, prof] of [['major', MAJOR], ['minor', MINOR]] as const) {
      const r = corr(v, prof.map((_, i) => prof[mod12(i - t)]));
      if (r > best.r + 1e-9) best = { keyTonic: t, keyMode: mode, r };
    }
  }
  return { keyTonic: best.keyTonic, keyMode: best.keyMode };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** Duration of each chord symbol inside [a, b). */
function tally(segs: [number, number, string][], a: number, b: number): Map<string, number> {
  const m = new Map<string, number>();
  for (const [s, e, sym] of segs) {
    const o = Math.min(e, b) - Math.max(s, a);
    if (o > 0) m.set(sym, (m.get(sym) ?? 0) + o);
  }
  return m;
}

function top(m: Map<string, number>, len: number): { sym: string; share: number } {
  let sym = 'N.C.', d = 0;
  for (const [k, v] of m) if (v > d) [sym, d] = [k, v];
  return { sym, share: d / len };
}

function lineFit(xs: number[], ys: number[]): { beat: number; t0: number } {
  const n = xs.length;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let num = 0, den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (ys[i] - my);
    den += (x - mx) ** 2;
  });
  const beat = num / den;
  return { beat, t0: my - beat * mx };
}

const HALF_CLEAR = 0.7;
const DRIFT_RMS = 0.04;

/** Turn raw beats + chord segments into a song draft on Fretline's constant bpm/t0 grid. */
export function draftFromAnalysis(raw: RawAnalysis): SongDraft {
  const { downbeats } = raw;
  if (downbeats.length < 2 || raw.beats.length < 8) throw new Error('박자를 찾지 못했어요. 리듬이 분명한 구간이 있는 음원인지 확인해 주세요.');

  const perBar = downbeats.slice(1).map((d, i) => raw.beats.filter((b) => b >= downbeats[i] - 0.05 && b < d - 0.05).length);
  const beatsPerBar: 3 | 4 = median(perBar) <= 3.5 ? 3 : 4;

  const d0 = downbeats[0];
  const all = raw.beats.filter((b) => b >= d0 - 0.05);
  const ibi = median(all.slice(1).map((b, i) => b - all[i]));
  // Drop ghost beats (a second detection a fraction of a beat after a real one).
  const beats: number[] = [];
  for (const b of all) if (!beats.length || b - beats[beats.length - 1] >= 0.5 * ibi) beats.push(b);
  // Index beats by counting local gaps (tolerates missed beats without accumulating the median's error).
  let xs: number[] = [0];
  for (let i = 1; i < beats.length; i++) xs.push(xs[i - 1] + Math.max(1, Math.round((beats[i] - beats[i - 1]) / ibi)));
  let fit = lineFit(xs, beats);
  // Re-index against the fitted grid, drop outliers, refit.
  xs = beats.map((b) => Math.round((b - fit.t0) / fit.beat));
  const keep = beats.map((b, i) => Math.abs(b - (fit.t0 + xs[i] * fit.beat)) < 0.25 * fit.beat);
  fit = lineFit(xs.filter((_, i) => keep[i]), beats.filter((_, i) => keep[i]));
  const beat = fit.beat;
  let t0 = fit.t0;
  const rms = Math.sqrt(xs.reduce((s, x, i) => s + (beats[i] - (t0 + x * beat)) ** 2, 0) / xs.length);

  const segs = raw.segments.map(([s, e, l]) => [s, e, btcToSymbol(l)] as [number, number, string]);
  const barLen = beatsPerBar * beat;
  const lastChordEnd = Math.max(t0, ...segs.filter((s) => s[2] !== 'N.C.').map((s) => s[1]));
  const nBars = Math.max(0, Math.ceil((lastChordEnd - t0) / barLen - 0.25));

  const bars: string[] = [];
  for (let k = 0; k < nBars; k++) {
    const a = t0 + k * barLen;
    const h1 = top(tally(segs, a, a + barLen / 2), barLen / 2);
    const h2 = top(tally(segs, a + barLen / 2, a + barLen), barLen / 2);
    if (h1.sym !== h2.sym && h1.share >= HALF_CLEAR && h2.share >= HALF_CLEAR) bars.push(h1.sym + ' ' + h2.sym);
    else bars.push(top(tally(segs, a, a + barLen), barLen).sym);
  }
  let lead = 0;
  while (lead < bars.length && bars[lead] === 'N.C.') lead++;
  let end = bars.length;
  while (end > lead && bars[end - 1] === 'N.C.') end--;
  const kept = bars.slice(lead, end);
  t0 += lead * barLen;
  if (kept.length === 0) throw new Error('코드를 찾지 못했어요.');

  const weights: [string, number][] = kept.flatMap((b) => {
    const parts = b.split(' ');
    return parts.map((p) => [p, 1 / parts.length] as [string, number]);
  });
  const key = estimateKey(weights);
  const respell = (sym: string) => {
    const c = parseChord(sym);
    if ('error' in c || c.rootPc === null) return sym;
    const name = spellPc(c.rootPc, key.keyTonic, key.keyMode).replace('♭', 'b').replace('♯', '#');
    return name + sym.replace(/^[A-G][#b]?/, '');
  };
  const spelled = kept.map((b) => b.split(' ').map(respell).join(' '));

  return {
    bpm: Math.round((60 / beat) * 100) / 100,
    t0: Math.round(t0 * 1000) / 1000,
    beatsPerBar,
    progressionText: compressBars(spelled),
    keyTonic: key.keyTonic,
    keyMode: key.keyMode,
    drifting: rms > DRIFT_RMS,
  };
}
