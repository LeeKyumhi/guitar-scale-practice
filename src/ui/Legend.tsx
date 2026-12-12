export function Legend({ playing, scaleLabel }: { playing: boolean; scaleLabel?: string }) {
  return (
    <div className="legend">
      <span style={{ ['--c' as string]: '#ff7a59' }}>{playing ? '지금 코드의 근음' : '키의 근음'}</span>
      {playing && <span style={{ ['--c' as string]: '#ffcf5c' }}>지금 코드 구성음</span>}
      {playing && <span className="ring">다음 코드 구성음</span>}
      {playing && <span className="hollow">스케일 밖 코드 음</span>}
      <span style={{ ['--c' as string]: '#2a303c' }}>{scaleLabel ? scaleLabel + ' 음' : '스케일 음'}</span>
      <span className="box">현재 포지션</span>
    </div>
  );
}
