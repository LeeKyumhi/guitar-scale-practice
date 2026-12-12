import { useEffect, useRef } from 'react';
import { useApp } from '../state/store';
import { loopEntrySeek, loopRange, shouldWrap } from '../timing/loop';
import { MediaClock } from '../timing/mediaClock';
import { beatIndexAt, timelineAt, type Sync, type TimelineState } from '../timing/timeline';
import { clickForBeat } from '../timing/nudge';
import { playClick } from '../audio/click';
import { useFrame } from './useFrame';

function sameState(a: TimelineState | null, b: TimelineState): boolean {
  if (!a || a.phase !== b.phase) return false;
  if (a.phase === 'intro' && b.phase === 'intro') return a.beatsUntilStart === b.beatsUntilStart;
  if (a.phase === 'playing' && b.phase === 'playing') {
    return (
      a.barAbs === b.barAbs &&
      a.current === b.current &&
      a.next === b.next &&
      a.showNext === b.showNext &&
      a.beatsUntilNext === b.beatsUntilNext &&
      a.targetsDue === b.targetsDue &&
      Math.floor(a.beatInBar * 4) === Math.floor(b.beatInBar * 4)
    );
  }
  return false;
}

/** Drives all synced state from the player's media time, once per animation frame. */
export function usePlayback() {
  const player = useApp((s) => s.player);
  const song = useApp((s) => s.song);
  const bars = useApp((s) => s.bars);
  const clock = useRef(new MediaClock());
  const lastTimeSet = useRef(0);
  const lastBeat = useRef<number | null>(null);

  useEffect(() => {
    if (!player) return;
    const st = useApp.getState();
    player.setRate(st.rate);
    st.setPlaying(player.isPlaying());
    const resume = st.song ? st.takeResumeAt(st.song.id) : null;
    if (resume !== null) {
      // A YouTube player starts playing on its first seek; stay paused like the file player.
      const was = player.isPlaying();
      player.seek(resume);
      if (!was) player.pause();
    }
    const off = player.on('state', () => useApp.getState().setPlaying(player.isPlaying()));
    return off;
  }, [player]);

  // Switching a loop on (or changing its range) while outside it jumps to its start.
  const loop = useApp((s) => s.loop);
  const loopOn = useApp((s) => s.loopOn);
  useEffect(() => {
    if (!player || !song || !loopOn || !loop) return;
    const range = loopRange(loop, { bpm: song.bpm, t0: song.t0, beatsPerBar: song.beatsPerBar });
    const to = loopEntrySeek(player.getCurrentTime(), range);
    if (to !== null) {
      player.seek(to);
      clock.current.reset(to, performance.now());
    }
  }, [player, song, loop, loopOn]);

  useFrame((nowMs) => {
    if (!player || !song) return;
    const s = useApp.getState();
    clock.current.sample(player.getCurrentTime(), player.getRate(), player.isPlaying(), nowMs);
    let t = clock.current.now(nowMs);
    const sync: Sync = { bpm: song.bpm, t0: song.t0, beatsPerBar: song.beatsPerBar };

    if (s.loopOn && s.loop && player.isPlaying()) {
      const range = loopRange(s.loop, sync);
      // Wrap only when playback crosses the end naturally; a manual seek past it is respected.
      if (shouldWrap(t, range) && t < range.end + 0.5) {
        player.seek(range.start);
        clock.current.reset(range.start, nowMs);
        t = range.start;
        // Count the jump as one beat forward so the loop's first downbeat still clicks.
        lastBeat.current = beatIndexAt(range.start, sync) - 1;
      }
    }

    const beat = beatIndexAt(t, sync);
    const click = clickForBeat(lastBeat.current, beat, sync.beatsPerBar);
    lastBeat.current = beat;
    if (click && s.clickOn && player.isPlaying()) playClick(click.accent);

    if (bars) {
      const next = timelineAt(t, bars, sync, s.loopOn && s.loop ? s.loop : null);
      if (!sameState(s.playback, next)) s.setPlayback(next);
    }
    if (nowMs - lastTimeSet.current > 100) {
      lastTimeSet.current = nowMs;
      s.setTime(t, player.getDuration());
    }
  }, !!player && !!song);
}
