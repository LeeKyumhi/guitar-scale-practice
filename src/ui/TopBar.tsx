import type { ReactNode } from 'react';
import type { PositionChoice } from '../fretboard/markers';
import { pcName } from '../music/notes';
import { SCALE_GROUPS, SCALE_LABELS, type ScaleType } from '../music/scales';
import { FollowControls } from './ChordScales';
import { effectiveSystem, positionCount, type PositionSystem } from '../music/positions';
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

export function TopBar({ songChip }: { songChip?: ReactNode }) {
  return (
    <header className="topbar">
      <span className="logo">
        <span className="logo-mark">F</span>Fretline
      </span>
      {songChip}
      <span className="spacer" />
      <button type="button" className="chip" title="단축키 (?)" onClick={(e) => { useApp.getState().setHelpOpen(true); e.currentTarget.blur(); }}>
        ⌨︎ 단축키
      </button>
    </header>
  );
}

/** Scale settings, sitting on top of the fretboard: key · scale/fingering/position · follow. */
export function ScaleDock({ keyLocked }: { keyLocked: boolean }) {
  const { keyTonic, keyMode, scale, position, setKey, setScale, setPosition, cyclePosition, system, setSystem, compare, setCompare } = useApp();
  const count = positionCount(system, scale);
  const threeNpsOff = system === '3nps' && effectiveSystem(system, scale) === 'box';
  return (
    <div className="dock">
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
      <span className="dock-sep" />
      <label className="chip">
        스케일
        <select
          value={scale}
          onChange={(e) => {
            setScale(e.target.value as ScaleType);
            e.currentTarget.blur();
          }}
        >
          {SCALE_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.types.map((t) => (
                <option key={t} value={t}>
                  {SCALE_LABELS[t]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="chip" title={threeNpsOff ? '펜타토닉·블루스는 줄당 3음 패턴이 없어 5포지션으로 보여 줘요' : '운지: 5포지션(CAGED, 펜타 박스 기반) / 3NPS(줄당 3음 · 7패턴)'}>
        운지
        <select
          value={system}
          onChange={(e) => {
            setSystem(e.target.value as PositionSystem);
            e.currentTarget.blur();
          }}
        >
          <option value="box">5포지션</option>
          <option value="3nps">3NPS{threeNpsOff ? ' (이 스케일은 5포지션)' : ''}</option>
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
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
          <option value={0}>전체</option>
        </select>
        <button type="button" aria-label="다음 포지션 (→)" onClick={(e) => { cyclePosition(1); blurAfter(e); }}>›</button>
      </span>
      <label className={'chip' + (compare ? ' on-extra' : '')} title="같은 근음의 다른 스케일과 비교: 지금 스케일에 없는 음을 보라색 점선으로 덧그려요">
        비교
        <select
          value={compare ?? ''}
          onChange={(e) => {
            setCompare((e.target.value || null) as ScaleType | null);
            e.currentTarget.blur();
          }}
        >
          <option value="">없음</option>
          {SCALE_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.types.map((t) => (
                <option key={t} value={t}>
                  + {SCALE_LABELS[t]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {keyLocked && (
        <>
          <span className="dock-sep" />
          <FollowControls />
        </>
      )}
    </div>
  );
}

export function ViewControls() {
  const { labelMode, view, setLabelMode, setView, zoom, toggleZoom, setFocus, song, guide, toggleGuide, neighbours, toggleNeighbours, nextMarks, toggleNextMarks, outsideTones, toggleOutsideTones, badges, toggleBadges } = useApp();
  return (
    <span className="view-controls">
      {song && (
        <button type="button" className={'chip' + (guide ? ' on' : '')} title="목표음 (T) — 지금 코드의 3·7도 강조, 다음 코드의 3·7도를 2박 전부터 표시" onClick={(e) => { toggleGuide(); e.currentTarget.blur(); }}>
          ◎ 목표음
        </button>
      )}
      {song && (
        <button type="button" className={'chip' + (nextMarks ? ' on' : '')} aria-pressed={nextMarks} title="다음 코드 표시 — 코드가 바뀌기 1박 전에 다음 코드 음을 점선 동그라미로" onClick={(e) => { toggleNextMarks(); e.currentTarget.blur(); }}>
          ◌ 다음 코드
        </button>
      )}
      {song && (
        <button type="button" className={'chip' + (outsideTones ? ' on' : '')} aria-pressed={outsideTones} title="스케일 밖 코드음 — 끄면 고른 스케일의 음만 보여요" onClick={(e) => { toggleOutsideTones(); e.currentTarget.blur(); }}>
          ○ 스케일 밖 음
        </button>
      )}
      <button
        type="button"
        className={'chip' + (badges ? ' on' : '')}
        aria-pressed={badges}
        disabled={labelMode !== 'name'}
        title={'도수 배지 (B) — 음이름 옆에 지금 코드 기준 도수' + (labelMode !== 'name' ? ' · 음이름 라벨에서만' : '')}
        onClick={(e) => { toggleBadges(); e.currentTarget.blur(); }}
      >
        ① 도수 배지
      </button>
      <button type="button" className={'chip' + (neighbours ? ' on' : '')} title="이웃 포지션 (N) — 앞뒤 포지션 범위를 점선으로" onClick={(e) => { toggleNeighbours(); e.currentTarget.blur(); }}>
        ⇆ 이웃
      </button>
      <button type="button" className={'chip' + (zoom ? ' on' : '')} title="포지션 확대 (Z)" onClick={(e) => { toggleZoom(); e.currentTarget.blur(); }}>
        {zoom ? '⊖ 전체 지판' : '⊕ 포지션 확대'}
      </button>
      <button type="button" className="chip" title="집중 모드 (F)" onClick={(e) => { setFocus(true); e.currentTarget.blur(); }}>
        ⛶ 집중
      </button>
      <Segmented
        title="보기 (V) — 전체 / 포지션만 / 코드톤만"
        value={view}
        onChange={setView}
        options={[
          { value: 'all', label: '전체' },
          { value: 'position', label: '포지션만' },
          { value: 'chordTones', label: '코드톤만' },
        ]}
      />
      <Segmented
        title="라벨 (D) — 음이름 / 키 기준 도수 / 지금 코드 기준 도수"
        value={labelMode}
        onChange={setLabelMode}
        options={[
          { value: 'name', label: '음이름' },
          { value: 'degree', label: '도수' },
          { value: 'chord', label: '코드 도수' },
        ]}
      />
    </span>
  );
}
