import type { ActiveView } from '../music/activeScale';
import { useApp } from '../state/store';
import { scaleName } from './ChordScales';

export function NowNext({ active }: { active?: ActiveView }) {
  const { song, playback, bars, follow, keyTonic, keyMode } = useApp();
  if (!song) {
    return (
      <div className="nownext empty onboarding">
        <div>
          <b className="ob-title">백킹 트랙에 맞춰 지금 코드의 음을 지판에 켜 보세요</b>
          <ol className="ob-steps">
            <li>유튜브 링크나 음원 파일</li>
            <li>코드 진행 입력</li>
            <li>첫 박부터 Space로 박자 탭</li>
          </ol>
        </div>
        <button type="button" className="btn primary" onClick={() => useApp.getState().startEditor(null)}>
          + 백킹 트랙 등록
        </button>
        <span className="muted">지금은 스케일 보기 모드예요. ←/→로 포지션을 바꿔 보세요.</span>
      </div>
    );
  }
  if (!bars) return <div className="nownext empty"><span className="err">코드 진행에 오류가 있어요. 곡 편집에서 고쳐 주세요.</span></div>;
  const bpb = song.beatsPerBar;
  if (!playback || playback.phase === 'intro') {
    const left = playback?.phase === 'intro' ? playback.beatsUntilStart : null;
    return (
      <div className="nownext">
        <span className="lbl">지금</span>
        <span className="cur intro">{left === null ? '대기' : '인트로'}</span>
        {left !== null && <span className="count">첫 마디까지 {left}박</span>}
        <span className="lbl">다음</span>
        <span className="nx">{(playback?.next ?? bars[0].slots[0].chord).symbol}</span>
      </div>
    );
  }
  const beat = Math.floor(playback.beatInBar);
  return (
    <div className="nownext">
      <span className="lbl">지금</span>
      <span className={'cur' + (playback.current.rootPc === null ? ' nc' : '')} key={playback.barAbs + playback.current.symbol}>
        {playback.current.symbol}
      </span>
      {active && follow !== 'key' && (
        <span className={'scale-tag' + (active.source === 'custom' ? ' custom' : '')} title={active.source === 'custom' ? '직접 고른 스케일' : '자동으로 고른 스케일'}>
          {scaleName(active.root, active.scale, keyTonic, keyMode, true)}
        </span>
      )}
      <span className="beats big">
        {Array.from({ length: bpb }, (_, i) => (
          <i key={i} className={i <= beat ? 'on' : ''} />
        ))}
      </span>
      <span className="lbl">다음</span>
      <span className={'nx' + (playback.showNext ? ' soon' : '')}>{playback.next?.symbol ?? '—'}</span>
    </div>
  );
}
