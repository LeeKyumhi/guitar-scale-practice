export function Legend({
  playing,
  scaleLabel,
  guide,
  compareLabel,
  neighbours,
  intervalLabel,
  nextMarks = true,
  outsideTones = true,
}: {
  playing: boolean;
  scaleLabel?: string;
  guide?: boolean;
  compareLabel?: string;
  neighbours?: boolean;
  /** Interval mode is on, measured from this note. */
  intervalLabel?: string;
  nextMarks?: boolean;
  outsideTones?: boolean;
}) {
  if (intervalLabel) {
    return (
      <div className="legend">
        <span className="iv-cell">{intervalLabel} 기준 (라벨 = 이 음에서의 도수)</span>
        <span className="iv-oct">같은 음 다른 옥타브</span>
        <span className="iv-arp">{intervalLabel}에서 쌓은 1·3·5·7</span>
      </div>
    );
  }
  return (
    <div className="legend">
      <span style={{ ['--c' as string]: '#ff7a59' }}>{playing ? '코드 근음' : '키 근음'}</span>
      {playing && <span style={{ ['--c' as string]: '#ffcf5c' }}>코드 구성음</span>}
      {playing && guide && <span className="guide">가이드 톤 3·7도</span>}
      {playing && guide && <span className="target">다음 목표음</span>}
      {playing && nextMarks && <span className="ring">다음 코드</span>}
      {playing && outsideTones && <span className="hollow">스케일 밖 코드음</span>}
      <span style={{ ['--c' as string]: '#2f3747' }}>{scaleLabel ?? '스케일 음'}</span>
      {compareLabel && <span className="extra">{compareLabel}</span>}
      <span className="box">포지션</span>
      {neighbours && <span className="nbox">이웃 포지션</span>}
    </div>
  );
}
