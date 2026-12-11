import type { ReactNode } from 'react';
import type { PositionChoice } from '../fretboard/markers';
import { pcName } from '../music/notes';
import { SCALE_LABELS, SCALE_TYPES, type ScaleType } from '../music/scales';
import { useApp } from '../state/store';

const blurAfter = (e: { currentTarget: HTMLElement }) => e.currentTarget.blur();

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  title,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  title?: string;
}) {
  return (
    <span className="seg" role="radiogroup" title={title}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={(e) => {
            onChange(o.value);
            blurAfter(e);
          }}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}

export function TopBar({ songChip, keyLocked }: { songChip?: ReactNode; keyLocked: boolean }) {
  const { keyTonic, keyMode, scale, position, labelMode, setKey, setScale, setPosition, cyclePosition, setLabelMode } = useApp();
  return (
    <header className="topbar">
      <span className="logo">🎸 Fretline</span>
      {songChip}
      <label className={'chip' + (keyLocked ? ' locked' : '')} title={keyLocked ? '곡의 키예요. 바꾸려면 곡 편집에서 바꿔 주세요.' : '키'}>
        키
        <select
          value={keyTonic}
          disabled={keyLocked}
          onChange={(e) => {
            setKey(Number(e.target.value), keyMode);
            e.currentTarget.blur();
          }}
        >
          {Array.from({ length: 12 }, (_, pc) => (
            <option key={pc} value={pc}>
              {pcName(pc)}
            </option>
          ))}
        </select>
        <select
          value={keyMode}
          disabled={keyLocked}
          onChange={(e) => {
            setKey(keyTonic, e.target.value as 'major' | 'minor');
            e.currentTarget.blur();
          }}
        >
          <option value="minor">minor</option>
          <option value="major">major</option>
        </select>
      </label>
      <label className="chip">
        스케일
        <select
          value={scale}
          onChange={(e) => {
            setScale(e.target.value as ScaleType);
            e.currentTarget.blur();
          }}
        >
          {SCALE_TYPES.map((t) => (
            <option key={t} value={t}>
              {SCALE_LABELS[t]}
            </option>
          ))}
        </select>
      </label>
      <span className="chip pos">
        <button type="button" aria-label="이전 포지션 (←)" onClick={(e) => { cyclePosition(-1); blurAfter(e); }}>‹</button>
        포지션
        <select
          value={position}
          onChange={(e) => {
            setPosition(Number(e.target.value) as PositionChoice);
            e.currentTarget.blur();
          }}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
          <option value={0}>전체</option>
        </select>
        <button type="button" aria-label="다음 포지션 (→)" onClick={(e) => { cyclePosition(1); blurAfter(e); }}>›</button>
      </span>
      <span className="spacer" />
      <Segmented
        title="음이름/도수 (D)"
        value={labelMode}
        onChange={setLabelMode}
        options={[
          { value: 'name', label: '음이름' },
          { value: 'degree', label: '도수' },
        ]}
      />
    </header>
  );
}
