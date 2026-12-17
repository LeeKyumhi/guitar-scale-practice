// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Fretboard } from '../../src/fretboard/Fretboard';
import { getPosition, neighbourPatterns } from '../../src/music/positions';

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
