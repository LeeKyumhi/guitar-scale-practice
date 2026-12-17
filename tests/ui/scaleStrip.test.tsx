// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { ScaleStrip } from '../../src/ui/ScaleStrip';
import { useApp } from '../../src/state/store';
import { activeView } from '../../src/music/activeScale';
import { parseChord, type ChordInfo } from '../../src/music/chords';

const view = (scale: any) => activeView({ keyTonic: 9, keyMode: 'minor', scale, position: 1, follow: 'key', current: null });
afterEach(cleanup);
beforeEach(() => useApp.setState({ keyTonic: 9, keyMode: 'minor', scale: 'minorPentatonic', position: 1 }));

describe('ScaleStrip', () => {
  it('shows scale, five tones with chord tones lit, position and relative scale', () => {
    const { container, getByText } = render(<ScaleStrip active={view('minorPentatonic')} current={parseChord('Am') as ChordInfo} />);
    expect(getByText('A 마이너 펜타토닉')).toBeTruthy();
    expect(container.querySelectorAll('.st-tone')).toHaveLength(5);
    expect(container.querySelectorAll('.st-tone.hl')).toHaveLength(3);
    expect(getByText('1 · 5–8프렛')).toBeTruthy();
    expect(getByText('나란한조')).toBeTruthy();
    expect(getByText('C 메이저 펜타')).toBeTruthy();
  });
  it('hides the relative cell when the scale has none', () => {
    useApp.setState({ scale: 'harmonicMinor' });
    const { queryByText } = render(<ScaleStrip active={view('harmonicMinor')} current={null} />);
    expect(queryByText('나란한조')).toBeNull();
    expect(queryByText('같은 음')).toBeNull();
  });
  it('following B♭ mixolydian in C major: root chip and parent major are spelled with flats', () => {
    useApp.setState({ keyTonic: 0, keyMode: 'major', scale: 'major', position: 1 });
    const { container, getByText } = render(<ScaleStrip active={{ root: 10, scale: 'mixolydian', pattern: null, source: 'auto' }} current={parseChord('B♭') as ChordInfo} />);
    expect(container.querySelector('.st-tone')!.textContent).toBe('B♭ 1');
    expect(getByText('E♭ 메이저')).toBeTruthy();
  });
});
