import { Emitter, type MediaPlayer, type Rate } from './types';

export function createAudioPlayer(blob: Blob, el: HTMLAudioElement): MediaPlayer {
  const events = new Emitter();
  const url = URL.createObjectURL(blob);
  el.preservesPitch = true;
  el.src = url;
  el.preload = 'auto';

  const onState = () => events.emit('state');
  const onReady = () => events.emit('ready');
  const onError = () => events.emit('error', 'load-failed');
  const list: [string, () => void][] = [
    ['play', onState],
    ['pause', onState],
    ['ended', onState],
    ['seeked', onState],
    ['ratechange', onState],
    ['loadedmetadata', onReady],
    ['error', onError],
  ];
  list.forEach(([e, f]) => el.addEventListener(e, f));

  return {
    play: () => void el.play().catch(() => events.emit('error', 'play-blocked')),
    pause: () => el.pause(),
    seek: (t) => {
      el.currentTime = Math.max(0, t);
    },
    getCurrentTime: () => el.currentTime,
    getDuration: () => (Number.isFinite(el.duration) ? el.duration : 0),
    setRate: (r: Rate) => {
      el.playbackRate = r;
    },
    getRate: () => el.playbackRate,
    isPlaying: () => !el.paused && !el.ended,
    on: (ev, cb) => events.on(ev, cb),
    destroy: () => {
      el.pause();
      list.forEach(([e, f]) => el.removeEventListener(e, f));
      el.removeAttribute('src');
      el.load();
      URL.revokeObjectURL(url);
      events.clear();
    },
  };
}
