import { RATES, type Rate } from '../player/types';
import { useApp } from '../state/store';
import { cycleLoopAt, fitLoopToDuration } from '../timing/loop';
import { Segmented } from './TopBar';

export const fmt = (t: number) => {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function toggleLoop() {
  const s = useApp.getState();
  if (!s.song || !s.bars) return;
  if (s.loopOn) return s.setLoopOn(false);
  if (!s.loop) {
    const bar = s.playback?.phase === 'playing' ? s.playback.barAbs : 0;
    const sync = { bpm: s.song.bpm, t0: s.song.t0, beatsPerBar: s.song.beatsPerBar };
    s.setLoop(fitLoopToDuration(cycleLoopAt(bar, s.bars.length), sync, s.duration, s.bars.length));
  }
  s.setLoopOn(true);
}

export function togglePlay() {
  const { player } = useApp.getState();
  if (!player) return;
  if (player.isPlaying()) player.pause();
  else player.play();
}

export function Transport() {
  const { song, player, playing, time, duration, rate, setRate, loop, loopOn, setLoop, setLoopOn, pendingLoopStart } = useApp();
  if (!song) return null;
  return (
    <footer className="transport">
      <button type="button" className="play" aria-label={playing ? '일시정지 (Space)' : '재생 (Space)'} disabled={!player} onClick={(e) => { togglePlay(); e.currentTarget.blur(); }}>
        {playing ? '❚❚' : '▶'}
      </button>
      <span className="time mono">{fmt(time)}</span>
      <input
        className="seek"
        type="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={Math.min(time, duration || 1)}
        style={{ ['--p' as string]: `${duration ? (time / duration) * 100 : 0}%` }}
        onChange={(e) => player?.seek(Number(e.target.value))}
        onMouseUp={(e) => e.currentTarget.blur()}
        aria-label="탐색"
      />
      <span className="time mono">{fmt(duration)}</span>
      <button
        type="button"
        className={'chip loop-chip' + (loopOn ? ' on' : '')}
        title="구간 반복 (L) · 마디 칸을 Shift+클릭해서 범위를 정해요"
        onClick={(e) => { toggleLoop(); e.currentTarget.blur(); }}
      >
        ⟲ 구간 반복{loop ? ` ${loop.startBar + 1}–${loop.endBar + 1}마디` : ''}
      </button>
      {pendingLoopStart !== null && <span className="muted">끝 마디를 Shift+클릭하세요</span>}
      {loop && (
        <button type="button" className="btn ghost small" title="구간 지우기" onClick={() => { setLoop(null); setLoopOn(false); }}>
          ✕
        </button>
      )}
      <Segmented
        title="재생 속도 ([ ])"
        value={String(rate)}
        onChange={(v) => setRate(Number(v) as Rate)}
        options={RATES.map((r) => ({ value: String(r), label: r === 1 ? '1×' : `${r}×` }))}
      />
    </footer>
  );
}
