import { Emitter, type MediaPlayer, type Rate } from './types';

/* Minimal typing of the YouTube IFrame API surface we use. */
type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  setPlaybackRate(r: number): void;
  getPlaybackRate(): number;
  getPlayerState(): number;
  getVideoData(): { title?: string };
  destroy(): void;
};
type YTNamespace = {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      apiPromise = null;
      reject(new Error('youtube-api-load-failed'));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

export type YouTubeMediaPlayer = MediaPlayer & { getVideoTitle(): string };

/** Error codes 101 and 150 mean the owner blocked embedding. */
export const EMBED_BLOCKED = 'embed-blocked';

export async function createYouTubePlayer(container: HTMLElement, videoId: string): Promise<YouTubeMediaPlayer> {
  const YT = await loadApi();
  const events = new Emitter();
  const mount = document.createElement('div');
  container.replaceChildren(mount);
  let ready = false;
  let playing = false;

  const player: YTPlayer = await new Promise((resolve) => {
    const p = new YT.Player(mount, {
      videoId,
      width: '100%',
      height: '100%',
      // disablekb: the app owns the keyboard (Space, arrows, numbers are practice shortcuts).
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, disablekb: 1, origin: window.location.origin },
      events: {
        onReady: () => {
          ready = true;
          resolve(p);
          events.emit('ready');
        },
        onStateChange: (e: { data: number }) => {
          // Only PLAYING (1) counts; BUFFERING (3) must freeze the clock.
          playing = e.data === 1;
          events.emit('state');
        },
        onPlaybackRateChange: () => events.emit('state'),
        onError: (e: { data: number }) => {
          events.emit('error', e.data === 101 || e.data === 150 ? EMBED_BLOCKED : 'youtube-' + e.data);
          resolve(p);
        },
      },
    });
  });

  return {
    play: () => ready && player.playVideo(),
    pause: () => ready && player.pauseVideo(),
    seek: (t) => {
      if (ready) player.seekTo(Math.max(0, t), true);
      events.emit('state');
    },
    getCurrentTime: () => (ready ? player.getCurrentTime() || 0 : 0),
    getDuration: () => (ready ? player.getDuration() || 0 : 0),
    setRate: (r: Rate) => ready && player.setPlaybackRate(r),
    getRate: () => (ready ? player.getPlaybackRate() || 1 : 1),
    isPlaying: () => playing,
    on: (ev, cb) => events.on(ev, cb),
    getVideoTitle: () => (ready ? player.getVideoData()?.title ?? '' : ''),
    destroy: () => {
      events.clear();
      try {
        player.destroy();
      } catch {
        /* already gone */
      }
      container.replaceChildren();
    },
  };
}
