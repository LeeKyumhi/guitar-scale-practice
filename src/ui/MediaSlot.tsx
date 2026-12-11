import { useEffect, useRef } from 'react';
import { createAudioPlayer } from '../player/audioPlayer';
import type { MediaPlayer } from '../player/types';
import { createYouTubePlayer, EMBED_BLOCKED, type YouTubeMediaPlayer } from '../player/youtubePlayer';

export type SlotSource = { kind: 'youtube'; videoId: string } | { kind: 'blob'; blob: Blob; fileName: string };

export function errorMessage(code: string | null): string | null {
  if (!code) return null;
  if (code === EMBED_BLOCKED) return '이 영상은 다른 사이트에서 재생할 수 없어요. 음원 파일로 등록해 주세요.';
  if (code === 'youtube-api-load-failed') return '유튜브 플레이어를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
  if (code === 'play-blocked') return '재생을 시작하지 못했어요. 재생 버튼을 한 번 더 눌러 주세요.';
  if (code === 'load-failed') return '음원 파일을 읽지 못했어요. mp3, m4a, wav 파일인지 확인해 주세요.';
  if (code.startsWith('youtube-')) return '유튜브 영상을 재생할 수 없어요. 링크를 확인해 주세요.';
  return '재생 중 문제가 생겼어요.';
}

export function MediaSlot({
  source,
  onPlayer,
  onError,
  className,
}: {
  source: SlotSource | null;
  onPlayer: (p: MediaPlayer | YouTubeMediaPlayer | null) => void;
  onError: (code: string | null) => void;
  className?: string;
}) {
  const ytRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const cbs = useRef({ onPlayer, onError });
  cbs.current = { onPlayer, onError };

  useEffect(() => {
    if (!source) return;
    let player: MediaPlayer | null = null;
    let cancelled = false;
    cbs.current.onError(null);
    (async () => {
      const p =
        source.kind === 'youtube'
          ? await createYouTubePlayer(ytRef.current!, source.videoId)
          : createAudioPlayer(source.blob, audioRef.current!);
      if (cancelled) {
        p.destroy();
        return;
      }
      player = p;
      p.on('error', (e) => cbs.current.onError(String(e)));
      cbs.current.onPlayer(p);
    })().catch(() => !cancelled && cbs.current.onError('youtube-api-load-failed'));
    return () => {
      cancelled = true;
      player?.destroy();
      cbs.current.onPlayer(null);
    };
  }, [source]);

  return (
    <div className={'media-slot ' + (className ?? '')}>
      <div ref={ytRef} className="yt" hidden={source?.kind !== 'youtube'} />
      <audio ref={audioRef} hidden />
      {source?.kind === 'blob' && (
        <div className="file-card">
          <span className="note">♪</span>
          <span className="name">{source.fileName}</span>
        </div>
      )}
      {!source && <div className="file-card empty">소스를 고르면 여기에 나와요</div>}
    </div>
  );
}
