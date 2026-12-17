import { useEffect, useMemo, useState } from 'react';
import { Fretboard } from './fretboard/Fretboard';
import { computeMarkers } from './fretboard/markers';
import { zoomRange } from './fretboard/zoom';
import { usePlayback } from './hooks/usePlayback';
import { useShortcuts } from './hooks/useShortcuts';
import { activeView } from './music/activeScale';
import { neighbourPatterns } from './music/positions';
import { scalePcs } from './music/scales';
import { OPEN_MIDI, spellPc } from './music/notes';
import { RATES } from './player/types';
import { useApp } from './state/store';
import * as db from './storage/db';
import { barStartTime } from './timing/timeline';
import { BarStrip } from './ui/BarStrip';
import { Legend } from './ui/Legend';
import { Library } from './ui/Library';
import { errorMessage, MediaSlot, type SlotSource } from './ui/MediaSlot';
import { NowNext } from './ui/NowNext';
import { rootNameFor } from './music/theory';
import { HelpOverlay, Toast } from './ui/Overlays';
import { SongEditor } from './ui/SongEditor';
import { scaleName } from './ui/ChordScales';
import { ScaleDock, TopBar, ViewControls } from './ui/TopBar';
import { ScaleStrip } from './ui/ScaleStrip';
import { toggleLoop, togglePlay, Transport } from './ui/Transport';
import './styles/theme.css';

function SongChip() {
  const { song, setLibraryOpen, startEditor } = useApp();
  return (
    <>
      <button type="button" className="chip song-chip" onClick={(e) => { setLibraryOpen(true); e.currentTarget.blur(); }}>
        {song ? (
          <>
            <span className="song-title">{song.title}</span> · <b>{Math.round(song.bpm)} BPM</b>
          </>
        ) : (
          <>♪ 백킹 트랙 고르기</>
        )}
      </button>
      {song && (
        <button type="button" className="chip" title="곡 편집" onClick={() => startEditor(song)}>
          ✎
        </button>
      )}
    </>
  );
}

function usePracticeSource(): SlotSource | null {
  const song = useApp((s) => s.song);
  // Depend on the media identity only: editing sync (t0/bpm) must not reload the player.
  const sourceKey = song ? song.id + '|' + JSON.stringify(song.source) : '';
  const [src, setSrc] = useState<SlotSource | null>(null);
  useEffect(() => {
    let alive = true;
    if (!song) setSrc(null);
    else if (song.source.kind === 'youtube') setSrc({ kind: 'youtube', videoId: song.source.videoId });
    else {
      const { blobKey, fileName } = song.source;
      setSrc(null);
      void db.getBlob(blobKey).then((blob) => {
        if (alive) setSrc(blob ? { kind: 'blob', blob, fileName } : null);
        if (alive && !blob) useApp.getState().setPlayerError('load-failed');
      });
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey]);
  return src;
}

export default function App() {
  const { keyTonic, keyMode, scale, position, labelMode, view, song, libraryOpen, screen, playback, playerError, zoom, focus, follow, chordScales, system, guide, compare, neighbours, intervalFrom, nextMarks, outsideTones, badges } = useApp();
  const { cyclePosition, setPosition, toggleLabel, setLabelMode, setView, cycleView, openSong, setPlayer, setPlayerError, toggleIntervalFrom } = useApp();
  const helpOpen = useApp((s) => s.helpOpen);
  const chordScalesOpen = useApp((s) => s.chordScalesOpen);
  const source = usePracticeSource();
  usePlayback();

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (import.meta.env.DEV && q.get('screen') === 'editor') {
      useApp.getState().startEditor(null);
      return;
    }
    if (import.meta.env.DEV && q.get('demo')) {
      void import('./dev/demo').then((m) => m.seedDemo(q));
      return;
    }
    void db.getAppPrefs().then((p) => {
      useApp.getState().setSystem(p.system);
      useApp.getState().setGuide(p.guide);
      useApp.setState({ nextMarks: p.nextMarks, outsideTones: p.outsideTones, badges: p.badges });
      setLabelMode(p.labelMode);
      setView(p.view);
      if (p.lastSongId) void openSong(p.lastSongId);
    });
  }, [setLabelMode, setView, openSong]);

  const playingNow = playback?.phase === 'playing';
  const current = playingNow ? playback.current : null;
  const next = playback?.next ?? null;
  const showNext = nextMarks && (playback ? (playback.phase === 'playing' ? playback.showNext : playback.beatsUntilStart <= 1) : false);

  // One source of truth for the scale on screen: dots, position box and zoom all use it.
  const active = useMemo(
    () => activeView({ keyTonic, keyMode, scale, position, follow, chordScales, current, system }),
    [keyTonic, keyMode, scale, position, follow, chordScales, current, system],
  );
  // Next chord's guide tones appear two beats before the change.
  const targets = guide && playback?.phase === 'playing' && playback.targetsDue;
  const markers = useMemo(
    () =>
      computeMarkers({
        keyTonic, keyMode, scale: active.scale, scaleRoot: active.root, pattern: active.pattern, position, labelMode, current, next, showNext, view,
        guide, targets, compare: compare === active.scale ? null : compare, intervalFrom, scaleOnly: !outsideTones, badges,
      }),
    [keyTonic, keyMode, active, position, labelMode, current, next, showNext, view, guide, targets, compare, intervalFrom, outsideTones, badges],
  );
  const pos = active.pattern;
  const neighbourBoxes = useMemo(
    () => (neighbours ? neighbourPatterns(active.root, active.scale, system, active.pattern) : []),
    [neighbours, active, system],
  );
  // Focus mode zooms to the position too: the board gets as big as the screen allows.
  const range = useMemo(() => (zoom || focus ? zoomRange(pos) : undefined), [zoom, focus, pos]);
  // The comparison legend only when the comparison scale actually adds notes.
  const compareAdds = !!compare && compare !== active.scale && scalePcs(active.root, compare).some((p) => !scalePcs(active.root, active.scale).includes(p));

  useShortcuts(
    {
      ArrowLeft: () => cyclePosition(-1),
      ArrowRight: () => cyclePosition(1),
      '0': () => setPosition(0),
      '1': () => setPosition(1),
      '2': () => setPosition(2),
      '3': () => setPosition(3),
      '4': () => setPosition(4),
      '5': () => setPosition(5),
      '6': () => setPosition(6),
      '7': () => setPosition(7),
      d: () => toggleLabel(),
      v: () => cycleView(),
      ' ': () => togglePlay(),
      l: () => toggleLoop(),
      '[': () => {
        const s = useApp.getState();
        s.setRate(RATES[Math.max(0, RATES.indexOf(s.rate) - 1)]);
      },
      ']': () => {
        const s = useApp.getState();
        s.setRate(RATES[Math.min(RATES.length - 1, RATES.indexOf(s.rate) + 1)]);
      },
      r: () => {
        const s = useApp.getState();
        if (!s.player || !s.song) return;
        const sync = { bpm: s.song.bpm, t0: s.song.t0, beatsPerBar: s.song.beatsPerBar };
        s.player.seek(s.loop && s.loopOn ? barStartTime(s.loop.startBar, sync) : 0);
      },
      Escape: () => {
        if (useApp.getState().intervalFrom) return useApp.getState().toggleIntervalFrom(null);
        useApp.getState().setPendingLoopStart(null);
        useApp.getState().setFocus(false);
      },
      z: () => useApp.getState().toggleZoom(),
      f: () => useApp.getState().setFocus(!useApp.getState().focus),
      k: () => useApp.getState().toggleClick(),
      t: () => useApp.getState().toggleGuide(),
      n: () => useApp.getState().toggleNeighbours(),
      b: () => useApp.getState().toggleBadges(),
      c: () => {
        if (useApp.getState().song) useApp.getState().cycleFollow();
        else useApp.getState().showToast('스케일 따라가기는 곡을 재생할 때 쓰는 기능이에요');
      },
      ',': (e) => useApp.getState().nudgeSync(e.shiftKey ? -50 : -10),
      '.': (e) => useApp.getState().nudgeSync(e.shiftKey ? 50 : 10),
      '<': () => useApp.getState().nudgeSync(-50),
      '>': () => useApp.getState().nudgeSync(50),
      '?': () => useApp.getState().setHelpOpen(true),
    },
    !libraryOpen && !helpOpen && !chordScalesOpen && screen === 'practice',
  );

  if (screen === 'editor') {
    return (
      <div className="app">
        <SongEditor />
      </div>
    );
  }

  return (
    <div className={'app' + (focus ? ' focus' : '')}>
      {!focus && <TopBar songChip={<SongChip />} />}
      {focus && <div className="focus-hint">집중 모드 · F 또는 Esc로 나가기</div>}
      <main className="practice">
        <div className={'hero' + (song ? '' : ' empty')}>
          <NowNext active={active} />
          {song && (
            <div className="mini-media" hidden={focus}>
              <MediaSlot source={source} onPlayer={setPlayer} onError={setPlayerError} />
            </div>
          )}
        </div>
        {playerError && <p className="err banner">{errorMessage(playerError)}</p>}
        <section className="board-card">
          <div hidden={focus}>
            <ScaleDock keyLocked={!!song} />
            <ScaleStrip active={active} current={current} />
          </div>
          <Fretboard markers={markers} position={pos} range={range} neighbours={neighbourBoxes} onNoteClick={toggleIntervalFrom} dimOutside={!!current} />
          <div className="board-foot" hidden={focus}>
            <Legend
              playing={!!song}
              scaleLabel={scaleName(active.root, active.scale, keyTonic, keyMode, true, rootNameFor(active.root, current))}
              guide={guide}
              nextMarks={nextMarks}
              outsideTones={outsideTones}
              compareLabel={compareAdds ? '+ ' + scaleName(active.root, compare!, keyTonic, keyMode, true) : undefined}
              neighbours={neighbours && neighbourBoxes.length > 0}
              intervalLabel={intervalFrom ? spellPc(OPEN_MIDI[intervalFrom.string] + intervalFrom.fret, keyTonic, keyMode) : undefined}
            />
            {intervalFrom && (
              <button type="button" className="chip on" onClick={(e) => { e.currentTarget.blur(); toggleIntervalFrom(null); }} title="Esc">
                ✕ 인터벌 해제
              </button>
            )}
            <ViewControls />
          </div>
        </section>
        <BarStrip />
      </main>
      <Transport />
      <Library />
      <HelpOverlay />
      <Toast />
    </div>
  );
}
