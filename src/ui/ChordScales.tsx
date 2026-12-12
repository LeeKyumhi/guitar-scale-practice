import { useEffect, useMemo } from 'react';
import { chordScaleFor, overrideRoots } from '../music/chordScale';
import { spellPc, type Pc } from '../music/notes';
import { rootNameFor } from '../music/theory';
import { SCALE_GROUPS, SCALE_LABELS, SCALE_SHORT, type ScaleType } from '../music/scales';
import { FOLLOW_LABELS, useApp } from '../state/store';
import type { Follow } from '../music/activeScale';

export function scaleName(root: Pc, scale: ScaleType, keyTonic: Pc, keyMode: 'major' | 'minor', short = false, rootName?: string): string {
  return (rootName ?? spellPc(root, keyTonic, keyMode)) + ' ' + (short ? SCALE_SHORT : SCALE_LABELS)[scale];
}

/** Top-bar control: does the scale follow the chords, plus the per-chord editor. */
export function FollowControls() {
  const { follow, setFollow, chordScalesOpen: open, setChordScalesOpen: setOpen } = useApp();
  return (
    <>
      <label className={'chip' + (follow !== 'key' ? ' on' : '')} title="스케일 따라가기 (C) — 코드가 바뀌면 스케일도 바꿔 보여 줘요">
        따라가기
        <select
          value={follow}
          onChange={(e) => {
            setFollow(e.target.value as Follow);
            e.currentTarget.blur();
          }}
        >
          {(Object.keys(FOLLOW_LABELS) as Follow[]).map((f) => (
            <option key={f} value={f}>
              {FOLLOW_LABELS[f]}
            </option>
          ))}
        </select>
      </label>
      {follow !== 'key' && (
        <button type="button" className="chip" title="코드마다 스케일 직접 고르기" onClick={(e) => { setOpen(true); e.currentTarget.blur(); }}>
          코드별 스케일
        </button>
      )}
      {open && <ChordScalesSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function ChordScalesSheet({ onClose }: { onClose: () => void }) {
  const { bars, keyTonic, keyMode, follow, chordScales, setChordScale } = useApp();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const chords = useMemo(() => {
    const seen = new Map<string, NonNullable<typeof bars>[number]['slots'][number]['chord']>();
    for (const b of bars ?? []) for (const s of b.slots) if (s.chord.rootPc !== null && !seen.has(s.chord.symbol)) seen.set(s.chord.symbol, s.chord);
    return [...seen.values()];
  }, [bars]);
  const level = follow === 'penta' ? 'penta' : 'mode';

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet chord-scales" role="dialog" aria-label="코드별 스케일">
        <header>
          <h2>코드별 스케일</h2>
          <button type="button" className="btn ghost" aria-label="닫기" onClick={onClose}>✕</button>
        </header>
        <p className="muted">자동은 {FOLLOW_LABELS[follow]} 규칙으로 골라요. 바꾸면 이 곡에서 그 코드가 나올 때마다 적용돼요.</p>
        {chords.length === 0 && <p className="muted">코드 진행이 없어요.</p>}
        <ul>
          {chords.map((c) => {
            const auto = chordScaleFor(c, keyTonic, keyMode, level);
            const autoLabel = auto ? scaleName(auto.root, auto.scale, keyTonic, keyMode, false, rootNameFor(auto.root, c)) : '키 스케일 그대로';
            const custom = chordScales[c.symbol];
            const roots = overrideRoots(c.rootPc as Pc, keyTonic, custom);
            return (
              <li key={c.symbol}>
                <span className="sym">{c.symbol}</span>
                <select
                  className="input"
                  value={custom ? custom.root + ':' + custom.scale : 'auto'}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'auto') setChordScale(c.symbol, null);
                    else {
                      const [r, s] = v.split(':');
                      setChordScale(c.symbol, { root: Number(r), scale: s as ScaleType });
                    }
                    e.currentTarget.blur();
                  }}
                >
                  <option value="auto">자동 · {autoLabel}</option>
                  {roots.map((r) =>
                    SCALE_GROUPS.map((g) => (
                      <optgroup key={r + g.label} label={(rootNameFor(r, c) ?? spellPc(r, keyTonic, keyMode)) + ' 기준 · ' + g.label}>
                        {g.types.map((t) => (
                          <option key={t} value={r + ':' + t}>
                            {scaleName(r, t, keyTonic, keyMode, false, rootNameFor(r, c))}
                          </option>
                        ))}
                      </optgroup>
                    )),
                  )}
                </select>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
