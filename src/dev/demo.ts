import type { Song } from '../song/types';
import { useApp } from '../state/store';
import * as db from '../storage/db';

/** Dev-only: seeds a song backed by docs/test-audio/click-120bpm-2s.wav. ?demo=1[&prog=…][&key=0-11][&mode=major|minor][&bpb=3|4][&seek=seconds][&play=1] */
export async function seedDemo(q: URLSearchParams) {
  const res = await fetch('/docs/test-audio/click-120bpm-2s.wav');
  const blob = await res.blob();
  await db.putBlob('demo-blob', blob);
  const now = Date.now();
  const song: Song = {
    id: 'demo',
    title: '데모 · 120 BPM 클릭 트랙',
    source: { kind: 'file', blobKey: 'demo-blob', fileName: 'click-120bpm-2s.wav' },
    keyTonic: Number(q.get('key') ?? 9),
    keyMode: q.get('mode') === 'major' ? 'major' : 'minor',
    defaultScale: q.get('mode') === 'major' ? 'majorPentatonic' : 'minorPentatonic',
    beatsPerBar: q.get('bpb') === '3' ? 3 : 4,
    progressionText: q.get('prog') ?? 'Am | G | F | E7',
    bpm: 120,
    t0: 2,
    createdAt: now,
    updatedAt: now,
  };
  await db.saveSong(song);
  await useApp.getState().openSong('demo', { reload: true });
  const seek = Number(q.get('seek') ?? 0);
  const unsub = useApp.subscribe((s) => {
    if (!s.player) return;
    unsub();
    setTimeout(() => {
      s.player!.seek(seek);
      if (q.get('play')) s.player!.play();
    }, 300);
  });
}
