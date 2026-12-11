import { useMemo } from 'react';
import { Fretboard } from './fretboard/Fretboard';
import { computeMarkers } from './fretboard/markers';
import { useShortcuts } from './hooks/useShortcuts';
import { getPosition } from './music/positions';
import { useApp } from './state/store';
import { Legend } from './ui/Legend';
import { TopBar } from './ui/TopBar';
import './styles/theme.css';

export default function App() {
  const { keyTonic, keyMode, scale, position, labelMode, cyclePosition, setPosition, toggleLabel } = useApp();

  const markers = useMemo(
    () => computeMarkers({ keyTonic, keyMode, scale, position, labelMode, current: null, next: null, showNext: false }),
    [keyTonic, keyMode, scale, position, labelMode],
  );
  const pos = useMemo(() => (position === 0 ? null : getPosition(keyTonic, scale, position)), [keyTonic, scale, position]);

  useShortcuts({
    ArrowLeft: () => cyclePosition(-1),
    ArrowRight: () => cyclePosition(1),
    '0': () => setPosition(0),
    '1': () => setPosition(1),
    '2': () => setPosition(2),
    '3': () => setPosition(3),
    '4': () => setPosition(4),
    '5': () => setPosition(5),
    d: () => toggleLabel(),
  });

  return (
    <div className="app">
      <TopBar keyLocked={false} />
      <main className="practice">
        <Fretboard markers={markers} position={pos} />
        <Legend playing={false} />
      </main>
    </div>
  );
}
