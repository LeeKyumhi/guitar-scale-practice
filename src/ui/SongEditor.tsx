import { useEffect, useMemo, useRef, useState } from 'react';
import { playClick } from '../audio/click';
import { useFrame } from '../hooks/useFrame';
import { isTyping } from '../hooks/useShortcuts';
import { pcName, type KeyMode } from '../music/notes';
import { parseProgression } from '../music/progression';
import { defaultScaleFor } from '../music/scales';
import type { MediaPlayer } from '../player/types';
import type { YouTubeMediaPlayer } from '../player/youtubePlayer';
import { parseYouTubeId } from '../player/youtubeId';
import type { Song, SongSource } from '../song/types';
import { useApp } from '../state/store';
import * as db from '../storage/db';
import { MediaClock } from '../timing/mediaClock';
import { fitTaps, isTapKey } from '../timing/tapTempo';
import { clickForBeat } from '../timing/nudge';
import { beatIndexAt, timelineAt, type Sync } from '../timing/timeline';
import { errorMessage, MediaSlot, type SlotSource } from './MediaSlot';
import { analyzeTrack, AnalyzerOffline, ANALYZER_CMD } from '../analysis/client';
import { draftFromAnalysis } from '../analysis/draft';

const TAP_IDLE_MS = 2000;
const TAP_START_MS = 8000;
const ANALYZE_TIMEOUT_MS = 180_000;

export function fmtTime(t: number): string {
  const sign = t < 0 ? '-' : '';
  const a = Math.abs(t);
  const m = Math.floor(a / 60);
  const s = a - m * 60;
  return `${sign}${m}:${s.toFixed(3).padStart(6, '0')}`;
}
const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

export function SongEditor() {
  const { editing, leaveEditor, openSong } = useApp();
  const [kind, setKind] = useState<'youtube' | 'file'>(editing?.source.kind ?? 'youtube');
  const [url, setUrl] = useState(editing?.source.kind === 'youtube' ? 'https://youtu.be/' + editing.source.videoId : '');
  const [file, setFile] = useState<{ blob: Blob; name: string } | null>(null);
  const [title, setTitle] = useState(editing?.title ?? '');
  const [keyTonic, setKeyTonic] = useState(editing?.keyTonic ?? 9);
  const [keyMode, setKeyMode] = useState<KeyMode>(editing?.keyMode ?? 'minor');
  const [bpb, setBpb] = useState<3 | 4>(editing?.beatsPerBar ?? 4);
  const [text, setText] = useState(editing?.progressionText ?? 'Am | G | F | G');
  const [bpm, setBpm] = useState(editing?.bpm ?? 100);
  const [t0, setT0] = useState(editing?.t0 ?? 0);
  const [synced, setSynced] = useState(!!editing);
  const [player, setPlayer] = useState<MediaPlayer | YouTubeMediaPlayer | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [tapping, setTapping] = useState(false);
  const [taps, setTaps] = useState<number[]>([]);
  const [clickOn, setClickOn] = useState(false);
  const [now, setNow] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysis, setAnalysis] = useState<{ state: 'idle' | 'busy' | 'done' | 'offline' | 'error'; msg?: string }>({ state: 'idle' });

  const analyzing = useRef<AbortController | null>(null);
  const cancelAnalysis = () => {
    analyzing.current?.abort();
    analyzing.current = null;
  };
  const runAnalysis = async () => {
    if (!source || analysis.state === 'busy') return;
    cancelAnalysis();
    const ctl = new AbortController();
    analyzing.current = ctl;
    const timer = setTimeout(() => ctl.abort(), ANALYZE_TIMEOUT_MS);
    setAnalysis({ state: 'busy' });
    try {
      const raw = await analyzeTrack(source.kind === 'youtube' ? { kind: 'youtube', videoId: source.videoId } : { kind: 'blob', blob: source.blob, fileName: source.fileName }, ctl.signal);
      // A result for a track that is no longer selected (or a cancelled run) is dropped.
      if (analyzing.current !== ctl) return;
      const d = draftFromAnalysis(raw);
      setText(d.progressionText);
      setBpm(d.bpm);
      setT0(d.t0);
      setBpb(d.beatsPerBar);
      setKeyTonic(d.keyTonic);
      setKeyMode(d.keyMode);
      setSynced(true);
      setAnalysis({
        state: 'done',
        msg: d.drifting
          ? '채웠어요. 다만 템포가 일정하지 않은 곡이라 뒤로 갈수록 싱크가 밀릴 수 있어요.'
          : '채웠어요. 재생해서 코드가 맞는지 확인하고, 틀린 곳은 고쳐 주세요.',
      });
    } catch (e) {
      if (analyzing.current !== ctl && !ctl.signal.aborted) return;
      if (ctl.signal.aborted) setAnalysis(analyzing.current === ctl ? { state: 'error', msg: '분석이 너무 오래 걸려 멈췄어요. 다시 시도하거나 직접 입력해 주세요.' } : { state: 'idle' });
      else if (e instanceof AnalyzerOffline) setAnalysis({ state: 'offline' });
      else setAnalysis({ state: 'error', msg: (e as Error).message });
    } finally {
      clearTimeout(timer);
      if (analyzing.current === ctl) analyzing.current = null;
    }
  };
  const clock = useRef(new MediaClock());
  const lastBeat = useRef<number | null>(null);
  const lastTapAt = useRef(0);
  const tapsRef = useRef<number[]>([]);
  const fileChanged = useRef(false);

  // Existing file songs: load the stored blob for preview.
  useEffect(() => {
    if (editing?.source.kind === 'file' && !file) {
      const { blobKey, fileName } = editing.source;
      void db.getBlob(blobKey).then((b) => b && setFile({ blob: b, name: fileName }));
    }
  }, [editing, file]);

  const videoId = kind === 'youtube' ? parseYouTubeId(url) : null;
  const source: SlotSource | null = useMemo(() => {
    if (kind === 'youtube') return videoId ? { kind: 'youtube', videoId } : null;
    return file ? { kind: 'blob', blob: file.blob, fileName: file.name } : null;
  }, [kind, videoId, file]);
  // Leaving the editor or picking another track cancels a running analysis.
  useEffect(() => () => cancelAnalysis(), [source]);

  // Title from the player / file name, only when empty.
  useEffect(() => {
    if (!player) return;
    return player.on('ready', () => {
      const t = 'getVideoTitle' in player ? player.getVideoTitle() : '';
      if (t) setTitle((cur) => cur || t);
    });
  }, [player]);
  useEffect(() => {
    if (!player) return;
    return player.on('state', () => setPlaying(player.isPlaying()));
  }, [player]);

  const parsed = useMemo(() => parseProgression(text, bpb), [text, bpb]);
  const bars = 'bars' in parsed ? parsed.bars : null;
  const sync: Sync = { bpm, t0, beatsPerBar: bpb };

  useFrame((nowMs) => {
    if (!player) return;
    clock.current.sample(player.getCurrentTime(), player.getRate(), player.isPlaying(), nowMs);
    const t = clock.current.now(nowMs);
    setNow(t);
    const d = player.getDuration();
    if (d !== duration) setDuration(d);
    const bi = beatIndexAt(t, sync);
    const prev = lastBeat.current;
    lastBeat.current = bi;
    const click = clickForBeat(prev, bi, bpb);
    if (clickOn && player.isPlaying() && click) playClick(click.accent);
    // Tap mode ends after a pause; with no taps at all, after a longer one.
    const idle = performance.now() - lastTapAt.current;
    if (tapping && (taps.length > 0 ? idle > TAP_IDLE_MS : !player.isPlaying() && idle > TAP_START_MS)) setTapping(false);
  }, !!player);

  // Space = tap, only while tap mode is on (and only on this screen).
  useEffect(() => {
    if (!tapping) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.key === ' ') e.preventDefault();
      if (!isTapKey(e) || !player) return;
      const t = clock.current.now(performance.now());
      lastTapAt.current = performance.now();
      const next = [...tapsRef.current, t];
      tapsRef.current = next;
      setTaps(next);
      const fit = fitTaps(next);
      if (fit) {
        setBpm(round(fit.bpm, 2));
        setT0(round(Math.max(0, fit.t0), 3));
        setSynced(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tapping, player]);

  // Outside tap mode, Space plays/pauses (unless typing in a field).
  useEffect(() => {
    if (tapping || !player) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || isTyping(e.target)) return;
      e.preventDefault();
      if (player.isPlaying()) player.pause();
      else player.play();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tapping, player]);

  const startTapping = () => {
    tapsRef.current = [];
    setTaps([]);
    lastTapAt.current = performance.now();
    setTapping(true);
    if (player && !player.isPlaying()) player.play();
  };

  const live = bars && synced ? timelineAt(now, bars, sync) : null;
  const errors: string[] = [];
  if (!source) errors.push(kind === 'youtube' ? '유튜브 링크를 확인해 주세요' : '음원 파일을 골라 주세요');
  if (!title.trim()) errors.push('제목을 입력해 주세요');
  if (!(bpm >= 30 && bpm <= 300)) errors.push('BPM은 30~300 사이여야 해요');
  const canSave = errors.length === 0 && !!bars && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    let id: string;
    try {
      id = await doSave();
    } catch {
      useApp.getState().showToast('저장에 실패했어요. 저장 공간을 확인하고 다시 시도해 주세요.');
      setSaving(false);
      return;
    }
    player?.pause();
    leaveEditor();
    await openSong(id, { reload: true });
  };
  const doSave = async (): Promise<string> => {
    cancelAnalysis();
    const staleBlobs: string[] = [];
    let newBlob: string | null = null;
    const id = editing?.id ?? crypto.randomUUID();
    let src: SongSource;
    if (kind === 'youtube') src = { kind: 'youtube', videoId: videoId! };
    else if (editing?.source.kind === 'file' && file && file.name === editing.source.fileName && !fileChanged.current) src = editing.source;
    else {
      const blobKey = `blob-${id}-${Date.now()}`;
      await db.putBlob(blobKey, file!.blob);
      newBlob = blobKey;
      if (editing?.source.kind === 'file') staleBlobs.push(editing.source.blobKey);
      src = { kind: 'file', blobKey, fileName: file!.name };
    }
    if (kind === 'youtube' && editing?.source.kind === 'file') staleBlobs.push(editing.source.blobKey);
    const now = Date.now();
    const song: Song = {
      id,
      title: title.trim(),
      source: src,
      keyTonic,
      keyMode,
      defaultScale: editing && editing.keyMode === keyMode ? editing.defaultScale : defaultScaleFor(keyMode),
      beatsPerBar: bpb,
      progressionText: text,
      bpm,
      t0,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    try {
      await db.saveSong(song);
    } catch (e) {
      if (newBlob) await db.deleteBlob(newBlob).catch(() => {});
      throw e;
    }
    // Old audio goes only once the song no longer points at it.
    for (const k of staleBlobs) await db.deleteBlob(k).catch(() => {});
    return id;
  };

  return (
    <div
      className="editor"
      // A clicked button must not keep focus: Space is play/pause and tap here.
      onMouseUp={(e) => (e.target as HTMLElement).closest('button')?.blur()}
    >
      <header className="editor-head">
        <h2>{editing ? '곡 편집' : '새 곡 등록'}</h2>
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => { player?.pause(); leaveEditor(); }}>
          취소
        </button>
        <button type="button" className="btn primary" disabled={!canSave} onClick={() => void save()} title={errors.join('\n')}>
          저장하고 연습하기
        </button>
      </header>

      <div className="editor-grid">
        <section className="form">
          <div className="field">
            <span className="label">1. 백킹 트랙</span>
            <div className="seg">
              <button type="button" className={kind === 'youtube' ? 'on' : ''} onClick={() => setKind('youtube')}>유튜브 링크</button>
              <button type="button" className={kind === 'file' ? 'on' : ''} onClick={() => setKind('file')}>음원 파일</button>
            </div>
            {kind === 'youtube' ? (
              <input
                className={'input' + (url && !videoId ? ' bad' : '')}
                placeholder="https://www.youtube.com/watch?v=…"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            ) : (
              <label className="file-pick">
                <input
                  type="file"
                  accept=".mp3,.m4a,.wav,.aac,.ogg,audio/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    fileChanged.current = true;
                    setFile({ blob: f, name: f.name });
                    setTitle((cur) => cur || f.name.replace(/\.[^.]+$/, ''));
                  }}
                />
                <span>{file ? file.name : 'mp3 · m4a · wav 파일 고르기'}</span>
              </label>
            )}
            {kind === 'youtube' && url && !videoId && <p className="err">유튜브 링크를 확인해 주세요</p>}
          </div>

          <div className="field">
            <span className="label">2. 제목</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: A Minor Rock Backing Track" />
          </div>

          <div className="field row">
            <div>
              <span className="label">3. 키</span>
              <div className="inline">
                <select className="input" value={keyTonic} onChange={(e) => setKeyTonic(Number(e.target.value))}>
                  {Array.from({ length: 12 }, (_, pc) => (
                    <option key={pc} value={pc}>{pcName(pc)}</option>
                  ))}
                </select>
                <div className="seg">
                  <button type="button" className={keyMode === 'minor' ? 'on' : ''} onClick={() => setKeyMode('minor')}>마이너</button>
                  <button type="button" className={keyMode === 'major' ? 'on' : ''} onClick={() => setKeyMode('major')}>메이저</button>
                </div>
              </div>
            </div>
            <div>
              <span className="label">4. 박자</span>
              <div className="seg">
                <button type="button" className={bpb === 4 ? 'on' : ''} onClick={() => setBpb(4)}>4/4</button>
                <button type="button" className={bpb === 3 ? 'on' : ''} onClick={() => setBpb(3)}>3/4</button>
              </div>
            </div>
          </div>

          <div className="analyze-box">
            <button type="button" className="btn" disabled={!source || analysis.state === 'busy'} onClick={() => void runAnalysis()}>
              {analysis.state === 'busy' ? '분석 중…' : '✨ 코드·박자 자동 분석'}
            </button>
            {analysis.state === 'busy' && (
              <button type="button" className="btn small ghost" onClick={() => { cancelAnalysis(); setAnalysis({ state: 'idle' }); }}>
                분석 취소
              </button>
            )}
            <span className={'analyze-msg' + (analysis.state === 'error' || analysis.state === 'offline' ? ' err' : '')}>
              {analysis.state === 'idle' && '코드 진행, 키, 박자표, BPM, 첫 박을 음원에서 찾아 채워요.'}
              {analysis.state === 'busy' && (source?.kind === 'youtube' ? '유튜브 음원을 받아 분석하고 있어요 (보통 10~60초)' : '분석하고 있어요 (보통 10~40초)')}
              {analysis.state === 'offline' && (
                <>분석 서버에 연결할 수 없어요. 앱을 막 켰다면 몇 초 뒤 다시 눌러 주세요. 계속 안 되면 터미널 로그의 [analyzer] 줄을 확인하거나 <kbd>{ANALYZER_CMD}</kbd> 로 따로 실행해 주세요.</>
              )}
              {(analysis.state === 'done' || analysis.state === 'error') && analysis.msg}
            </span>
          </div>

          <div className="field">
            <span className="label">5. 코드 진행</span>
            <textarea
              className={'input mono' + (bars ? '' : ' bad')}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
            />
            {'errors' in parsed ? (
              <ul className="err">{parsed.errors.map((e) => <li key={e}>{e}</li>)}</ul>
            ) : (
              <p className="hint">
                {parsed.bars.length}마디 · 곡 끝까지 반복돼요. 마디는 <code>|</code>, 한 마디 두 코드는 <code>Am G</code>, 반복은 <code>[Am | G] x4</code>
              </p>
            )}
          </div>
        </section>

        <section className="sync">
          <MediaSlot source={source} onPlayer={setPlayer} onError={setPlayerError} className="large" />
          {playerError && <p className="err">{errorMessage(playerError)}</p>}

          <div className="sync-panel">
            <span className="label">6. 박자 맞추기</span>
            <div className="sync-row">
              <button type="button" className="btn" disabled={!player} onClick={() => (playing ? player?.pause() : player?.play())}>
                {playing ? '❚❚ 정지' : '▶ 재생'}
              </button>
              <span className="time mono">{fmtTime(now)}</span>
              <button type="button" className={'btn' + (tapping ? ' tapping' : '')} disabled={!player} onClick={startTapping}>
                {tapping ? `탭 중… ${taps.length}번 (Space)` : '탭 시작'}
              </button>
            </div>
            <div className="sync-row">
              <button type="button" className="btn small" disabled={!player} onClick={() => player?.seek(Math.max(0, now - 5))}>−5초</button>
              <input
                className="seek"
                type="range"
                min={0}
                max={duration || 1}
                step={0.05}
                value={Math.min(now, duration || 1)}
                disabled={!player}
                style={{ ['--p' as string]: `${duration ? (now / duration) * 100 : 0}%` }}
                onChange={(e) => player?.seek(Number(e.target.value))}
                aria-label="탐색"
              />
              <button type="button" className="btn small" disabled={!player} onClick={() => player?.seek(now + 5)}>+5초</button>
            </div>
            <p className="hint">
              탭 시작을 누르고, 코드 진행이 시작되는 <b>첫 마디의 첫 박</b>부터 한 박에 한 번씩 <kbd>Space</kbd>를 눌러 주세요. 8번 이상이면 더 정확해요.
            </p>

            <div className="sync-row">
              <span className="label inline-label">BPM</span>
              <button type="button" className="btn small" onClick={() => setBpm((b) => round(b - 1, 2))}>−1</button>
              <button type="button" className="btn small" onClick={() => setBpm((b) => round(b - 0.1, 2))}>−0.1</button>
              <input
                className="input num mono"
                type="number"
                step="0.1"
                value={bpm}
                onChange={(e) => {
                  setBpm(Number(e.target.value));
                  setSynced(true);
                }}
              />
              <button type="button" className="btn small" onClick={() => setBpm((b) => round(b + 0.1, 2))}>+0.1</button>
              <button type="button" className="btn small" onClick={() => setBpm((b) => round(b + 1, 2))}>+1</button>
            </div>
            <div className="sync-row">
              <span className="label inline-label">첫 박</span>
              <button type="button" className="btn small" onClick={() => setT0((t) => round(Math.max(0, t - 0.05), 3))}>−50ms</button>
              <button type="button" className="btn small" onClick={() => setT0((t) => round(Math.max(0, t - 0.01), 3))}>−10ms</button>
              <span className="time mono">{fmtTime(t0)}</span>
              <button type="button" className="btn small" onClick={() => setT0((t) => round(t + 0.01, 3))}>+10ms</button>
              <button type="button" className="btn small" onClick={() => setT0((t) => round(t + 0.05, 3))}>+50ms</button>
              <button type="button" className="btn small ghost" disabled={!player} onClick={() => { setT0(round(clock.current.now(performance.now()), 3)); setSynced(true); }}>
                지금 위치로
              </button>
            </div>
            <div className="sync-row">
              <label className="check">
                <input type="checkbox" checked={clickOn} onChange={(e) => setClickOn(e.target.checked)} /> 확인용 클릭음
              </label>
              <button type="button" className="btn small ghost" disabled={!player} onClick={() => { player?.seek(Math.max(0, t0 - (60 / bpm) * bpb)); player?.play(); }}>
                첫 마디 한 마디 전부터 듣기
              </button>
            </div>

            <div className="preview">
              {!synced ? (
                <span className="muted">탭하거나 BPM을 입력하면 여기서 코드가 박에 맞게 바뀌는지 확인할 수 있어요</span>
              ) : live?.phase === 'intro' ? (
                <span className="muted">인트로 · 첫 마디까지 {live.beatsUntilStart}박</span>
              ) : live ? (
                <>
                  <span className="muted">{live.barAbs + 1}마디</span>
                  <b className="now">{live.current.symbol}</b>
                  <span className="beats">
                    {Array.from({ length: bpb }, (_, i) => (
                      <i key={i} className={i <= Math.floor(live.beatInBar) ? 'on' : ''} />
                    ))}
                  </span>
                  {live.next && <span className="nx">다음 {live.next.symbol}</span>}
                </>
              ) : (
                <span className="muted">코드 진행을 먼저 고쳐 주세요</span>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
