// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Fretboard } from '../../src/fretboard/Fretboard';
import { getPosition, neighbourPatterns } from '../../src/music/positions';
import { computeMarkers } from '../../src/fretboard/markers';
import { parseChord, type ChordInfo } from '../../src/music/chords';

const pos = getPosition(9, 'minorPentatonic', 1);

describe('Fretboard outline', () => {
  it('draws the position as an outline path, not a column rect', () => {
    const { container } = render(<Fretboard markers={[]} position={pos} />);
    expect(container.querySelectorAll('path.fb-box')).toHaveLength(1);
    expect(container.querySelector('rect.fb-box')).toBeNull();
  });
  it('draws neighbour shapes as dashed outlines', () => {
    const nb = neighbourPatterns(9, 'minorPentatonic', 'box', pos);
    const { container } = render(<Fretboard markers={[]} position={pos} neighbours={nb} />);
    expect(container.querySelectorAll('path.fb-nbox')).toHaveLength(nb.length);
    expect(container.querySelector('path.fb-nbox')!.getAttribute('stroke-dasharray')).toBe('7 6');
  });
  it('zoomed range: outlines stay inside the board clip', () => {
    const { container } = render(<Fretboard markers={[]} position={pos} range={{ start: 4, end: 9 }} />);
    expect(container.querySelector('path.fb-box')!.closest('g[clip-path="url(#fb-clip)"]')).not.toBeNull();
  });
  it('no position: no outline', () => {
    const { container } = render(<Fretboard markers={[]} position={null} />);
    expect(container.querySelector('path.fb-box')).toBeNull();
  });
});

describe('Fretboard badges', () => {
  it('renders a badge next to the note name', () => {
    const markers = computeMarkers({ keyTonic: 9, keyMode: 'minor', scale: 'minorPentatonic', position: 1, labelMode: 'name',
      current: parseChord('Am') as ChordInfo, next: null, showNext: false, view: 'all', badges: true });
    const { container } = render(<Fretboard markers={markers} position={pos} />);
    const badges = [...container.querySelectorAll('.fb-badge text')].map((t) => t.textContent);
    expect(badges).toContain('♭3');
    expect(badges.length).toBe(markers.filter((m) => m.badge).length);
  });
});
