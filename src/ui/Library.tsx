import { useEffect, useRef } from 'react';
import { packLibrary, unpackLibrary } from '../storage/backup';
import * as db from '../storage/db';
import { pcName } from '../music/notes';
import { useApp } from '../state/store';

export function Library() {
  const { libraryOpen, songs, song, refreshSongs, openSong, startEditor, removeSong, setLibraryOpen, showToast } = useApp();
  const importRef = useRef<HTMLInputElement>(null);

  const exportAll = async () => {
    let json: string;
    try {
      json = await packLibrary(await db.listSongs(), db.getBlob, db.getSongPrefs);
    } catch {
      return showToast('내보내기에 실패했어요');
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `fretline-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast(`${songs.length}곡을 내보냈어요`);
  };

  const importFile = async (f: File) => {
    const out = unpackLibrary(await f.text());
    if ('error' in out) return showToast(out.error);
    const existing = new Set(songs.map((s) => s.id));
    const clash = out.songs.filter((s) => existing.has(s.id)).length;
    if (clash > 0 && !window.confirm(`이미 있는 곡 ${clash}개를 백업 내용으로 덮어쓸까요?`)) return;
    let saved = 0;
    // The open song may have been overwritten: re-read it, or the next save writes the old copy back.
    const reloadOpen = async () => {
      const cur = useApp.getState().song?.id;
      if (cur && out.songs.some((s) => s.id === cur)) await openSong(cur, { reload: true });
    };
    try {
      for (const s of out.songs) {
        if (s.source.kind === 'file') await db.putBlob(s.source.blobKey, out.blobs.get(s.source.blobKey)!);
        await db.saveSong(s);
        const p = out.prefs.get(s.id);
        if (p) await db.saveSongPrefs(s.id, p);
        saved++;
      }
    } catch {
      showToast(`저장 공간이 부족하거나 저장에 실패했어요 (${saved}/${out.songs.length}곡 저장됨)`);
      await refreshSongs();
      await reloadOpen();
      return;
    }
    await refreshSongs();
    await reloadOpen();
    showToast(`${saved}곡을 가져왔어요` + (out.dropped ? ` · 음원이 없는 ${out.dropped}곡은 건너뜀` : ''));
  };

  useEffect(() => {
    if (libraryOpen) void refreshSongs();
  }, [libraryOpen, refreshSongs]);

  useEffect(() => {
    if (!libraryOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLibraryOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [libraryOpen, setLibraryOpen]);

  if (!libraryOpen) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setLibraryOpen(false)}>
      <section className="sheet library" role="dialog" aria-label="곡 목록">
        <header>
          <h2>내 백킹 트랙</h2>
          <button type="button" className="btn ghost small" title="곡과 음원을 JSON 파일로 백업" disabled={songs.length === 0} onClick={() => void exportAll()}>
            내보내기
          </button>
          <button type="button" className="btn ghost small" title="백업 파일에서 곡 가져오기" onClick={() => importRef.current?.click()}>
            가져오기
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importFile(f);
            }}
          />
          <button type="button" className="btn primary" onClick={() => startEditor(null)}>
            + 새 곡
          </button>
          <button type="button" className="btn ghost" aria-label="닫기" onClick={() => setLibraryOpen(false)}>
            ✕
          </button>
        </header>
        {songs.length === 0 ? (
          <p className="empty">아직 등록한 곡이 없어요. 유튜브 링크나 음원 파일로 첫 곡을 등록해 보세요.</p>
        ) : (
          <ul>
            {songs.map((s) => (
              <li key={s.id} className={song?.id === s.id ? 'current' : ''}>
                <button type="button" className="open" onClick={() => void openSong(s.id)}>
                  <span className="src">{s.source.kind === 'youtube' ? '▶' : '♪'}</span>
                  <span className="title">{s.title}</span>
                  <span className="meta">
                    {pcName(s.keyTonic)} {s.keyMode} · {Math.round(s.bpm * 10) / 10} BPM · {s.beatsPerBar}/4
                  </span>
                </button>
                <button type="button" className="btn ghost" onClick={() => startEditor(s)}>
                  편집
                </button>
                <button
                  type="button"
                  className="btn ghost danger"
                  onClick={() => {
                    if (confirm(`'${s.title}'을(를) 삭제할까요?`)) void removeSong(s.id);
                  }}
                >
                  삭제
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
