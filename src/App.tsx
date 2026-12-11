import { useEffect, useMemo } from 'react';
import { Fretboard } from './fretboard/Fretboard';
import { computeMarkers } from './fretboard/markers';
import { useShortcuts } from './hooks/useShortcuts';
import { getPosition } from './music/positions';
import { useApp } from './state/store';
import * as db from './storage/db';
import { Legend } from './ui/Legend';
import { Library } from './ui/Library';
import { SongEditor } from './ui/SongEditor';
import { TopBar } from './ui/TopBar';
import './styles/theme.css';

function SongChip() {
  const { song, setLibraryOpen } = useApp();
  return (
    <button type="button" className="chip song-chip" onClick={(e) => { setLibraryOpen(true); e.currentTarget.blur(); }}>
      {song ? (
        <>
          <span className="song-title">{song.title}</span> · <b>{Math.round(song.bpm)} BPM</b>
        </>
      ) : (
        <>♪ 백킹 트랙 고르기</>
      )}
    </button>
  );
}

export default function App() {
  const { keyTonic, keyMode, scale, position, labelMode, song, libraryOpen, screen } = useApp();
  const { cyclePosition, setPosition, toggleLabel, setLabelMode, openSong } = useApp();

  useEffect(() => {
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('screen') === 'editor') {
      useApp.getState().startEditor(null);
      return;
    }
    void db.getAppPrefs().then((p) => {
      setLabelMode(p.labelMode);
      if (p.lastSongId) void openSong(p.lastSongId);
    });
  }, [setLabelMode, openSong]);

  const markers = useMemo(
    () => computeMarkers({ keyTonic, keyMode, scale, position, labelMode, current: null, next: null, showNext: false }),
    [keyTonic, keyMode, scale, position, labelMode],
  );
  const pos = useMemo(() => (position === 0 ? null : getPosition(keyTonic, scale, position)), [keyTonic, scale, position]);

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
      d: () => toggleLabel(),
    },
    !libraryOpen && screen === 'practice',
  );

  if (screen === 'editor') {
    return (
      <div className="app">
        <SongEditor />
      </div>
    );
  }

  return (
    <div className="app">
      <TopBar keyLocked={!!song} songChip={<SongChip />} />
      <main className="practice">
        <Fretboard markers={markers} position={pos} />
        <Legend playing={false} />
      </main>
      <Library />
    </div>
  );
}
