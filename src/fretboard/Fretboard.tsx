import { memo } from 'react';
import { MAX_FRET } from '../music/notes';
import type { Position } from '../music/positions';
import type { Marker } from './markers';

const W = 1400;
const H = 340;
const PAD_L = 28;
const PAD_R = 8;
const PAD_T = 30;
const PAD_B = 48;
const COLS = MAX_FRET + 1;
const COL_W = (W - PAD_L - PAD_R) / COLS;
const ROW = (H - PAD_T - PAD_B) / 5;
const R = Math.min(COL_W, ROW) * 0.4;
const TOP = PAD_T - R - 7;
const BOT = H - PAD_B + R + 7;
const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];
const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];

const x = (f: number) => PAD_L + (f + 0.5) * COL_W;
const line = (f: number) => PAD_L + (f + 1) * COL_W;
const y = (s: number) => PAD_T + s * ROW;

export const COLORS = {
  root: '#ff7a59',
  chord: '#ffcf5c',
  next: '#4fd1ff',
  scale: '#2a303c',
  scaleText: '#8a92a3',
  board: '#171a21',
};

function Note({ m }: { m: Marker }) {
  const solid = (m.kind === 'root' || m.kind === 'chord') && !m.outOfScale;
  const color = m.kind === 'root' ? COLORS.root : m.kind === 'chord' ? COLORS.chord : m.kind === 'next' ? COLORS.next : COLORS.scale;
  const fill = solid ? color : m.kind === 'scale' ? (m.inPosition ? '#353c4b' : COLORS.scale) : COLORS.board;
  const textColor = solid ? '#1a1206' : m.kind === 'scale' ? (m.inPosition ? '#d5d9e1' : COLORS.scaleText) : color;
  const opacity = m.inPosition ? 1 : m.kind === 'scale' ? 0.4 : 0.5;
  const cx = x(m.fret);
  const cy = y(m.string);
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

function FretboardImpl({ markers, position }: { markers: Marker[]; position: Position | null }) {
  const frets = Array.from({ length: COLS }, (_, f) => f);
  const inPos = (f: number) => !!position && f >= position.minFret && f <= position.maxFret;
  return (
    <svg className="fretboard" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="기타 지판">
      <rect x={PAD_L} y={TOP} width={W - PAD_L - PAD_R} height={BOT - TOP} rx={8} fill={COLORS.board} />
      {position && (
        <rect
          className="fb-box"
          x={PAD_L + position.minFret * COL_W}
          y={TOP}
          width={(position.maxFret - position.minFret + 1) * COL_W}
          height={BOT - TOP}
          rx={8}
          fill="#222a3a"
          stroke="#3b4a66"
          strokeWidth={1.2}
        />
      )}
      {frets.map((f) =>
        INLAYS.includes(f) ? (
          <circle key={'i' + f} cx={x(f)} cy={PAD_T + 2.5 * ROW} r={R * 0.26} fill="#2c313c" />
        ) : f === 12 ? (
          <g key="i12">
            <circle cx={x(f)} cy={PAD_T + 1.5 * ROW} r={R * 0.26} fill="#2c313c" />
            <circle cx={x(f)} cy={PAD_T + 3.5 * ROW} r={R * 0.26} fill="#2c313c" />
          </g>
        ) : null,
      )}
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
      {markers.map((m) => (
        <Note key={m.string + ':' + m.fret} m={m} />
      ))}
    </svg>
  );
}

export const Fretboard = memo(FretboardImpl);
