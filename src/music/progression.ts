import { parseChord, type ChordInfo } from './chords';

export type ChordSlot = { chord: ChordInfo; startBeat: number; beats: number };
export type Bar = { slots: ChordSlot[] };

export const MAX_REPEAT = 64;
const REPEAT = /\[([^\[\]]*)\]\s*[xX×]\s*(\d+)/g;

export function parseProgression(text: string, beatsPerBar: 3 | 4): { bars: Bar[] } | { errors: string[] } {
  const errors: string[] = [];
  let src = text.replace(/\r?\n/g, ' | ');

  src = src.replace(REPEAT, (_m, body: string, count: string) => {
    const n = Number(count);
    if (n < 1 || n > MAX_REPEAT) {
      errors.push(`반복 횟수는 1~${MAX_REPEAT} 사이여야 해요: [${body.trim()}] x${count}`);
      return body;
    }
    return Array.from({ length: n }, () => body).join(' | ');
  });
  if (/[\[\]]/.test(src)) errors.push('괄호 [ ] 뒤에 x반복횟수를 적어 주세요 (예: [Am | G] x4)');

  const trimmed = src.trim().replace(/^\|+|\|+$/g, '').trim();
  if (!trimmed) {
    if (errors.length === 0) errors.push('코드 진행을 입력해 주세요');
    return { errors };
  }

  const bars: Bar[] = [];
  const rawBars = trimmed.split('|');
  rawBars.forEach((raw, i) => {
    const symbols = raw.trim().split(/\s+/).filter(Boolean);
    if (symbols.length === 0) {
      errors.push(`${i + 1}번째 마디가 비어 있어요`);
      return;
    }
    const beats = beatsPerBar / symbols.length;
    const slots: ChordSlot[] = [];
    symbols.forEach((sym, j) => {
      const parsed = parseChord(sym);
      if ('error' in parsed) errors.push(`${i + 1}번째 마디: ${parsed.error}`);
      else slots.push({ chord: parsed, startBeat: j * beats, beats });
    });
    bars.push({ slots });
  });

  if (errors.length) return { errors: [...new Set(errors)] };
  return { bars };
}
