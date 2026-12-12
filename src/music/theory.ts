import { Chord } from '@tonaljs/tonal';
import { foreignBass, soundingPcs, type ChordInfo } from './chords';
import { chordQuality, diatonicTriad, type Quality } from './chordScale';
import { mod12, spellPc, type KeyMode, type Pc } from './notes';
import { scalePcs } from './scales';

export type HarmonicFn = 'T' | 'S' | 'D';
export type ChordTag = 'diatonic' | 'harmonicMinor' | 'melodicMinor' | 'secondary' | 'borrowed' | 'blues' | 'altered' | 'neapolitan' | 'tritoneSub' | 'chromatic';
export type ChordAnalysis = {
  numeral: string;
  fn: HarmonicFn | null;
  tag: ChordTag;
  /** Root of the chord a secondary dominant leads to. */
  target?: Pc;
  /** Slash-chord bass as a key degree ("3" for C/E in C). */
  bass?: string;
};

export const FN_LABEL: Record<HarmonicFn, string> = { T: '토닉', S: '서브도미넌트', D: '도미넌트' };
export const TAG_LABEL: Record<ChordTag, string> = {
  diatonic: '',
  harmonicMinor: '하모닉 마이너',
  secondary: '세컨더리 도미넌트',
  borrowed: '차용 화음',
  blues: '블루스',
  melodicMinor: '멜로딕 마이너',
  altered: '텐션 도미넌트',
  neapolitan: '나폴리 화음',
  tritoneSub: '트라이톤 대리',
  chromatic: '키 밖 코드',
};

/** Numerals by semitones above the tonic, spelled against the major scale (so minor keys read i · iv · ♭VII · V). */
const NUM = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
const LOWER: Quality[] = ['minor', 'mMaj7', 'halfDim', 'dim', 'dim7'];

const DIATONIC_FN: Record<KeyMode, Record<number, HarmonicFn>> = {
  major: { 0: 'T', 4: 'T', 9: 'T', 2: 'S', 5: 'S', 7: 'D', 11: 'D' },
  minor: { 0: 'T', 3: 'T', 2: 'S', 5: 'S', 8: 'S', 7: 'D', 10: 'D' },
};
const BORROWED_FN: Record<KeyMode, Record<number, HarmonicFn>> = {
  major: { 0: 'T', 3: 'T', 2: 'S', 5: 'S', 8: 'S', 10: 'S', 7: 'D' },
  minor: { 0: 'T', 4: 'T', 2: 'S', 5: 'S', 9: 'S', 7: 'D', 11: 'D' },
};

const keyScale = (tonic: Pc, mode: KeyMode) => scalePcs(tonic, mode === 'major' ? 'major' : 'naturalMinor');
const intervals = (root: Pc, pcs: Pc[]) => {
  const s = new Set(pcs.map((p) => mod12(p - root)));
  return (i: number) => s.has(i);
};

function suffix(q: Quality, has: (i: number) => boolean): string {
  switch (q) {
    case 'major':
      return has(11) ? 'maj7' : has(9) ? '6' : '';
    case 'dom':
      return has(8) && !has(7) ? '+7' : '7';
    case 'minor':
      return has(10) ? '7' : has(9) ? '6' : '';
    case 'mMaj7':
      return 'maj7';
    case 'halfDim':
      return 'ø7';
    case 'dim':
      return '°';
    case 'dim7':
      return '°7';
    case 'aug':
      return '+' + (has(10) ? '7' : '');
    case 'sus':
      return has(5) || has(2) ? (has(10) ? '7sus' : 'sus') : '5';
  }
}

const KEY_DEGREE = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];

/** lowerSus: a chord without a third (sus, power) takes the case of the key's triad on that degree (E5 in C → iii5). */
function numeralOf(semis: number, q: Quality, has: (i: number) => boolean, lowerSus = false): string {
  const base = NUM[mod12(semis)];
  return (LOWER.includes(q) || lowerSus ? base.toLowerCase() : base) + suffix(q, has);
}

/** Roman numeral, harmonic function and where the chord comes from, relative to the key (next: the chord that follows, when known). */
export function analyzeChord(chord: ChordInfo, keyTonic: Pc, keyMode: KeyMode, next?: ChordInfo | null): ChordAnalysis | null {
  const a = analyzeCore(chord, keyTonic, keyMode, next);
  if (!a || chord.rootPc === null || chord.bass === undefined || chord.bass === chord.rootPc) return a;
  const out: ChordAnalysis = { ...a, bass: bassDegree(chord, keyTonic, keyMode) };
  // A foreign bass on the 5th (F/G, Dm7/G) makes the chord work as the dominant.
  if (foreignBass(chord) !== undefined && mod12(chord.bass - keyTonic) === 7) out.fn = 'D';
  return out;
}

const LETTERS = 'CDEFGAB';
const MAJOR_SEMIS = [0, 2, 4, 5, 7, 9, 11];

/** The bass as a key degree, numbered by its written letter (E/G♯ in C → ♯5, not ♭6). */
function bassDegree(chord: ChordInfo, keyTonic: Pc, keyMode: KeyMode): string {
  const semis = mod12(chord.bass! - keyTonic);
  const m = chord.symbol.match(/\/([A-G])/);
  const tonicLetter = spellPc(keyTonic, keyTonic, keyMode)[0];
  if (!m) return KEY_DEGREE[semis];
  const n = (LETTERS.indexOf(m[1]) - LETTERS.indexOf(tonicLetter) + 7) % 7;
  let diff = semis - MAJOR_SEMIS[n];
  if (diff > 6) diff -= 12;
  if (diff < -6) diff += 12;
  const acc = diff === 0 ? '' : diff > 0 ? '♯'.repeat(diff) : '♭'.repeat(-diff);
  return Math.abs(diff) > 2 ? KEY_DEGREE[semis] : acc + (n + 1);
}

function analyzeCore(chord: ChordInfo, keyTonic: Pc, keyMode: KeyMode, next?: ChordInfo | null): ChordAnalysis | null {
  if (chord.rootPc === null) return null;
  const root = chord.rootPc;
  const q = chordQuality(root, chord.pcs);
  const has = intervals(root, chord.pcs);
  const d = mod12(root - keyTonic);
  const triadHere = diatonicTriad(root, keyTonic, keyMode);
  const numeral = numeralOf(d, q, has, q === 'sus' && (triadHere === 'minor' || triadHere === 'dim'));
  const inSet = (set: Pc[]) => chord.pcs.every((p) => set.includes(p));
  const dimLike = q === 'dim' || q === 'dim7' || q === 'halfDim';
  const plainMajor = q === 'major' && !has(11) && !has(9);

  if (inSet(keyScale(keyTonic, keyMode))) return { numeral, fn: DIATONIC_FN[keyMode][d] ?? null, tag: 'diatonic' };
  if (keyMode === 'minor') {
    if (d === 7 && (q === 'major' || q === 'dom')) return { numeral, fn: 'D', tag: 'harmonicMinor' };
    if (d === 11 && dimLike) return { numeral, fn: 'D', tag: 'harmonicMinor' };
    // Dorian IV (D or D7 in A minor).
    if (d === 5 && (q === 'major' || q === 'dom')) return { numeral, fn: 'S', tag: 'borrowed' };
    // Minor tonic with a major 6th or 7th (Am6, AmMaj7).
    if (d === 0 && (q === 'minor' || q === 'mMaj7')) return { numeral, fn: 'T', tag: 'melodicMinor' };
  }

  const toTarget = (target: Pc, head: string): ChordAnalysis | null => {
    const triad = diatonicTriad(target, keyTonic, keyMode);
    if (target === keyTonic || !triad || triad === 'dim') return null;
    const t = NUM[mod12(target - keyTonic)];
    return { numeral: head + '/' + (triad === 'minor' ? t.toLowerCase() : t), fn: 'D', tag: 'secondary', target };
  };
  if (q === 'dom' && (d === 0 || (keyMode === 'major' && d === 5))) {
    // I7 into a plain IV is a V7/IV; otherwise dominant sevenths on I and IV are the blues tonic and subdominant.
    const nextRoot = next && next.rootPc !== null ? next.rootPc : null;
    if (d === 0 && nextRoot === mod12(keyTonic + 5) && chordQuality(nextRoot, next!.pcs) !== 'dom') {
      const sec = toTarget(nextRoot, 'V' + suffix(q, has));
      if (sec) return sec;
    }
    return { numeral, fn: d === 0 ? 'T' : 'S', tag: 'blues' };
  }
  // An altered V7 (G7♭9, G7♯5) is still the dominant.
  if (q === 'dom' && d === 7) return { numeral, fn: 'D', tag: 'altered' };
  // On ♭II: a major chord is the Neapolitan (before V), a dominant seventh stands in for V7.
  if (d === 1 && q === 'dom') return { numeral, fn: 'D', tag: 'tritoneSub' };
  if (d === 1 && q === 'major') return { numeral, fn: 'S', tag: 'neapolitan' };
  if (q === 'dom') {
    const sec = toTarget(mod12(root + 5), 'V' + suffix(q, has));
    if (sec) return sec;
  }
  if (dimLike) {
    const target = mod12(root + 1);
    const head = 'vii' + suffix(q, has);
    if (target === keyTonic) return { numeral: head, fn: 'D', tag: keyMode === 'major' ? 'borrowed' : 'harmonicMinor' };
    const lead = toTarget(target, head);
    if (lead) return lead;
  }
  if (inSet(keyScale(keyTonic, keyMode === 'major' ? 'minor' : 'major'))) return { numeral, fn: BORROWED_FN[keyMode][d] ?? null, tag: 'borrowed' };
  if (plainMajor) {
    const sec = toTarget(mod12(root + 5), 'V');
    if (sec) return sec;
  }
  return { numeral, fn: null, tag: 'chromatic' };
}

const RANK: Record<string, number> = {
  '1': 0, '2': 1, '♭3': 1, '3': 1, '4': 1, '♭5': 2, '5': 2, '♯5': 2, '6': 3, '𝄫7': 3, '♭7': 3, '7': 3,
  '♭9': 4, '9': 4, '♯9': 4, '11': 5, '♯11': 5, '♭13': 6, '13': 6,
};

function degreeName(i: number, has: (i: number) => boolean, q: Quality): string {
  const third = has(3) || has(4);
  switch (i) {
    case 0: return '1';
    case 1: return '♭9';
    case 2: return third || has(10) || has(11) ? '9' : '2';
    case 3: return has(4) ? '♯9' : '♭3';
    case 4: return '3';
    case 5: return third || has(2) ? '11' : '4';
    case 6: return has(7) ? '♯11' : '♭5';
    case 7: return '5';
    case 8: return has(7) ? '♭13' : '♯5';
    case 9: return q === 'dim7' ? '𝄫7' : has(10) || has(11) ? '13' : '6';
    case 10: return '♭7';
    default: return '7';
  }
}

function qualityName(q: Quality, has: (i: number) => boolean): string {
  switch (q) {
    case 'major': return has(11) ? '메이저 7' : has(9) ? '메이저 6' : '메이저';
    case 'dom': return has(8) && !has(7) ? '오그먼트 7' : '도미넌트 7';
    case 'minor': return has(10) ? '마이너 7' : has(9) ? '마이너 6' : '마이너';
    case 'mMaj7': return '마이너 메이저 7';
    case 'halfDim': return '하프 디미니시드 (m7♭5)';
    case 'dim': return '디미니시드';
    case 'dim7': return '디미니시드 7';
    case 'aug': return has(10) ? '오그먼트 7' : '오그먼트';
    case 'sus': return has(5) || has(2) ? (has(10) ? '7 서스' : '서스') : '파워 코드';
  }
}

export type ChordTone = { pc: Pc; name: string; degree: string; inKey: boolean; /** The slash-chord bass. */ bass?: boolean };

const pretty = (n: string) => n[0] + n.slice(1).replace(/##/g, '𝄪').replace(/bb/g, '𝄫').replace(/#/g, '♯').replace(/b/g, '♭');

/** Note names spelled from the chord root (B♭ D F, not A♯ D F), by pitch class. */
export function chordSpelling(chord: ChordInfo): Map<Pc, string> {
  const raw = chord.symbol.replace(/♯/g, '#').replace(/♭/g, 'b');
  const main = /6\/9/.test(raw) ? raw : raw.split('/')[0];
  const out = new Map<Pc, string>();
  for (const n of Chord.get(main).notes) {
    if (/##|bb/.test(n.slice(1))) continue; // F𝄪 reads as G, like the fretboard
    const pc = mod12('C_D_EF_G_A_B'.indexOf(n[0]) + [...n.slice(1)].reduce((s, ch) => s + (ch === '#' ? 1 : ch === 'b' ? -1 : 0), 0));
    if (!out.has(pc)) out.set(pc, pretty(n));
  }
  return out;
}

/** chordSpelling plus the slash bass, spelled as written (F/G → G). */
function spellingWithBass(chord: ChordInfo): Map<Pc, string> {
  const out = new Map(chordSpelling(chord));
  const m = chord.symbol.match(/\/([A-G](?:#{1,2}|b{1,2}|♯|♭)?)$/);
  if (chord.bass !== undefined && m && !out.has(chord.bass)) out.set(chord.bass, pretty(m[1].replace(/♯/g, '#').replace(/♭/g, 'b')));
  return out;
}

/** The chord's notes as degrees of its root (1 ♭3 5 ♭7 …, extensions as 9/11/13), in stacking order. */
export function chordAnatomy(chord: ChordInfo, keyTonic: Pc, keyMode: KeyMode): { quality: string; tones: ChordTone[] } | null {
  if (chord.rootPc === null) return null;
  const root = chord.rootPc;
  const q = chordQuality(root, chord.pcs);
  const has = intervals(root, chord.pcs);
  const key = new Set(keyScale(keyTonic, keyMode));
  const spelled = spellingWithBass(chord);
  const tones = soundingPcs(chord)
    .map((pc) => ({
      pc,
      name: spelled.get(pc) ?? spellPc(pc, keyTonic, keyMode),
      degree: degreeName(mod12(pc - root), has, q),
      inKey: key.has(pc),
      ...(chord.bass === pc && pc !== root ? { bass: true } : {}),
    }))
    .sort((a, b) => RANK[a.degree] - RANK[b.degree]);
  return { quality: qualityName(q, has), tones };
}

const ALTERED: Record<string, string> = {
  '♯5': '♯5 — 5도를 반음 올린 오그먼트 음',
  '♭5': '♭5 — 5도를 반음 내린 음',
  '♭9': '♭9 — 도미넌트의 긴장을 키우는 텐션',
  '♯9': '♯9 — 장3도와 부딪히는 블루지한 텐션',
  '♯11': '♯11 — 리디안 색깔의 텐션',
  '♭13': '♭13 — 도미넌트의 어두운 텐션',
};

/** Each chord note outside the key, with a one-line reason it is there. */
export function outOfKeyNotes(chord: ChordInfo, keyTonic: Pc, keyMode: KeyMode, next?: ChordInfo | null): { pc: Pc; reason: string }[] {
  if (chord.rootPc === null) return [];
  const root = chord.rootPc;
  const q = chordQuality(root, chord.pcs);
  const has = intervals(root, chord.pcs);
  const key = new Set(keyScale(keyTonic, keyMode));
  const a = analyzeChord(chord, keyTonic, keyMode, next);
  const name = (p: Pc) => spellPc(p, keyTonic, keyMode);
  return soundingPcs(chord)
    .filter((pc) => !key.has(pc))
    .map((pc) => {
      const d = mod12(pc - keyTonic);
      const deg = degreeName(mod12(pc - root), has, q);
      let reason = pc === foreignBass(chord) ? '베이스 진행의 경과음' : '키 밖의 음 (반음계)';
      let rank = 3;
      const sec = a?.tag === 'secondary' && a.target !== undefined ? a.target : null;
      if (sec !== null && pc === mod12(sec - 1)) {
        reason = `이끎음 — 반음 위 ${name(sec)}로 풀려요 (${a!.numeral}, 세컨더리 도미넌트)`;
        rank = 0;
      } else if (a?.tag === 'neapolitan' && pc === root) {
        reason = '나폴리 화음(♭II)의 근음 — V로 가기 전의 서브도미넌트';
        rank = 1;
      } else if (a?.tag === 'tritoneSub' && pc === root) {
        reason = '트라이톤 대리 — V7과 3·7도를 공유하고 반음 아래 I로 풀려요';
        rank = 1;
      } else if (ALTERED[deg]) {
        reason = ALTERED[deg];
        rank = 1;
      } else if (sec !== null) {
        reason = `${a!.numeral} — ${name(sec)} 코드로 가는 코드의 구성음`;
        rank = 4;
      } else if (a?.tag === 'blues' && deg === '♭7') {
        reason = '블루스·믹솔리디안의 ♭7 — 블루스에선 I7·IV7이 기본 코드';
        rank = 1;
      } else if (keyMode === 'minor' && d === 11) {
        reason = `하모닉 마이너의 7도 — 반음 위 근음 ${name(keyTonic)}로 끌어당기는 이끎음`;
        rank = 1;
      } else if (keyMode === 'minor' && d === 9) {
        reason = '멜로딕 마이너·도리안의 6도';
        rank = 2;
      } else if (keyMode === 'minor' && d === 4) {
        reason = `같은 근음 메이저(${name(keyTonic)} 메이저)에서 빌려 온 장3도`;
        rank = 2;
      } else if (keyMode === 'major' && (d === 3 || d === 8 || d === 10)) {
        reason = `같은 근음 마이너(${name(keyTonic)} 마이너)에서 빌려 온 음`;
        rank = 2;
      }
      return { pc, reason, rank };
    })
    .sort((x, y) => x.rank - y.rank)
    .map(({ pc, reason }) => ({ pc, reason }));
}

/** 1-3-5-7 stacked from a note, each picked from the available notes (a 6th stands in when there is no 7th). */
export function arpeggioPcs(root: Pc, available: Set<Pc>): Pc[] {
  const pick = (opts: number[]) => opts.map((i) => mod12(root + i)).find((p) => available.has(p));
  return [root, pick([4, 3]), pick([7, 6, 8]), pick([11, 10, 9])].filter((p): p is Pc => p !== undefined);
}

/** A scale root spelled like the chord when it is one of its notes (A♭ 메이저 펜타 over A♭, not G♯). */
export function rootNameFor(root: Pc, chord: ChordInfo | null): string | undefined {
  return chord && chord.rootPc !== null ? chordSpelling(chord).get(root) : undefined;
}
