import { useEffect, useState } from 'react';
import { useApp } from '../state/store';
import { barStartTime } from '../timing/timeline';
import { analyzeChord } from '../music/theory';

const CELLS = 8;

export function BarStrip() {
  const { song, bars, playback, player, playing, loop, loopOn, pendingLoopStart, duration, keyTonic, keyMode } = useApp();
  const { setLoop, setLoopOn, setPendingLoopStart } = useApp();
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (playing) setOffset(0);
  }, [playing]);
  if (!song || !bars) return null;

  const sync = { bpm: song.bpm, t0: song.t0, beatsPerBar: song.beatsPerBar };
  const barLen = (60 / song.bpm) * song.beatsPerBar;
  const lastBar = duration > 0 ? Math.max(0, Math.floor((duration - song.t0) / barLen) - 1) : Infinity;
  const cur = playback?.phase === 'playing' ? playback.barAbs : -1;
  const first = Math.max(0, Math.min(Math.max(0, cur - 1) + offset, lastBar === Infinity ? Infinity : Math.max(0, lastBar - CELLS + 1)));
  const cells = Array.from({ length: CELLS }, (_, i) => first + i).filter((b) => b <= lastBar);

  const symbolsOf = (b: number) => bars[b % bars.length].slots.map((s) => s.chord.symbol).join(' ');
  const numeralsOf = (b: number) =>
    bars[b % bars.length].slots.map((s, i, slots) => {
      const following = i + 1 < slots.length ? slots[i + 1].chord : bars[(b + 1) % bars.length].slots[0].chord;
      const a = analyzeChord(s.chord, keyTonic, keyMode, following);
      return (
        <i key={i} className={a?.fn ? 'fn-' + a.fn : ''}>
          {a?.numeral ?? '—'}
        </i>
      );
    });
  const inLoop = (b: number) => !!loop && b >= loop.startBar && b <= loop.endBar;

  return (
    <div
      className="barstrip"
      onWheel={(e) => {
        if (playing) return;
        setOffset((o) => o + (e.deltaY + e.deltaX > 0 ? 1 : -1));
      }}
    >
      {cells.map((b) => {
        const cls = ['bar'];
        if (b < cur) cls.push('past');
        if (b === cur) cls.push('cur');
        if (b === (loopOn && loop && cur === loop.endBar ? loop.startBar : cur + 1)) cls.push('nx');
        if (b % bars.length === 0) cls.push('cycle');
        if (inLoop(b)) cls.push(loopOn ? 'loop on' : 'loop');
        if (pendingLoopStart === b) cls.push('pending');
        return (
          <button
            type="button"
            key={b}
            className={cls.join(' ')}
            title="클릭: 이 마디로 이동 · Shift+클릭: 구간 반복 시작/끝"
            onClick={(e) => {
              e.currentTarget.blur();
              if (e.shiftKey) {
                if (pendingLoopStart === null) setPendingLoopStart(b);
                else {
                  setLoop({ startBar: Math.min(pendingLoopStart, b), endBar: Math.max(pendingLoopStart, b) });
                  setPendingLoopStart(null);
                  setLoopOn(true);
                }
                return;
              }
              player?.seek(barStartTime(b, sync));
            }}
          >
            <span className="sym">{symbolsOf(b)}</span>
            <span className="rn">{numeralsOf(b)}</span>
            <small>{b + 1}</small>
            {b === cur && playback?.phase === 'playing' && (
              <span className="ph" style={{ width: `${Math.min(100, playback.progressInBar * 100)}%` }} />
            )}
          </button>
        );
      })}
    </div>
  );
}
