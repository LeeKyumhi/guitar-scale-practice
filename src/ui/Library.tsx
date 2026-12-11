import { useEffect } from 'react';
import { pcName } from '../music/notes';
import { useApp } from '../state/store';

export function Library() {
  const { libraryOpen, songs, song, refreshSongs, openSong, startEditor, removeSong, setLibraryOpen } = useApp();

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
