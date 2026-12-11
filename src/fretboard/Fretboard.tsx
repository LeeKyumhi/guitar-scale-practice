import { memo } from 'react';
import { MAX_FRET } from '../music/notes';
import type { Position } from '../music/positions';
import type { Marker } from './markers';
import type { FretRange } from './zoom';

const W = 1400;
const PAD_L = 28;
const PAD_R = 8;
const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];
const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];

type Geo = {
  start: number;
  end: number;
  H: number;
  padT: number;
  COL_W: number;
  ROW: number;
  R: number;
  TOP: number;
  BOT: number;
  x: (f: number) => number;
  line: (f: number) => number;
  y: (s: number) => number;
};

function geometry(range: FretRange): Geo {
  const { start, end } = range;
  const cols = end - start + 1;
  const COL_W = (W - PAD_L - PAD_R) / cols;
  const ROW = Math.min(78, Math.max(52, COL_W * 0.85));
  const R = Math.min(COL_W, ROW) * 0.4;
  const padT = R + 12;
  const padB = R + 34;
  const H = padT + padB + 5 * ROW;
  return {
    start,
    end,
    H,
    padT,
    COL_W,
    ROW,
    R,
    TOP: padT - R - 7,
    BOT: H - padB + R + 7,
    x: (f) => PAD_L + (f - start + 0.5) * COL_W,
    line: (f) => PAD_L + (f - start + 1) * COL_W,
    y: (s) => padT + s * ROW,
  };
}

export const COLORS = {
  root: '#ff7a59',
  chord: '#ffcf5c',
  next: '#4fd1ff',
  scale: '#2a303c',
  scaleText: '#8a92a3',
  board: '#171a21',
};

function Note({ m, g }: { m: Marker; g: Geo }) {
  const { R } = g;
  const solid = (m.kind === 'root' || m.kind === 'chord') && !m.outOfScale;
  const color = m.kind === 'root' ? COLORS.root : m.kind === 'chord' ? COLORS.chord : m.kind === 'next' ? COLORS.next : COLORS.scale;
  const fill = solid ? color : m.kind === 'scale' ? (m.inPosition ? '#353c4b' : COLORS.scale) : COLORS.board;
  const textColor = solid ? '#1a1206' : m.kind === 'scale' ? (m.inPosition ? '#d5d9e1' : COLORS.scaleText) : color;
  const opacity = m.inPosition ? 1 : m.kind === 'scale' ? 0.4 : 0.5;
  const cx = g.x(m.fret);
  const cy = g.y(m.string);
  return (
    <g className="fb-note" style={{ opacity }}>
      <circle
        cx={cx}
        cy={cy}
        r={R}
        style={{ fill, stroke: m.outOfScale ? color : 'none' }}
        strokeWidth={2.5}
        strokeDasharray={m.kind === 'next' ? '4 3' : undefined}
      />
      {m.nextRing && (
        <circle cx={cx} cy={cy} r={R + 4} fill="none" stroke={COLORS.next} strokeWidth={2.2} strokeDasharray="4 3" />
      )}
      <text x={cx} y={cy + R * 0.36} fontSize={R * 0.95} fontWeight={700} textAnchor="middle" style={{ fill: textColor }}>
        {m.label}
      </text>
    </g>
  );
}

function FretboardImpl({
  markers,
  position,
  range = { start: 0, end: MAX_FRET },
}: {
  markers: Marker[];
  position: Position | null;
  range?: FretRange;
}) {
  const g = geometry(range);
  const { start, end, H, padT, COL_W, ROW, R, TOP, BOT, x, line, y } = g;
  const frets = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const inPos = (f: number) => !!position && f >= position.minFret && f <= position.maxFret;
  const boxStart = position ? Math.max(position.minFret, start) : 0;
  const boxEnd = position ? Math.min(position.maxFret, end) : -1;
  return (
    <svg className="fretboard" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="기타 지판">
      <rect x={PAD_L} y={TOP} width={W - PAD_L - PAD_R} height={BOT - TOP} rx={8} fill={COLORS.board} />
      {position && boxEnd >= boxStart && (
        <rect
          className="fb-box"
          x={PAD_L + (boxStart - start) * COL_W}
          y={TOP}
          width={(boxEnd - boxStart + 1) * COL_W}
          height={BOT - TOP}
          rx={8}
          fill="#222a3a"
          stroke="#3b4a66"
          strokeWidth={1.2}
        />
      )}
      {frets.map((f) =>
        INLAYS.includes(f) ? (
          <circle key={'i' + f} cx={x(f)} cy={padT + 2.5 * ROW} r={R * 0.26} fill="#2c313c" />
        ) : f === 12 ? (
          <g key="i12">
            <circle cx={x(f)} cy={padT + 1.5 * ROW} r={R * 0.26} fill="#2c313c" />
            <circle cx={x(f)} cy={padT + 3.5 * ROW} r={R * 0.26} fill="#2c313c" />
          </g>
        ) : null,
      )}
      {start > 0 && <line x1={PAD_L} y1={TOP} x2={PAD_L} y2={BOT} stroke="#3a3f4b" strokeWidth={1.5} />}
      {frets.map((f) => (
        <g key={'f' + f}>
          <line
            x1={line(f)}
            y1={TOP}
            x2={line(f)}
            y2={BOT}
            stroke={f === 0 ? '#c9ccd3' : '#3a3f4b'}
            strokeWidth={f === 0 ? 5 : 1.5}
          />
          <text x={x(f)} y={H - 10} fontSize={15} textAnchor="middle" className="fb-num" fill={inPos(f) ? '#8fb0ff' : '#5d6473'}>
            {f}
          </text>
        </g>
      ))}
      {STRING_NAMES.map((n, s) => (
        <g key={'s' + s}>
          <line x1={PAD_L} y1={y(s)} x2={W - PAD_R} y2={y(s)} stroke="#7d8391" strokeWidth={0.8 + s * 0.35} opacity={0.8} />
          <text x={11} y={y(s) + 5} fontSize={14} textAnchor="middle" className="fb-num" fill="#5d6473">
            {n}
          </text>
        </g>
      ))}
      {markers
        .filter((m) => m.fret >= start && m.fret <= end)
        .map((m) => (
          <Note key={m.string + ':' + m.fret} m={m} g={g} />
        ))}
    </svg>
  );
}

export const Fretboard = memo(FretboardImpl);
