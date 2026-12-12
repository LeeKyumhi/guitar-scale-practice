export function Legend({ playing, scaleLabel }: { playing: boolean; scaleLabel?: string }) {
  return (
    <div className="legend">
      <span style={{ ['--c' as string]: '#ff7a59' }}>{playing ? '코드 근음' : '키 근음'}</span>
      {playing && <span style={{ ['--c' as string]: '#ffcf5c' }}>코드 구성음</span>}
      {playing && <span className="ring">다음 코드</span>}
      {playing && <span className="hollow">스케일 밖 코드음</span>}
      <span style={{ ['--c' as string]: '#2f3747' }}>{scaleLabel ?? '스케일 음'}</span>
      <span className="box">포지션</span>
    </div>
  );
}
