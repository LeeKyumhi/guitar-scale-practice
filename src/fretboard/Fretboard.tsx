import { memo } from 'react';
import { MAX_FRET } from '../music/notes';
import type { Position } from '../music/positions';
import type { Marker } from './markers';
import { outlinePolygons, polygonPath, stringSpans, type OutlineGeo } from './outline';
import type { FretRange } from './zoom';

const W = 1400;
const PAD_L = 28;
const PAD_R = 8;
const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];
const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
/** String gauges (px at viewBox scale), high e → low E; the lower three are wound. */
const GAUGE = [1.1, 1.5, 2.0, 2.6, 3.2, 3.8];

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

/** A shape's outline: each string's cells, inset a little from the fret wires; outer edges meet the board's top and bottom. */
function shapePaths(p: Position, g: Geo): string[] {
  const { start, COL_W, ROW, TOP, BOT, y } = g;
  const geo: OutlineGeo = {
    left: (f) => PAD_L + (f - start) * COL_W + 3,
    right: (f) => PAD_L + (f - start + 1) * COL_W - 3,
    top: (s) => (s === 0 ? TOP + 3 : y(s) - ROW / 2),
    bottom: (s) => (s === 5 ? BOT - 3 : y(s) + ROW / 2),
  };
  return outlinePolygons(stringSpans(p), geo).map(polygonPath);
}

export const COLORS = {
  root: '#ff7a59',
  chord: '#ffcf5c',
  next: '#4fd1ff',
  extra: '#c79bff',
  scale: '#2f3747',
  scaleText: '#a7afbf',
  board: '#2a1a11',
};

/** Deterministic wood grain: gentle horizontal waves across the board. */
function grainPaths(x0: number, x1: number, y0: number, y1: number): string[] {
  const out: string[] = [];
  const n = 16;
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 0.5) / n) * (y1 - y0);
    const amp = 1.2 + ((i * 37) % 7) * 0.35;
    const len = 180 + ((i * 53) % 5) * 40;
    let d = `M${x0},${y.toFixed(1)}`;
    for (let x = x0; x < x1; x += len / 2) {
      const dir = ((x / (len / 2)) | 0) % 2 ? -1 : 1;
      d += ` q${len / 4},${(dir * amp).toFixed(1)} ${len / 2},0`;
    }
    out.push(d);
  }
  return out;
}

function Note({ m, g, onClick, dimOutside }: { m: Marker; g: Geo; onClick?: (c: { string: number; fret: number }) => void; dimOutside?: boolean }) {
  const { R } = g;
  const solid = (m.kind === 'root' || m.kind === 'chord') && !m.outOfScale;
  const color =
    m.kind === 'root' ? COLORS.root : m.kind === 'chord' ? COLORS.chord : m.kind === 'next' ? COLORS.next : m.kind === 'extra' ? COLORS.extra : COLORS.scale;
  const fill = solid ? color : m.kind === 'scale' ? (m.inPosition ? COLORS.scale : 'rgba(18,20,26,.78)') : 'rgba(18,20,26,.88)';
  const textColor = solid ? '#1a1206' : m.kind === 'scale' ? (m.inPosition ? '#f1f4f8' : COLORS.scaleText) : color;
  const opacity = m.interval === 'dim' ? (m.kind === 'root' || m.kind === 'chord' ? 0.7 : 0.22) : m.interval === 'arp' || m.interval === 'cell' || m.interval === 'octave' ? 1 : m.inPosition ? 1 : dimOutside ? (m.kind === 'scale' ? 0.3 : 0.42) : m.kind === 'scale' ? 0.6 : 0.62;
  const stroke = m.outOfScale ? color : m.kind === 'scale' && m.inPosition ? 'rgba(255,255,255,.16)' : 'none';
  const cx = g.x(m.fret);
  const cy = g.y(m.string);
  const badgeColor = m.kind === 'root' ? COLORS.root : m.kind === 'chord' ? COLORS.chord : '#8a92a3';
  return (
    <g
      className={'fb-note' + (solid ? ' solid' : '') + (onClick ? ' clickable' : '')}
      style={{ opacity }}
      onClick={onClick ? () => onClick({ string: m.string, fret: m.fret }) : undefined}
    >
      {m.interval === 'arp' && <circle cx={cx} cy={cy} r={R + 2.5} fill="none" stroke="#e8ecf4" strokeWidth={1.6} opacity={0.75} />}
      {m.interval === 'cell' && <circle className="fb-iv-cell" cx={cx} cy={cy} r={R + 5.5} fill="none" stroke="#ffffff" strokeWidth={3.2} />}
      {m.interval === 'octave' && <circle cx={cx} cy={cy} r={R + 4} fill="none" stroke="#ffffff" strokeWidth={1.8} strokeDasharray="3 2.5" />}
      <circle
        cx={cx}
        cy={cy}
        r={R}
        style={{ fill, stroke }}
        strokeWidth={m.outOfScale ? 2.5 : 1.2}
        strokeDasharray={m.kind === 'next' || m.kind === 'extra' ? '4 3' : undefined}
        filter={solid ? 'url(#fb-shadow)' : undefined}
      />
      {m.guide && <circle cx={cx} cy={cy} r={R + 3.5} fill="none" stroke="#ffffff" strokeWidth={2.6} opacity={0.92} />}
      {m.target && (
        <circle className="fb-target" cx={cx} cy={cy} r={R + 6} fill="none" stroke={COLORS.next} strokeWidth={3} />
      )}
      {m.nextRing && !m.target && (
        <circle cx={cx} cy={cy} r={R + 4} fill="none" stroke={COLORS.next} strokeWidth={2.2} strokeDasharray="4 3" />
      )}
      <text x={cx} y={cy + R * 0.36} fontSize={R * 0.95} fontWeight={700} textAnchor="middle" style={{ fill: textColor }}>
        {m.label}
      </text>
      {m.badge && (
        <g className="fb-badge">
          <circle cx={cx + R * 0.78} cy={cy - R * 0.78} r={R * 0.55} fill="#0c0e13" stroke={badgeColor} strokeWidth={1.4} />
          <text x={cx + R * 0.78} y={cy - R * 0.78 + R * 0.2} fontSize={R * 0.55} fontWeight={800} textAnchor="middle" style={{ fill: badgeColor }}>
            {m.badge}
          </text>
        </g>
      )}
    </g>
  );
}

function FretboardImpl({
  markers,
  position,
  range = { start: 0, end: MAX_FRET },
  neighbours = [],
  onNoteClick,
  dimOutside,
}: {
  markers: Marker[];
  position: Position | null;
  range?: FretRange;
  neighbours?: Position[];
  onNoteClick?: (c: { string: number; fret: number }) => void;
  /** While a song plays, notes outside the position step back so the hand's area reads first. */
  dimOutside?: boolean;
}) {
  const g = geometry(range);
  const { start, end, H, padT, ROW, R, TOP, BOT, x, line, y } = g;
  const frets = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const inPos = (f: number) => !!position && f >= position.minFret && f <= position.maxFret;
  const boardL = PAD_L;
  const boardR = W - PAD_R;
  const inlayR = R * 0.3;
  return (
    <svg className="fretboard" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="기타 지판">
      <defs>
        <linearGradient id="fb-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b271a" />
          <stop offset="0.5" stopColor="#2c1c12" />
          <stop offset="1" stopColor="#21150d" />
        </linearGradient>
        <radialGradient id="fb-pearl" cx="0.35" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fbf7ee" />
          <stop offset="0.6" stopColor="#d9d1c0" />
          <stop offset="1" stopColor="#a9a08e" />
        </radialGradient>
        <linearGradient id="fb-bone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f3ecd9" />
          <stop offset="1" stopColor="#cbc0a3" />
        </linearGradient>
        <filter id="fb-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" floodColor="#000" floodOpacity="0.45" />
        </filter>
        <clipPath id="fb-clip">
          <rect x={boardL} y={TOP} width={boardR - boardL} height={BOT - TOP} rx={6} />
        </clipPath>
      </defs>

      <g clipPath="url(#fb-clip)">
        <rect x={boardL} y={TOP} width={boardR - boardL} height={BOT - TOP} fill="url(#fb-wood)" />
        {grainPaths(boardL, boardR, TOP, BOT).map((d, i) => (
          <path key={'g' + i} d={d} fill="none" stroke={i % 3 ? '#1a100a' : '#4a3222'} strokeWidth={i % 4 ? 0.8 : 1.4} opacity={0.35} />
        ))}
        {start === 0 && <rect x={boardL} y={TOP} width={line(0) - boardL} height={BOT - TOP} fill="#120c08" opacity={0.55} />}
        {position &&
          shapePaths(position, g).map((d, i) => (
            <path
              key={'pos' + i}
              className="fb-box"
              d={d}
              fill="rgba(130,170,255,.14)"
              stroke="rgba(160,195,255,.85)"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          ))}
        {neighbours.flatMap((p, i) =>
          shapePaths(p, g).map((d, j) => (
            <path
              key={'nb' + i + '-' + j}
              className="fb-nbox"
              d={d}
              fill="none"
              stroke="rgba(226,232,244,.55)"
              strokeWidth={1.6}
              strokeDasharray="7 6"
              strokeLinejoin="round"
            />
          )),
        )}
      </g>
      <rect x={boardL} y={TOP} width={boardR - boardL} height={BOT - TOP} rx={6} fill="none" stroke="rgba(233,222,196,.18)" strokeWidth={1.5} />

      {frets.map((f) =>
        INLAYS.includes(f) ? (
          <circle key={'i' + f} cx={x(f)} cy={padT + 2.5 * ROW} r={inlayR} fill="url(#fb-pearl)" opacity={0.75} />
        ) : f === 12 ? (
          <g key="i12" opacity={0.75}>
            <circle cx={x(f)} cy={padT + 1.5 * ROW} r={inlayR} fill="url(#fb-pearl)" />
            <circle cx={x(f)} cy={padT + 3.5 * ROW} r={inlayR} fill="url(#fb-pearl)" />
          </g>
        ) : null,
      )}

      {frets.map((f) =>
        f === 0 ? (
          <rect key="nut" x={line(0) - 4} y={TOP} width={8} height={BOT - TOP} fill="url(#fb-bone)" />
        ) : (
          <g key={'f' + f}>
            <line x1={line(f) + 1.4} y1={TOP} x2={line(f) + 1.4} y2={BOT} stroke="#000" strokeOpacity={0.4} strokeWidth={2} />
            <line x1={line(f)} y1={TOP} x2={line(f)} y2={BOT} stroke="#b8bec7" strokeWidth={2.6} />
            <line x1={line(f) - 0.6} y1={TOP} x2={line(f) - 0.6} y2={BOT} stroke="#eef1f4" strokeOpacity={0.55} strokeWidth={0.8} />
          </g>
        ),
      )}
      {start > 0 && <line x1={PAD_L} y1={TOP} x2={PAD_L} y2={BOT} stroke="#b8bec7" strokeWidth={2} />}

      {STRING_NAMES.map((n, s) => (
        <g key={'s' + s}>
          <line x1={PAD_L} y1={y(s) + GAUGE[s] * 0.7} x2={W - PAD_R} y2={y(s) + GAUGE[s] * 0.7} stroke="#000" strokeOpacity={0.45} strokeWidth={GAUGE[s]} />
          <line x1={PAD_L} y1={y(s)} x2={W - PAD_R} y2={y(s)} stroke={s >= 3 ? '#c8b38c' : '#dfe3e8'} strokeWidth={GAUGE[s]} />
          {s >= 3 && (
            <line x1={PAD_L} y1={y(s)} x2={W - PAD_R} y2={y(s)} stroke="#6b5a3e" strokeWidth={GAUGE[s]} strokeDasharray="0.9 1.3" opacity={0.6} />
          )}
          <text x={11} y={y(s) + 5} fontSize={14} textAnchor="middle" className="fb-num" fill="#6e7686">
            {n}
          </text>
        </g>
      ))}

      {frets.map((f) => (
        <text
          key={'n' + f}
          x={x(f)}
          y={H - 10}
          fontSize={15}
          textAnchor="middle"
          className="fb-num"
          fontWeight={inPos(f) || INLAYS.includes(f) || f === 12 ? 700 : 400}
          fill={inPos(f) ? '#9db8ff' : INLAYS.includes(f) || f === 12 ? '#a3abbb' : '#5d6473'}
        >
          {f}
        </text>
      ))}

      {markers
        .filter((m) => m.fret >= start && m.fret <= end)
        .map((m) => (
          <Note key={m.string + ':' + m.fret} m={m} g={g} onClick={onNoteClick} dimOutside={dimOutside} />
        ))}
    </svg>
  );
}

export const Fretboard = memo(FretboardImpl);
