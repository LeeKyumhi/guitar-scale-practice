# 스케일 확장 + 코드별 스케일 따라가기 구현 계획

> 실행 방법: superpowers:executing-plans(인라인). 체크박스로 진행 상황을 기록한다.

**목표:** 스케일을 13종으로 늘리고, 코드가 바뀔 때 스케일도 따라 바뀌게 한다(손 위치는 유지). 마지막에 3NPS를 붙인다.
**구조:** 순수 함수 계층(music/scales → music/positions → music/chordScale → music/activeScale)을 쓴다. 스토어는 설정만 들고, App에서 activeView를 한 번 계산해 마커, 박스, 줌에 같이 넘긴다.
**스택:** React 19, TS, zustand, vitest, tonal.
**설계 문서:** docs/superpowers/specs/2026-12-12-scales-follow-design.md

## 전체 제약
- 기존 major, naturalMinor, 펜타 포지션의 고정 테스트는 바꾸지 않는다(회귀 확인용).
- 새로 저장하는 필드는 모두 선택 필드로 둔다. 예전 백업 파일도 읽혀야 한다.
- 단, AppPrefs.system은 필수 타입으로 둔다. 그래야 tsc가 모든 저장 지점을 잡아낸다.
- 새 select는 바꾼 직후 blur()한다(Space 재실행 버그 방지).
- 문구는 한국어.

## 리뷰 중점
1. 키 안의 코드(Am→Dm→G 등)로 바뀔 때는 셀이 그대로여야 한다. 근음과 라벨만 바뀐다.
2. 12프렛 위에 고정된 상태에서 코드가 바뀌어도 한 옥타브 아래(0~3프렛)로 떨어지면 안 된다.
3. 마커, 박스, 줌이 같은 패턴을 써야 한다.
4. 곡을 열거나 닫아도 운지 체계 설정이 지워지면 안 된다.
5. 스케일이나 운지 체계를 바꿀 때 포지션 범위를 벗어나면 안 된다.

---

### Task 1: 스케일 13종 + 포지션
**파일:** src/music/scales.ts, src/music/positions.ts, tests/music/scales.test.ts, tests/music/positions.test.ts
- ScaleType에 blues, dorian, phrygian, lydian, mixolydian, locrian, harmonicMinor, melodicMinor, phrygianDominant를 추가한다.
- SCALE_LABELS와 SCALE_GROUPS(선택 목록 묶음)를 추가한다.
- 모드는 부모 메이저의 포지션을 회전해서 쓴다. 근음 오프셋 o(0,2,4,5,7,9,11)마다 k = (o 이하인 가장 큰 펜타 도수 [0,2,4,7,9]의 인덱스)로 잡고, 모드의 n번 포지션 = 부모의 ((k+n-1)%5)+1번 포지션이다.
- 하모닉 마이너는 내추럴 마이너에서 ♭7을 7로, 멜로딕 마이너는 ♭6·♭7을 6·7로 바꾼다. 같은 줄에서 한 프렛 위로 옮기되, 그러면 그 줄의 폭이 4를 넘으면 위 줄로 옮긴다.
- 프리지안 도미넌트(근음 r)는 (r+5) 하모닉 마이너 포지션을 k=3으로 회전해서 쓴다.
- 블루스는 마이너 펜타 박스에 ♭5 셀을 더한다.
- 테스트(스케일 계열별 불변식):
  - 모든 셀이 스케일 음이다.
  - 스케일의 모든 음이 한 번 이상 나온다.
  - 줄마다 폭이 4 이하다.
  - 모드는 부모 포지션과 셀 집합이 같다. 예: D 도리안 1 = C 메이저 2, F 리디안 1 = C 메이저 3, B 로크리안 1 = C 메이저 5.
  - A 하모닉 마이너 1의 고정값을 확인한다.

### Task 2: 코드 → 스케일
**파일:** src/music/chordScale.ts, tests/music/chordScale.test.ts
- 함수 시그니처: `chordScaleFor(chord: ChordInfo, keyTonic: Pc, keyMode: KeyMode, level: 'penta'|'mode'): {root: Pc; scale: ScaleType} | null`. N.C.이면 null을 반환한다.
- 규칙은 설계 문서를 따른다. 펜타 단계에서 m7b5·dim 코드는 근음+3의 마이너 펜타를 쓴다.
- 테스트:
  - A 마이너 키: Am, Dm, Em, F, G, C, Bm7b5, E7, E → 각각 에올리안, 도리안, 프리지안, 리디안, 믹솔리디안, 메이저, 로크리안, 프리지안 도미넌트, 프리지안 도미넌트.
  - C 키: D7 → D 믹솔리디안, Fm → F 도리안, CmMaj7 → C 멜로딕 마이너, Caug → null(키 스케일).
  - 펜타 단계: Am → A 마이너 펜타, G7 → G 메이저 펜타, Bm7b5 → D 마이너 펜타.

### Task 3: 지금 보여 줄 스케일(activeView) + 마커 통합
**파일:** src/music/activeScale.ts, src/fretboard/markers.ts, src/App.tsx, tests/music/activeScale.test.ts, tests/fretboard/markers.test.ts
- 함수 시그니처: `activeView({keyTonic,keyMode,scale,position,follow,chordScales,current}) → {root, scale, pattern: Position|null, auto: boolean}`.
- follow 값: 'key' | 'penta' | 'mode'.
- chordScales는 코드 기호를 {root, scale}로 매핑한다. 직접 지정한 값이 우선한다.
- 패턴 고르기:
  - 키 포지션 패턴의 가운데 프렛을 기준(앵커)으로 삼는다.
  - 후보는 새 스케일의 모든 포지션과, 22프렛 안에 들어가면 각각의 12프렛 위 복사본이다.
  - 앵커와 가장 가까운 후보를 고른다. 동점이면 번호가 낮은 쪽, 그다음 시프트가 낮은 쪽.
  - 포지션이 0(전체)이면 패턴 없이 보여 준다.
- MarkerArgs에 scaleRoot와 pattern(선택)을 추가한다.
- App은 activeView를 한 번 계산해서 마커, 박스, 줌에 같이 넘긴다.
- 테스트:
  - A 마이너 키 포지션 1에서 Am, Dm, G, C, F, Em, Bm7b5의 셀 집합이 모두 같다.
  - 앵커가 포지션 3(10~13프렛)일 때 Dm으로 바꿔도 7프렛 이상에 있다.
  - 직접 지정한 값이 우선한다.
  - N.C.이면 키 스케일을 쓴다.
  - 마커가 scaleRoot와 pattern을 반영한다.

### Task 4: 스토어, 저장, UI
**파일:** src/song/types.ts, src/state/store.ts, src/storage/db.ts, src/storage/backup.ts, src/ui/TopBar.tsx, src/ui/NowNext.tsx, src/ui/Legend.tsx, src/ui/Overlays.tsx, 새 파일 src/ui/ChordScales.tsx, theme.css, README, tests/storage/backup.test.ts
- SongPrefs에 follow?, chordScales?를 추가한다. openSong에서 기본값을 넣고, subscribe 저장 조건에 두 필드를 추가한다.
- 스토어에 setFollow, cycleFollow(단축키 C), setChordScale을 추가한다.
- 스케일 선택은 optgroup으로 묶는다. 곡이 있을 때 따라가기 칩을 보여 준다.
- NowNext에 지금 코드의 스케일 이름을 보여 준다.
- 코드별 스케일 패널: 곡의 코드 목록과 각 코드의 스케일 select(자동 + 근음 기준 13종).
- 백업 테스트: 예전 백업(새 필드 없음)도 그대로 왕복된다.

### Task 5: 3NPS
**파일:** src/music/positions.ts, src/state/store.ts, src/ui/TopBar.tsx, App.tsx(단축키 6·7), AppPrefs.system(필수), db DEFAULT_APP, tests
- 함수 시그니처: `getPattern(root, type, system, n)`, `positionCount(system, type)`.
- 3NPS는 7음 스케일만 쓰고, 그 밖의 스케일은 5포지션으로 돌아간다.
- 포지션 n의 6번 줄 첫 음은 스케일의 n번째 음(프렛 0~11)이고, 줄마다 3음씩 올라간다.
- 운지 체계나 스케일을 바꿀 때 포지션 번호를 범위 안으로 맞춘다.
- 테스트:
  - 줄당 3음, 셀 18개, 음 높이가 계속 올라간다.
  - A 마이너 3NPS 1번은 6번 줄 5·7·8프렛이다.
  - 펜타 스케일은 5포지션으로 돌아간다.
  - 포지션 범위 맞추기.

### Task 6: 확인
- 브라우저 e2e(puppeteer)로 Am|Dm|G|E7 진행에서 스케일 이름과 셀을 확인한다.
- 전체 테스트, tsc, 브랜치 전체 리뷰(Opus).
