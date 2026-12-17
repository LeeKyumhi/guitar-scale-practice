import type { ActiveView } from '../music/activeScale';
import type { ChordInfo } from '../music/chords';
import { clampPosition, positionCount } from '../music/positions';
import { spellPc } from '../music/notes';
import { positionText, relativeOf, relativeRootName, scaleTones } from '../music/scaleInfo';
import { rootNameFor } from '../music/theory';
import { useApp } from '../state/store';
import { scaleName } from './ChordScales';

/** One line above the fretboard: the scale on screen, its notes with degrees (the chord's lit), the shape, and its relative scale. */
export function ScaleStrip({ active, current }: { active: ActiveView; current: ChordInfo | null }) {
  const { keyTonic, keyMode, scale, position, system } = useApp();
  const tones = scaleTones(active.root, active.scale, keyTonic, keyMode, current);
  const hasChord = !!current && current.rootPc !== null;
  const shown = clampPosition(position, positionCount(system, scale));
  const numbered = active.root === keyTonic && active.scale === scale;
  const rel = relativeOf(active.root, active.scale);
  const rootName = rootNameFor(active.root, current) ?? spellPc(active.root, keyTonic, keyMode);
  return (
    <div className="scale-strip">
      <span className="st-cell">
        <small>스케일</small>
        <b>{scaleName(active.root, active.scale, keyTonic, keyMode, false, rootName)}</b>
      </span>
      <span className="st-cell st-tones">
        <small>음 · 도수</small>
        {tones.map((t) => (
          <span key={t.pc} className={'st-tone' + (t.inChord ? ' hl' : hasChord ? ' dim' : '')}>
            {t.name} <b>{t.degree}</b>
          </span>
        ))}
      </span>
      <span className="st-cell">
        <small>포지션</small>
        <b>{positionText(shown, active.pattern, numbered)}</b>
      </span>
      {rel && (
        <span className="st-cell">
          <small>{rel.label}</small>
          <b>{scaleName(rel.root, rel.scale, keyTonic, keyMode, true, relativeRootName(rootName, rel, active.root, keyTonic, keyMode))}</b>
        </span>
      )}
    </div>
  );
}
