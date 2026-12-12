import type { ActiveView } from '../music/activeScale';
import { useApp } from '../state/store';
import { scaleName } from './ChordScales';
import type { ChordInfo } from '../music/chords';
import { spellPc, type KeyMode, type Pc } from '../music/notes';
import { analyzeChord, chordAnatomy, FN_LABEL, outOfKeyNotes, rootNameFor, TAG_LABEL } from '../music/theory';

const INTERVAL_NAME: Record<string, string> = {
  '1': '근음', '2': '장2도', '♭3': '단3도', '3': '장3도', '4': '완전4도', '♭5': '감5도', '5': '완전5도', '♯5': '증5도',
  '6': '장6도', '𝄫7': '감7도', '♭7': '단7도', '7': '장7도', '♭9': '단9도', '9': '장9도', '♯9': '증9도',
  '11': '완전11도', '♯11': '증11도', '♭13': '단13도', '13': '장13도',
};

/** What the chord is made of and where it sits in the key. */
function Anatomy({ chord, next, keyTonic, keyMode, compact }: { chord: ChordInfo; next: ChordInfo | null; keyTonic: Pc; keyMode: KeyMode; compact?: boolean }) {
  const an = chordAnatomy(chord, keyTonic, keyMode);
  const fn = analyzeChord(chord, keyTonic, keyMode, next);
  if (!an || !fn) return null;
  const why = outOfKeyNotes(chord, keyTonic, keyMode, next);
  // Many tones wrap to a second row, and the scale tag takes a line: keep the card height fixed by showing fewer reasons.
  const shown = an.tones.length > 4 || compact ? 1 : 2;
  const name = (pc: Pc) => an.tones.find((t) => t.pc === pc)?.name ?? spellPc(pc, keyTonic, keyMode);
  return (
    <div className="anatomy">
      <div className="an-head">
        <span className={'numeral' + (fn.fn ? ' fn-' + fn.fn : '')}>
          {fn.numeral}
          {fn.bass && <small className="bass-deg" title="베이스음(키 기준 도수)">/{fn.bass}</small>}
        </span>
        {fn.fn && <span className={'fn-name fn-' + fn.fn}>{FN_LABEL[fn.fn]}</span>}
        {TAG_LABEL[fn.tag] && <span className="an-tag">{TAG_LABEL[fn.tag]}</span>}
        <span className="quality">{an.quality}</span>
      </div>
      <div className="tones">
        {an.tones.map((t) => (
          <span
            key={t.pc}
            className={'tone' + (t.inKey ? '' : ' out') + (t.bass ? ' bass' : '')}
            title={(INTERVAL_NAME[t.degree] ?? t.degree) + (t.bass ? ' · 베이스' : '')}
          >
            <b>{t.name}</b>
            <i>{t.degree}</i>
          </span>
        ))}
      </div>
      {why.slice(0, shown).map((w) => (
        <p key={w.pc} className="why" title={name(w.pc) + ' ' + w.reason}>
          <b>{name(w.pc)}</b> {w.reason}
        </p>
      ))}
      {why.length > shown && (
        <p className="why more">
          {why.slice(shown).map((w) => (
            <span key={w.pc}>
              <b>{name(w.pc)}</b> {w.reason.split(' — ')[0]}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function Beats({ n, on }: { n: number; on: number }) {
  return (
    <span className="beats big">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={i <= on ? 'on' : ''} />
      ))}
    </span>
  );
}

export function NowNext({ active }: { active?: ActiveView }) {
  const { song, playback, bars, follow, keyTonic, keyMode } = useApp();
  if (!song) {
    return (
      <div className="hero-card onboarding">
        <div>
          <b className="ob-title">백킹 트랙에 맞춰 지금 코드의 음을 지판에 켜 보세요</b>
          <ol className="ob-steps">
            <li>유튜브 링크나 음원 파일</li>
            <li>코드 진행 입력</li>
            <li>첫 박부터 Space로 박자 탭</li>
          </ol>
        </div>
        <button type="button" className="btn primary" onClick={() => useApp.getState().startEditor(null)}>
          + 백킹 트랙 등록
        </button>
        <span className="muted">지금은 스케일 보기 모드예요. ←/→로 포지션을 바꿔 보세요.</span>
      </div>
    );
  }
  if (!bars) return <div className="hero-card"><span className="err">코드 진행에 오류가 있어요. 곡 편집에서 고쳐 주세요.</span></div>;
  const bpb = song.beatsPerBar;

  if (!playback || playback.phase === 'intro') {
    const left = playback?.phase === 'intro' ? playback.beatsUntilStart : null;
    return (
      <>
        <div className="hero-card now">
          <span className="lbl">지금</span>
          <span className="cur intro">{left === null ? '대기' : '인트로'}</span>
          {left !== null && <span className="count">첫 마디까지 {left}박</span>}
        </div>
        <div className={'hero-card next' + (left !== null && left <= 1 ? ' soon' : '')}>
          <span className="lbl">다음</span>
          <span className="nx">{(playback?.next ?? bars[0].slots[0].chord).symbol}</span>
          {left !== null && <span className="count">{left}박 뒤</span>}
        </div>
      </>
    );
  }

  const beat = Math.floor(playback.beatInBar);
  const until = playback.beatsUntilNext;
  return (
    <>
      <div className="hero-card now">
        <span className="lbl">지금</span>
        <div className="now-main">
          <span
            className={'cur' + (playback.current.rootPc === null ? ' nc' : '') + (playback.current.symbol.length > 6 ? ' xlong' : playback.current.symbol.length > 4 ? ' long' : '')}
            key={playback.barAbs + playback.current.symbol}
          >
            {playback.current.symbol}
          </span>
          <Beats n={bpb} on={beat} />
          <Anatomy chord={playback.current} next={playback.next} keyTonic={keyTonic} keyMode={keyMode} compact={follow !== 'key'} />
        </div>
        {active && follow !== 'key' && (
          <span className={'scale-tag' + (active.source === 'custom' ? ' custom' : '')} title={active.source === 'custom' ? '직접 고른 스케일' : '자동으로 고른 스케일'}>
            {scaleName(active.root, active.scale, keyTonic, keyMode, true, rootNameFor(active.root, playback.current))}
          </span>
        )}
      </div>
      <div className={'hero-card next' + (playback.showNext ? ' soon' : '')}>
        <span className="lbl">다음</span>
        <span className="nx">{playback.next?.symbol ?? '—'}</span>
        {until !== null && (
          <span className="count">
            <b>{until}</b>박 뒤
          </span>
        )}
      </div>
    </>
  );
}
