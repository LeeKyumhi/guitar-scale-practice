# 지판 읽기 개선 (윤곽선 · 도수 배지 · 스케일 정보 띠) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**목표:** 연습 중 지판을 더 빨리 읽도록 포지션 윤곽선, 음 위 도수 배지, 지판 위 스케일 정보 띠를 추가한다.
**구조:** 계산은 순수 함수로 분리한다. 윤곽선은 `fretboard/outline.ts`, 배지는 `computeMarkers`, 띠 내용은 `music/scaleInfo.ts`에 둔다. React 쪽(Fretboard, ScaleStrip, ViewControls)은 그 결과를 그리기만 한다. 설정(배지 켬/끔)은 기존 nextMarks/outsideTones와 같은 방식으로 스토어와 AppPrefs에 둔다.
**스택:** React 19, TypeScript, zustand, vitest(+ @testing-library/react, jsdom), Vite.
**설계 문서:** docs/superpowers/specs/2026-12-17-fretboard-reading-design.md

## 전체 제약
- 브랜치: `feat/fretboard-reading`(main에서 분기). 커밋 메시지는 기존처럼 `feat: …` / `fix: …` 영어 한 줄로 쓰고, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 줄을 붙인다.
- 화면 문구는 한국어. 새 버튼은 누른 직후 `e.currentTarget.blur()`(Space 재실행 버그 방지, 기존 칩과 동일).
- AppPrefs.badges는 **필수** 타입(boolean)으로 둔다. 그래야 tsc가 모든 저장 지점을 잡는다. 예전 저장값은 DEFAULT_APP과 합쳐 읽으므로 기본값 true가 들어간다.
- 1280×800, 데모 곡(`/?demo=1&seek=9.2&play=1`)에서 연습 화면 `document.documentElement.scrollHeight`가 **800 이하**여야 한다. 지금 여유가 0px이라 Task 7의 간격 값을 정확히 따른다(실험으로 800이 나온 조합).
- 배지 표기는 `degreeLabel` 결과 그대로(1, ♭3, 5 …, "R" 아님).
- 지금 카드(NowNext), 포지션 계산(positions.ts, activeScale.ts)은 바꾸지 않는다.
- 코드는 참고 오픈소스(AGPL/MPL)에서 가져오지 않는다.

## 리뷰 중점
1. **확대/집중 모드(시작 프렛 > 0)**: 윤곽선이 지판 밖으로 삐져나오지 않고 기존 clipPath 안에서 잘려야 한다 → Task 2 테스트.
2. **개방현 포지션(0프렛 칸 포함, 예: E 마이너 펜타 1번)**: 윤곽선 왼쪽이 0프렛 칸 왼쪽 끝에서 시작해야 한다(너트 왼쪽 칸 포함) → Task 1 테스트.
3. **N.C.와 코드 전환**: N.C.이면 배지는 스케일 근음 기준, 띠는 강조 없음 → Task 3, Task 6 테스트.
4. **슬래시 코드(C/D)**: 배지 기준은 코드 근음 C, 띠 강조에는 베이스 D도 포함(soundingPcs) → Task 3, Task 6 테스트.
5. **플랫 키(D 마이너 등)**: 띠 칩 음이름이 플랫(B♭)으로 나와야 한다 → Task 6 테스트.

---

### Task 1: 윤곽선 계산 (순수 함수)

**Files:**
- Create: `src/fretboard/outline.ts`
- Test: `tests/fretboard/outline.test.ts`

**Interfaces:**
- Consumes: `Position`, `getPosition`, `getPattern` (src/music/positions.ts)
- Produces:
  - `type Span = { string: number; from: number; to: number }`
  - `stringSpans(p: Position): Span[]` — 줄 번호 오름차순, 칸이 있는 줄만. from/to = 그 줄 칸들의 최소/최대 프렛.
  - `type OutlineGeo = { left: (fret: number) => number; right: (fret: number) => number; top: (string: number) => number; bottom: (string: number) => number }`
  - `outlinePolygons(spans: Span[], g: OutlineGeo): [number, number][][]`
  - `polygonPath(pts: [number, number][]): string` — `"M x y L x y … Z"`

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
import { describe, it, expect } from 'vitest';
import { stringSpans, outlinePolygons, polygonPath } from '../../src/fretboard/outline';
import { getPosition, getPattern } from '../../src/music/positions';

const unit = { left: (f: number) => f, right: (f: number) => f + 1, top: (s: number) => s, bottom: (s: number) => s + 1 };

describe('stringSpans', () => {
  it('A minor pentatonic box 1: G·D·A strings stop at fret 7', () => {
    expect(stringSpans(getPosition(9, 'minorPentatonic', 1))).toEqual([
      { string: 0, from: 5, to: 8 }, { string: 1, from: 5, to: 8 }, { string: 2, from: 5, to: 7 },
      { string: 3, from: 5, to: 7 }, { string: 4, from: 5, to: 7 }, { string: 5, from: 5, to: 8 },
    ]);
  });
  it('3NPS shape: each span is the min/max of that string\'s cells', () => {
    const p = getPattern(9, 'naturalMinor', '3nps', 1);
    for (const sp of stringSpans(p)) {
      const frets = p.cells.filter((c) => c.string === sp.string).map((c) => c.fret);
      expect(sp.from).toBe(Math.min(...frets));
      expect(sp.to).toBe(Math.max(...frets));
    }
  });
});

describe('outlinePolygons', () => {
  it('box 1 becomes one stepped polygon without duplicate or collinear points', () => {
    expect(outlinePolygons(stringSpans(getPosition(9, 'minorPentatonic', 1)), unit)).toEqual([
      [[9, 0], [9, 2], [8, 2], [8, 5], [9, 5], [9, 6], [5, 6], [5, 0]],
    ]);
  });
  it('splits where neighbouring strings do not overlap', () => {
    expect(outlinePolygons([{ string: 0, from: 1, to: 3 }, { string: 1, from: 5, to: 7 }], unit)).toEqual([
      [[4, 0], [4, 1], [1, 1], [1, 0]],
      [[8, 1], [8, 2], [5, 2], [5, 1]],
    ]);
  });
  it('open-position shape starts at the open-string column', () => {
    const polys = outlinePolygons(stringSpans(getPosition(4, 'minorPentatonic', 1)), unit);
    expect(Math.min(...polys.flat().map(([x]) => x))).toBe(0);
  });
  it('polygonPath writes an SVG path', () => {
    expect(polygonPath([[1, 2], [3, 4], [5, 6]])).toBe('M1 2 L3 4 L5 6 Z');
  });
});
```

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/fretboard/outline.test.ts` · Expected: FAIL (모듈 없음)

- [ ] **Step 3: `src/fretboard/outline.ts` 구현**

`outlinePolygons` 알고리즘(테스트가 결정하지 않는 부분):
```
1) spans를 그룹으로 나눈다: 이웃한 두 span이 줄 번호가 연속이 아니거나 프렛 구간이 겹치지 않으면(a.to < b.from || b.to < a.from) 새 그룹.
2) 그룹마다 점을 모은다:
   오른쪽을 위→아래로: 각 span에 대해 (right(to), top(s)), (right(to), bottom(s))
   왼쪽을 아래→위로:   각 span에 대해 (left(from), bottom(s)), (left(from), top(s))
3) 연속 중복 점을 없애고, 일직선(앞뒤 점과 x가 같거나 y가 같은) 가운데 점을 없앤다(닫힌 도형이므로 처음/끝 점도 이웃으로 본다).
```

- [ ] **Step 4: 통과 확인** — Run: `npx vitest run tests/fretboard/outline.test.ts` · Expected: PASS

- [ ] **Step 5: 커밋** — `git add src/fretboard/outline.ts tests/fretboard/outline.test.ts && git commit -m "feat: position outline geometry from shape cells"`

---

### Task 2: 지판에 윤곽선 그리기 (지금 포지션 + 이웃)

**Files:**
- Modify: `src/fretboard/Fretboard.tsx` (`.fb-box` rect, neighbours rect 부분)
- Modify: `src/styles/theme.css` (`.fb-box` 트랜지션 줄 104, `.legend span.box::before` 줄 111)
- Test: `tests/fretboard/fretboard.test.tsx` (새 파일, 첫 줄 `// @vitest-environment jsdom`)

**Interfaces:**
- Consumes: Task 1의 `stringSpans`, `outlinePolygons`, `polygonPath`
- Produces: 지금 포지션은 `<path className="fb-box">`, 이웃은 `<path className="fb-nbox">`(둘 다 `clipPath="url(#fb-clip)"` 그룹 안)

- [ ] **Step 1: 실패하는 테스트 작성**

```tsx
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Fretboard } from '../../src/fretboard/Fretboard';
import { getPosition, neighbourPatterns } from '../../src/music/positions';

const pos = getPosition(9, 'minorPentatonic', 1);

describe('Fretboard outline', () => {
  it('draws the position as an outline path, not a column rect', () => {
    const { container } = render(<Fretboard markers={[]} position={pos} />);
    expect(container.querySelectorAll('path.fb-box')).toHaveLength(1);
    expect(container.querySelector('rect.fb-box')).toBeNull();
  });
  it('draws neighbour shapes as dashed outlines', () => {
    const nb = neighbourPatterns(9, 'minorPentatonic', 'box', pos);
    const { container } = render(<Fretboard markers={[]} position={pos} neighbours={nb} />);
    expect(container.querySelectorAll('path.fb-nbox')).toHaveLength(nb.length);
    expect(container.querySelector('path.fb-nbox')!.getAttribute('stroke-dasharray')).toBe('7 6');
  });
  it('zoomed range: outlines stay inside the board clip', () => {
    const { container } = render(<Fretboard markers={[]} position={pos} range={{ start: 4, end: 9 }} />);
    expect(container.querySelector('path.fb-box')!.closest('g[clip-path="url(#fb-clip)"]')).not.toBeNull();
  });
  it('no position: no outline', () => {
    const { container } = render(<Fretboard markers={[]} position={null} />);
    expect(container.querySelector('path.fb-box')).toBeNull();
  });
});
```

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/fretboard/fretboard.test.tsx` · Expected: FAIL (rect.fb-box가 있음)

- [ ] **Step 3: Fretboard.tsx 수정**
  - geometry에서 OutlineGeo를 만든다: `left(f) = PAD_L + (f - start) * COL_W + 3`, `right(f) = PAD_L + (f - start + 1) * COL_W - 3`, `top(s) = s === 0 ? TOP + 3 : y(s) - ROW / 2`, `bottom(s) = s === 5 ? BOT - 3 : y(s) + ROW / 2`.
  - 지금 포지션: 기존 rect 대신 다각형마다 `<path className="fb-box" d=… fill="rgba(130,170,255,.14)" stroke="rgba(160,195,255,.85)" strokeWidth={2} strokeLinejoin="round" />`.
  - 이웃: 다각형마다 `<path className="fb-nbox" d=… fill="none" stroke="rgba(226,232,244,.55)" strokeWidth={1.6} strokeDasharray="7 6" strokeLinejoin="round" />`.
  - 프렛 번호 굵게/파랑(`inPos`)은 minFret~maxFret 그대로 둔다.
  - theme.css: `.fb-box { transition: … }` 줄을 지운다(path에는 x/width 트랜지션이 없음). `.legend span.box::before`를 `background: rgba(130,170,255,.14); border: 1.5px solid rgba(160,195,255,.85); border-radius: 3px;`로 바꾼다.

- [ ] **Step 4: 통과 확인** — Run: `npx vitest run tests/fretboard/fretboard.test.tsx && npx tsc -b` · Expected: PASS, 타입 에러 0

- [ ] **Step 5: 커밋** — `git commit -am "feat: draw position and neighbour shapes as outlines"` (새 테스트 파일은 `git add` 먼저)

---

### Task 3: 배지 계산 (computeMarkers)

**Files:**
- Modify: `src/fretboard/markers.ts` (`MarkerArgs`, `Marker`, `computeMarkers`)
- Test: `tests/fretboard/markers.test.ts` (기존 `base`, `chord`, `at` 헬퍼 재사용)

**Interfaces:**
- Produces: `MarkerArgs.badges?: boolean`, `Marker.badge?: string`

규칙(설계 문서 2절 그대로):
- `a.badges`가 참이고, `labelMode === 'name'`이고, `intervalFrom`이 없을 때만 계산한다.
- kind가 `root`·`chord`·`scale`이고 `inPosition`인 마커에만 붙인다. 포지션이 없으면 inPosition은 원래 항상 참이다.
- 기준음은 `a.current && a.current.rootPc !== null ? a.current.rootPc : scaleRoot`이고, 값은 `degreeLabel(pc, 기준음)`이다.

- [ ] **Step 1: 실패하는 테스트 추가**

```ts
describe('computeMarkers: degree badges', () => {
  const on = { ...base, badges: true };
  it('measures from the current chord root, inside the position only', () => {
    const ms = computeMarkers({ ...on, current: chord('Am') });
    expect(at(ms, 5, 5)?.badge).toBe('1');   // A
    expect(at(ms, 0, 8)?.badge).toBe('♭3');  // C
    expect(at(ms, 4, 5)?.badge).toBe('4');   // D
    expect(at(ms, 5, 3)?.badge).toBeUndefined(); // G, outside box 1
  });
  it('follows a non-tonic chord: over G, A is 2 and C is 4', () => {
    const ms = computeMarkers({ ...on, current: chord('G') });
    expect(at(ms, 5, 5)?.badge).toBe('2');
    expect(at(ms, 0, 8)?.badge).toBe('4');
  });
  it('slash chord: measured from the chord root, not the bass', () => {
    const ms = computeMarkers({ ...on, current: chord('C/D') });
    expect(at(ms, 0, 8)?.badge).toBe('1'); // C
  });
  it('no chord or N.C.: measured from the scale root', () => {
    expect(at(computeMarkers(on), 0, 8)?.badge).toBe('♭3');
    expect(at(computeMarkers({ ...on, current: chord('N.C.') }), 0, 8)?.badge).toBe('♭3');
    expect(at(computeMarkers({ ...on, position: 0, scaleRoot: 2, scale: 'dorian' }), 3, 0)?.badge).toBe('1'); // open D
  });
  it('whole neck (position 0): every root/chord/scale marker has a badge', () => {
    const ms = computeMarkers({ ...on, position: 0 });
    expect(ms.every((m) => typeof m.badge === 'string')).toBe(true);
  });
  it('off, degree labels, chord-degree labels and interval mode: no badges', () => {
    for (const ms of [
      computeMarkers(base),
      computeMarkers({ ...on, labelMode: 'degree' }),
      computeMarkers({ ...on, labelMode: 'chord', current: chord('Am') }),
      computeMarkers({ ...on, intervalFrom: { string: 5, fret: 5 } }),
    ]) expect(ms.some((m) => m.badge !== undefined)).toBe(false);
  });
  it('next-chord and comparison notes get no badge', () => {
    const ms = computeMarkers({ ...on, position: 0, current: chord('Am'), next: chord('E7'), showNext: true, compare: 'blues' });
    expect(ms.filter((m) => m.kind === 'next' || m.kind === 'extra').every((m) => m.badge === undefined)).toBe(true);
  });
});
```
(`chord('N.C.')`이 parseChord로 안 만들어지면 `{ symbol: 'N.C.', rootPc: null, pcs: [] }`를 직접 쓴다.)

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/fretboard/markers.test.ts` · Expected: 새 describe만 FAIL
- [ ] **Step 3: markers.ts 구현** — 위 규칙대로 `badge` 필드를 채운다. 다른 필드 동작은 바꾸지 않는다.
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run tests/fretboard/markers.test.ts` · Expected: PASS(기존 테스트 포함)
- [ ] **Step 5: 커밋** — `git commit -am "feat: degree badges in computeMarkers"`

---

### Task 4: 배지 켬/끔 설정 (스토어 + AppPrefs)

**Files:**
- Modify: `src/song/types.ts` (AppPrefs에 `badges: boolean`)
- Modify: `src/storage/db.ts` (DEFAULT_APP에 `badges: true`)
- Modify: `src/state/store.ts` (`badges`, `toggleBadges`, `appPrefs()`, 구독 조건)
- Modify: `src/App.tsx` (getAppPrefs 후 `useApp.setState({ nextMarks, outsideTones, badges: p.badges })`)
- Test: `tests/state/store.test.ts`, `tests/storage/db.test.ts`

**Interfaces:**
- Produces: `useApp` 상태 `badges: boolean`(초기값 true), `toggleBadges(): void`. 토글 시 토스트는 켬이면 `'도수 배지 켬 · 음이름 옆에 지금 코드 기준 도수'`, 끔이면 `'도수 배지 끔'`.

- [ ] **Step 1: 실패하는 테스트**
  - db.test.ts 32~35줄: 기본값 객체에 `badges: true`를 추가한다. 저장 왕복 객체 `p`에 `badges: false`를 추가한다.
  - store.test.ts의 `describe('store: display toggles')`에 다음을 추가한다.
```ts
  it('degree badges start on, toggle off and are remembered', async () => {
    useApp.setState({ badges: true });
    useApp.getState().toggleBadges();
    expect(useApp.getState().badges).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    expect((await db.getAppPrefs()).badges).toBe(false);
  });
```
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/state tests/storage` · Expected: FAIL
- [ ] **Step 3: 구현** — nextMarks/outsideTones와 똑같은 패턴(상태, 토글, appPrefs, 구독의 변경 조건, App 로드)으로 넣는다.
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run && npx tsc -b` · Expected: 전부 PASS, 타입 에러 0
- [ ] **Step 5: 커밋** — `git commit -am "feat: remember the degree-badge toggle in app prefs"`

---

### Task 5: 배지 그리기 + 버튼 + 단축키 B

**Files:**
- Modify: `src/fretboard/Fretboard.tsx` (`Note`)
- Modify: `src/App.tsx` (computeMarkers에 `badges` 전달·의존성 배열, 단축키 `b`)
- Modify: `src/ui/TopBar.tsx` (`ViewControls`에 버튼)
- Modify: `src/ui/Overlays.tsx` (SHORTCUTS에 `['B', '도수 배지: 음이름 옆에 지금 코드 기준 도수']`, N 줄 다음)
- Modify: `README.md` (기능 목록 한 줄 + 단축키 표에 B)
- Modify: `src/styles/theme.css` (`.fb-badge`)
- Test: `tests/fretboard/fretboard.test.tsx`

**Interfaces:**
- Consumes: Task 3 `Marker.badge`, Task 4 `badges`/`toggleBadges`

- [ ] **Step 1: 실패하는 테스트 추가**
```tsx
import { computeMarkers } from '../../src/fretboard/markers';
import { parseChord, type ChordInfo } from '../../src/music/chords';

describe('Fretboard badges', () => {
  it('renders a badge next to the note name', () => {
    const markers = computeMarkers({ keyTonic: 9, keyMode: 'minor', scale: 'minorPentatonic', position: 1, labelMode: 'name',
      current: parseChord('Am') as ChordInfo, next: null, showNext: false, view: 'all', badges: true });
    const { container } = render(<Fretboard markers={markers} position={pos} />);
    const badges = [...container.querySelectorAll('.fb-badge text')].map((t) => t.textContent);
    expect(badges).toContain('♭3');
    expect(badges.length).toBe(markers.filter((m) => m.badge).length);
  });
});
```
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/fretboard/fretboard.test.tsx` · Expected: 새 테스트 FAIL
- [ ] **Step 3: 구현**
  - `Note`: `m.badge`가 있으면 `<g className="fb-badge">` 안에 원과 글자를 그린다. 원은 중심 `(cx + R*0.78, cy - R*0.78)`, 반지름 `R*0.55`, 배경 `#0c0e13`, 테두리 1.4다. 테두리와 글자 색은 root `COLORS.root`, chord `COLORS.chord`, scale `#8a92a3`다. 글자 크기는 `R*0.55`, 굵기 800이다. 음이름 라벨 위치는 바꾸지 않는다.
  - ViewControls: 비교 버튼들 옆(이웃 앞)에 `<button className={'chip' + (badges ? ' on' : '')} aria-pressed={badges} title="도수 배지 (B) — 음이름 옆에 지금 코드 기준 도수">① 도수 배지</button>`를 둔다. 곡이 없어도 보인다. 라벨이 음이름이 아니면 `disabled`이고, title에 `· 음이름 라벨에서만`을 덧붙인다.
  - App: `b: () => useApp.getState().toggleBadges()`, computeMarkers 인자에 `badges`.
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run && npx tsc -b` · Expected: PASS
- [ ] **Step 5: 눈으로 확인** — 데모(`/?demo=1&seek=9.2&play=1`)를 1280×800으로 찍어서 배지가 음이름을 가리지 않는지 본다. B로 껐다 켜고, D(도수 라벨)에서는 배지가 사라지는지 본다.
- [ ] **Step 6: 커밋** — `git add -A && git commit -m "feat: draw degree badges with a toggle (B)"`

---

### Task 6: 정보 띠 계산 (순수 함수)

**Files:**
- Create: `src/music/scaleInfo.ts`
- Test: `tests/music/scaleInfo.test.ts`

**Interfaces:**
- Consumes: `scalePcs`, `ScaleType`, `SCALE_TYPES`(scales.ts), `spellPc`, `degreeLabel`, `mod12`(notes.ts), `soundingPcs`, `ChordInfo`(chords.ts), `Position`, `PositionNumber`
- Produces:
  - `type StripTone = { pc: Pc; name: string; degree: string; inChord: boolean }`
  - `scaleTones(root: Pc, scale: ScaleType, keyTonic: Pc, keyMode: KeyMode, chord: ChordInfo | null): StripTone[]` — scalePcs 순서, name=spellPc(키 기준), degree=degreeLabel(pc, root), inChord=chord면 soundingPcs에 있는지
  - `type Relative = { label: '나란한조' | '같은 음'; root: Pc; scale: ScaleType }`
  - `relativeOf(root: Pc, scale: ScaleType): Relative | null`
  - `positionText(position: 0 | PositionNumber, pattern: Position | null, numbered: boolean): string`

- [ ] **Step 1: 실패하는 테스트**
```ts
import { describe, it, expect } from 'vitest';
import { scaleTones, relativeOf, positionText } from '../../src/music/scaleInfo';
import { parseChord, type ChordInfo } from '../../src/music/chords';
import { getPosition } from '../../src/music/positions';
const chord = (s: string) => parseChord(s) as ChordInfo;

describe('scaleTones', () => {
  it('A minor pentatonic over Am: formula order, chord tones lit', () => {
    expect(scaleTones(9, 'minorPentatonic', 9, 'minor', chord('Am'))).toEqual([
      { pc: 9, name: 'A', degree: '1', inChord: true }, { pc: 0, name: 'C', degree: '♭3', inChord: true },
      { pc: 2, name: 'D', degree: '4', inChord: false }, { pc: 4, name: 'E', degree: '5', inChord: true },
      { pc: 7, name: 'G', degree: '♭7', inChord: false },
    ]);
  });
  it('no chord or N.C.: nothing lit', () => {
    expect(scaleTones(9, 'minorPentatonic', 9, 'minor', null).some((t) => t.inChord)).toBe(false);
    expect(scaleTones(9, 'minorPentatonic', 9, 'minor', { symbol: 'N.C.', rootPc: null, pcs: [] }).some((t) => t.inChord)).toBe(false);
  });
  it('D dorian in A minor: degrees from D', () => {
    expect(scaleTones(2, 'dorian', 9, 'minor', null).map((t) => t.name + t.degree).join(' ')).toBe('D1 E2 F♭3 G4 A5 B6 C♭7');
  });
  it('slash chord bass is lit too', () => {
    expect(scaleTones(0, 'majorPentatonic', 0, 'major', chord('C/D')).find((t) => t.pc === 2)!.inChord).toBe(true);
  });
  it('flat key spells with flats', () => {
    expect(scaleTones(2, 'naturalMinor', 2, 'minor', null).map((t) => t.name)).toContain('B♭');
  });
});

describe('relativeOf', () => {
  it.each([
    ['minorPentatonic', 9, { label: '나란한조', root: 0, scale: 'majorPentatonic' }],
    ['majorPentatonic', 0, { label: '나란한조', root: 9, scale: 'minorPentatonic' }],
    ['naturalMinor', 9, { label: '나란한조', root: 0, scale: 'major' }],
    ['major', 0, { label: '나란한조', root: 9, scale: 'naturalMinor' }],
    ['dorian', 2, { label: '같은 음', root: 0, scale: 'major' }],
    ['phrygian', 4, { label: '같은 음', root: 0, scale: 'major' }],
    ['lydian', 5, { label: '같은 음', root: 0, scale: 'major' }],
    ['mixolydian', 7, { label: '같은 음', root: 0, scale: 'major' }],
    ['locrian', 11, { label: '같은 음', root: 0, scale: 'major' }],
  ] as const)('%s on %i', (scale, root, rel) => expect(relativeOf(root, scale)).toEqual(rel));
  it.each(['blues', 'harmonicMinor', 'melodicMinor', 'phrygianDominant'] as const)('%s has none', (s) => expect(relativeOf(9, s)).toBeNull());
});

describe('positionText', () => {
  const p1 = getPosition(9, 'minorPentatonic', 1);
  it('numbered, nearest shape and whole neck', () => {
    expect(positionText(1, p1, true)).toBe('1 · 5–8프렛');
    expect(positionText(1, p1, false)).toBe('5–8프렛');
    expect(positionText(0, null, true)).toBe('전체');
  });
});
```
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/music/scaleInfo.test.ts` · Expected: FAIL
- [ ] **Step 3: 구현** — relativeOf는 위 표 값을 그대로 쓴다(근음 이동: 펜타·메이저/마이너는 +3/+9, 모드는 도리안 +10, 프리지안 +8, 리디안 +7, 믹솔리디안 +5, 로크리안 +1, mod12). 프렛 구분자는 en dash `–`.
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run tests/music/scaleInfo.test.ts` · Expected: PASS
- [ ] **Step 5: 커밋** — `git add src/music/scaleInfo.ts tests/music/scaleInfo.test.ts && git commit -m "feat: scale strip contents (tones, relative scale, position text)"`

---

### Task 7: ScaleStrip 화면 + 1280×800 맞추기

**Files:**
- Create: `src/ui/ScaleStrip.tsx`
- Modify: `src/App.tsx` (`<div hidden={focus}>` 안, `<ScaleDock … />` 다음에 `<ScaleStrip active={active} current={current} />`)
- Modify: `src/styles/theme.css` (`.scale-strip` + 아래 간격 값)
- Modify: `README.md` (기능 목록 한 줄)
- Test: `tests/ui/scaleStrip.test.tsx` (`// @vitest-environment jsdom`)

**Interfaces:**
- Consumes: Task 6 전부, `ActiveView`(activeScale.ts), `scaleName`(ui/ChordScales.tsx), `rootNameFor`(theory.ts), 스토어 `keyTonic, keyMode, scale, position`
- Produces: `export function ScaleStrip({ active, current }: { active: ActiveView; current: ChordInfo | null })`

화면(한 줄, 높이 30px 이하, 칸 사이 세로선. 목업 B안):
- 스케일: `scaleName(active.root, active.scale, keyTonic, keyMode, false, rootNameFor(active.root, current))`
- 음 · 도수: `scaleTones(...)` 칩 `<span className={'st-tone' + (t.inChord ? ' hl' : '')}>{name} <b>{degree}</b></span>`, 강조 없는 칩은 코드가 있을 때만 흐리게(`.dim`)
- 포지션: `positionText(position, active.pattern, active.root === keyTonic && active.scale === scale)`
- 관계 스케일: `relativeOf`가 있으면 `{label}` 칸에 `scaleName(rel.root, rel.scale, keyTonic, keyMode, true)`, 없으면 칸 자체를 렌더하지 않음

- [ ] **Step 1: 실패하는 테스트**
```tsx
// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { ScaleStrip } from '../../src/ui/ScaleStrip';
import { useApp } from '../../src/state/store';
import { activeView } from '../../src/music/activeScale';
import { parseChord, type ChordInfo } from '../../src/music/chords';

const view = (scale: any) => activeView({ keyTonic: 9, keyMode: 'minor', scale, position: 1, follow: 'key', current: null });
beforeEach(() => useApp.setState({ keyTonic: 9, keyMode: 'minor', scale: 'minorPentatonic', position: 1 }));

describe('ScaleStrip', () => {
  it('shows scale, five tones with chord tones lit, position and relative scale', () => {
    const { container, getByText } = render(<ScaleStrip active={view('minorPentatonic')} current={parseChord('Am') as ChordInfo} />);
    expect(getByText('A 마이너 펜타토닉')).toBeTruthy();
    expect(container.querySelectorAll('.st-tone')).toHaveLength(5);
    expect(container.querySelectorAll('.st-tone.hl')).toHaveLength(3);
    expect(getByText('1 · 5–8프렛')).toBeTruthy();
    expect(getByText('나란한조')).toBeTruthy();
    expect(getByText('C 메이저 펜타')).toBeTruthy();
  });
  it('hides the relative cell when the scale has none', () => {
    useApp.setState({ scale: 'harmonicMinor' });
    const { queryByText } = render(<ScaleStrip active={view('harmonicMinor')} current={null} />);
    expect(queryByText('나란한조')).toBeNull();
    expect(queryByText('같은 음')).toBeNull();
  });
});
```
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/ui/scaleStrip.test.tsx` · Expected: FAIL
- [ ] **Step 3: 구현 + CSS**
  - `.scale-strip`: flex, 높이 30px 이하, `font-size: .78rem`, 배경 `var(--surface-2)`, 테두리 `var(--line-2)`, 모서리 `var(--r-sm)`. 칸 라벨은 `var(--dim)` 작은 글씨로 값 앞에 같은 줄에 두되, 라벨과 값은 각각 별도 요소(`<small>`, `<b>`)로 만든다(테스트가 텍스트를 따로 찾음). 강조 칩 `.st-tone.hl`은 배경 `#3a2f12`, 테두리 `rgba(255,207,92,.55)`, 도수 글자 `var(--chord)`다.
  - 간격 조정. 1280×800에서 정확히 800이 나온 조합이라 값을 그대로 쓴다.
    - `.transport`의 `margin-top: 1rem` → `.25rem`
    - `.practice`의 `gap: .8rem` → `.6rem`
    - `.board-card`의 `gap: .6rem` → `.45rem`
    - `.barstrip .bar small` → `position: absolute; top: .45rem; right: .6rem;` (마디 번호를 칸 오른쪽 위로)
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run && npx tsc -b` · Expected: PASS
- [ ] **Step 5: 1280×800 확인** — dev 서버가 떠 있는 상태에서 `cd /private/tmp/claude-501/s/061944173083/scratchpad/pw && node measure.cjs` · Expected: 출력 JSON의 `"sh"`가 800 이하(`"ih":800`). 넘으면 띠 높이를 먼저 줄이고, 그래도 넘으면 보고한다(지판 ROW는 임의로 바꾸지 않는다).
- [ ] **Step 6: 눈으로 확인** — 데모 화면을 찍어서 확인한다.
  - 띠가 한 줄이고 칩이 잘리지 않는지
  - 따라가기(C)를 코드별 모드로 바꿨을 때 스케일·칩·포지션이 코드마다 바뀌는지
  - 집중 모드(F)에서 띠가 숨는지
- [ ] **Step 7: 커밋** — `git add -A && git commit -m "feat: scale strip above the fretboard; tighten spacing to keep 1280x800"`

---

### Task 8: 전체 확인

- [ ] Run: `npm test` · Expected: 전부 PASS
- [ ] Run: `npm run build` · Expected: tsc + vite build 성공
- [ ] 데모 화면 스크린샷 3장을 찍어 설계 목업과 비교한다: 기본, D(도수 라벨: 배지 없음), N(이웃 윤곽선). 1280×800 `sh ≤ 800`도 다시 확인한다.
