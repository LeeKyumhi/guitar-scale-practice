import { createStore, del, get, set, values } from 'idb-keyval';
import type { AppPrefs, Song, SongPrefs } from '../song/types';

// idb-keyval creates one object store per database, so each store gets its own database.
const songs = createStore('fretline-songs', 'songs');
const blobs = createStore('fretline-blobs', 'blobs');
const songPrefs = createStore('fretline-song-prefs', 'prefs');
const app = createStore('fretline-app', 'app');

export async function listSongs(): Promise<Song[]> {
  const all = await values<Song>(songs);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}
export const getSong = (id: string) => get<Song>(id, songs);
export const saveSong = (song: Song) => set(song.id, song, songs);
export async function deleteSong(id: string): Promise<void> {
  const song = await getSong(id);
  if (song?.source.kind === 'file') await del(song.source.blobKey, blobs);
  await del(id, songPrefs);
  await del(id, songs);
}

export const putBlob = (key: string, blob: Blob) => set(key, blob, blobs);
export const getBlob = (key: string) => get<Blob>(key, blobs);
export const deleteBlob = (key: string) => del(key, blobs);

export const getSongPrefs = (id: string) => get<SongPrefs>(id, songPrefs);
export const saveSongPrefs = (id: string, p: SongPrefs) => set(id, p, songPrefs);

const DEFAULT_APP: AppPrefs = { lastSongId: null, labelMode: 'name', view: 'all', system: 'box', guide: false, nextMarks: true, outsideTones: true, badges: true };
export async function getAppPrefs(): Promise<AppPrefs> {
  return { ...DEFAULT_APP, ...((await get<AppPrefs>('prefs', app)) ?? {}) };
}
export const saveAppPrefs = (p: AppPrefs) => set('prefs', p, app);
