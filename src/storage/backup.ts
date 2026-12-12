import type { Song, SongPrefs } from '../song/types';
import { SCALE_TYPES, type ScaleType } from '../music/scales';
import type { ChordScaleMap } from '../music/activeScale';

export const BACKUP_VERSION = 1;

type PackedBlob = { type: string; base64: string };
type Backup = {
  app: 'fretline';
  version: number;
  exportedAt: number;
  songs: Song[];
  blobs: Record<string, PackedBlob>;
  prefs?: Record<string, SongPrefs>;
};

async function blobToBase64(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function base64ToBlob(p: PackedBlob): Blob {
  const bin = atob(p.base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: p.type });
}

export async function packLibrary(
  songs: Song[],
  getBlob: (key: string) => Promise<Blob | undefined>,
  getPrefs: (id: string) => Promise<SongPrefs | undefined> = () => Promise.resolve(undefined),
): Promise<string> {
  const blobs: Record<string, PackedBlob> = {};
  const prefs: Record<string, SongPrefs> = {};
  for (const s of songs) {
    const p = await getPrefs(s.id);
    if (p) prefs[s.id] = p;
  }
  for (const s of songs) {
    if (s.source.kind !== 'file') continue;
    const b = await getBlob(s.source.blobKey);
    if (b) blobs[s.source.blobKey] = { type: b.type, base64: await blobToBase64(b) };
  }
  const backup: Backup = { app: 'fretline', version: BACKUP_VERSION, exportedAt: Date.now(), songs, blobs, prefs };
  return JSON.stringify(backup);
}

function isSong(x: unknown): x is Song {
  const s = x as Song;
  return (
    !!s && typeof s.id === 'string' && typeof s.title === 'string' && typeof s.progressionText === 'string' &&
    typeof s.bpm === 'number' && s.bpm > 0 && typeof s.t0 === 'number' && typeof s.keyTonic === 'number' &&
    (s.beatsPerBar === 3 || s.beatsPerBar === 4) && (s.keyMode === 'major' || s.keyMode === 'minor') &&
    !!s.source &&
    ((s.source.kind === 'youtube' && typeof s.source.videoId === 'string') ||
      (s.source.kind === 'file' && typeof s.source.blobKey === 'string'))
  );
}

const isScale = (x: unknown): x is ScaleType => SCALE_TYPES.includes(x as ScaleType);
const MAX_POSITION = 7;

/** Keeps what is valid, replaces what is not with defaults; fields older backups lack stay absent. */
function cleanPrefs(p: SongPrefs): SongPrefs {
  const pos = Number.isInteger(p.position) && p.position >= 0 && p.position <= MAX_POSITION ? p.position : 1;
  const loop = p.loop && Number.isInteger(p.loop.startBar) && Number.isInteger(p.loop.endBar) ? p.loop : null;
  const out: SongPrefs = { scale: isScale(p.scale) ? p.scale : 'minorPentatonic', position: pos, loop };
  if ('follow' in p) out.follow = p.follow === 'penta' || p.follow === 'mode' || p.follow === 'key' ? p.follow : 'key';
  if ('chordScales' in p) {
    const cs: ChordScaleMap = {};
    for (const [sym, c] of Object.entries(p.chordScales ?? {})) {
      if (c && Number.isInteger(c.root) && c.root >= 0 && c.root < 12 && isScale(c.scale)) cs[sym] = { root: c.root, scale: c.scale };
    }
    out.chordScales = cs;
  }
  return out;
}

export function unpackLibrary(json: string): { songs: Song[]; blobs: Map<string, Blob>; prefs: Map<string, SongPrefs>; dropped: number } | { error: string } {
  let data: Backup;
  try {
    data = JSON.parse(json);
  } catch {
    return { error: 'Fretline 백업 파일이 아니에요.' };
  }
  if (!data || data.version !== BACKUP_VERSION || !Array.isArray(data.songs)) return { error: '지원하지 않는 백업 파일이에요.' };
  if (!data.songs.every(isSong)) return { error: '백업 파일의 곡 정보가 손상됐어요.' };
  const blobs = new Map<string, Blob>();
  const songs = data.songs.filter((s) => {
    if (s.source.kind !== 'file') return true;
    const p = data.blobs?.[s.source.blobKey];
    if (!p) return false;
    blobs.set(s.source.blobKey, base64ToBlob(p));
    return true;
  });
  const prefs = new Map<string, SongPrefs>();
  for (const s of songs) {
    const p = data.prefs?.[s.id];
    if (p && typeof p === 'object') prefs.set(s.id, cleanPrefs(p));
  }
  return { songs, blobs, prefs, dropped: data.songs.length - songs.length };
}
