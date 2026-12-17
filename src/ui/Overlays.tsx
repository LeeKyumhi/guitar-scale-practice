import { useEffect, useState } from 'react';
import { useApp } from '../state/store';

const SHORTCUTS: [string, string][] = [
  ['Space', '재생 / 일시정지'],
  ['← / →', '이전 / 다음 포지션'],
  ['1 ~ 7 · 0', '포지션 바로 선택 (6·7은 3NPS) · 전체'],
  ['V', '보기: 전체 → 포지션만 → 코드톤만'],
  ['D', '라벨: 음이름 ↔ 도수 (코드 기준 도수는 지판 아래 버튼)'],
  ['L', '구간 반복 (범위가 없으면 지금 진행 한 바퀴)'],
  ['Shift + 마디 클릭', '구간 반복 시작 / 끝 지정'],
  ['[ / ]', '재생 속도 낮추기 / 올리기'],
  ['R', '구간 시작 (또는 처음)으로'],
  ['Z', '포지션 확대 / 전체 지판'],
  ['F', '집중 모드 (상단 메뉴 숨기기)'],
  ['K', '메트로놈 클릭 켜기 / 끄기'],
  ['C', '스케일 따라가기: 키 고정 → 코드별 펜타 → 코드별 모드'],
  ['T', '목표음: 3·7도 강조 + 다음 코드 목표음(2박 전)'],
  ['N', '이웃 포지션 범위 보기'],
  ['B', '도수 배지: 음이름 옆에 지금 코드 기준 도수'],
  ['클릭', '지판의 음 클릭: 그 음 기준 도수와 1·3·5·7 보기 (Esc로 해제)'],
  [', / .', '싱크 −10ms / +10ms (Shift: 50ms)'],
  ['?', '이 도움말'],
];

export function HelpOverlay() {
  const { helpOpen, setHelpOpen } = useApp();
  useEffect(() => {
    if (!helpOpen) return;
    const onKey = (e: KeyboardEvent) => (e.key === 'Escape' || e.key === '?') && setHelpOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, setHelpOpen]);
  if (!helpOpen) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setHelpOpen(false)}>
      <section className="sheet help" role="dialog" aria-label="단축키">
        <header>
          <h2>단축키</h2>
          <button type="button" className="btn ghost" aria-label="닫기" onClick={() => setHelpOpen(false)}>✕</button>
        </header>
        <dl>
          {SHORTCUTS.map(([k, v]) => (
            <div key={k}>
              <dt><kbd>{k}</kbd></dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function Toast() {
  const toast = useApp((s) => s.toast);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!toast) return;
    setVisible(true);
    const id = setTimeout(() => setVisible(false), 1400);
    return () => clearTimeout(id);
  }, [toast]);
  return (
    <div className={'toast' + (visible ? ' show' : '')} role="status" aria-live="polite">
      {toast?.msg}
    </div>
  );
}
