import type { Position } from '../music/positions';

/** The frets one string covers inside a shape. */
export type Span = { string: number; from: number; to: number };

/** Board coordinates of a cell's edges. */
export type OutlineGeo = {
  left: (fret: number) => number;
  right: (fret: number) => number;
  top: (string: number) => number;
  bottom: (string: number) => number;
};

type Pt = [number, number];

/** Per string (high e = 0 first), the lowest and highest fret the shape uses. Strings without cells are left out. */
export function stringSpans(p: Position): Span[] {
  const by = new Map<number, Span>();
  for (const c of p.cells) {
    const s = by.get(c.string);
    if (!s) by.set(c.string, { string: c.string, from: c.fret, to: c.fret });
    else {
      s.from = Math.min(s.from, c.fret);
      s.to = Math.max(s.to, c.fret);
    }
  }
  return [...by.values()].sort((a, b) => a.string - b.string);
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** Drop repeated points and points in the middle of a straight edge (the shape is closed, so the ends are neighbours too). */
function simplify(pts: Pt[]): Pt[] {
  let out = pts.filter((p, i) => i === 0 || !(same(p[0], pts[i - 1][0]) && same(p[1], pts[i - 1][1])));
  if (out.length > 1 && same(out[0][0], out[out.length - 1][0]) && same(out[0][1], out[out.length - 1][1])) out.pop();
  for (let changed = true; changed && out.length > 3; ) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const prev = out[(i - 1 + out.length) % out.length];
      const next = out[(i + 1) % out.length];
      const cur = out[i];
      if ((same(prev[0], cur[0]) && same(cur[0], next[0])) || (same(prev[1], cur[1]) && same(cur[1], next[1]))) {
        out = out.filter((_, j) => j !== i);
        changed = true;
        break;
      }
    }
  }
  return out;
}

/**
 * The outline of a shape as stepped polygons: down the right edge string by string, back up the left edge.
 * Strings that are not neighbours, or whose fret ranges do not overlap, start a new polygon.
 */
export function outlinePolygons(spans: Span[], g: OutlineGeo): Pt[][] {
  const groups: Span[][] = [];
  for (const sp of spans) {
    const last = groups[groups.length - 1]?.at(-1);
    if (last && sp.string === last.string + 1 && !(last.to < sp.from || sp.to < last.from)) groups[groups.length - 1].push(sp);
    else groups.push([sp]);
  }
  return groups.map((grp) => {
    const pts: Pt[] = [];
    for (const sp of grp) pts.push([g.right(sp.to), g.top(sp.string)], [g.right(sp.to), g.bottom(sp.string)]);
    for (const sp of [...grp].reverse()) pts.push([g.left(sp.from), g.bottom(sp.string)], [g.left(sp.from), g.top(sp.string)]);
    return simplify(pts);
  });
}

const num = (n: number) => String(Math.round(n * 100) / 100);

/** SVG path data for one closed polygon. */
export function polygonPath(pts: Pt[]): string {
  return pts.map(([x, y], i) => (i === 0 ? 'M' : 'L') + num(x) + ' ' + num(y)).join(' ') + ' Z';
}
