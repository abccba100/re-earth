# RE:EARTH S 데모 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 장 단위 선형 진행을 하루 순환 · 자원 · 구역 수리 · 업그레이드 · 벙커 탐험 · 조건형 이야기로 바꾼 60분짜리 S 데모를 `s-demo` 가지에 만들고 Vercel 미리보기로 낸다.

**Architecture:** 규칙은 DOM·Three 없는 순수 모듈 묶음 `sim/`(세계 상태 하나 + 행동 함수 + 사건 조건)으로 새로 쓰고, 밸브·양액·폭풍 같은 기존 미니 규칙은 `game2.js`에서 가져다 쓴다. 화면 쪽은 구역 기준 이동(`nav.js`), 새 HUD(`hud-s.js`), 소리 엔진(`sound/`)을 만들고 `main.js`를 이 위에서 다시 짠다. 3D 공간은 기존 작업실·온실·`chapter3-scene.js`를 그대로 쓰고 탐험 구역 둘을 더한다.

**Tech Stack:** Three.js 0.187, Vite 8, WebAudio, `node --test`, Playwright(chromium channel 'chrome', `--enable-unsafe-swiftshader`), ffmpeg(소리 처리).

**Spec:** `docs/superpowers/specs/2026-12-18-reearth-s-demo-design.md` (+ 글: `docs/story/s-demo-text.md`, 소리 후보: `docs/sound/candidates.md` — 둘 다 작성 중)

## Global Constraints
- 모든 사용자 노출 글·코드 주석은 한국어. 글은 `docs/story/bible.md` 7절 말투(EVO 감탄 부호 금지, 숫자 먼저, 단위 띄움 `12 L`, 꼬리표 `영역　/　07`).
- 하루 06:00~22:00 = 실제 약 10분(게임 1분 = 실제 0.625초). 18:00부터 잠들기 가능, 24:00 강제 잠.
- 자원: 물(L, 응축 하루 +4/+6/+8, 탱크 12/16/20), 전력(예산 100/120/140 W), 산소(%, 70 아래 달리기 불가·시야 어두움, 60 아래 다음 날 06:00 강제 잠), 식량(끼, 잠들 때 1, 없으면 다음 날 허기: 이동 느림·길게 누르기 ×1.3), 부품(개). 시작: 물 4, 식량 2, 부품 0.
- 작물: 토마토(작업실 화분 3, 3일, 식량 1·씨앗 2), 콩(수경 4, 4일, 식량 2, 뿌리혹 다음 작물 +10%), 해바라기(온실 화분 2, 6일, 데모에선 꽃 전), 느티나무(육묘 상자, 본잎까지 4일, 히터 필요). 매일 물을 줘야 그날 자람, 이틀 연속 못 받으면 시듦. 먼지 묻으면 ×0.5. 성장은 게임 시간에 연속.
- 전력은 상시 할당. 생명 유지실 개방 후 28 W 계속 묶임. 다시 켤 수 있는 것: 재배등 단계, 통로 비상등. 되돌릴 수 없는 것: EVO 기억 A·B·C, 7번 캡슐(끄면 간이침대). 축전지 뱅크는 생명 유지실 안.
- 업그레이드: 재배등 2(×1.3, +5 W, 부품 2)/3(×1.6, +10 W, 부품 4, 설계도), 응축수 2(+6 L, 탱크 16, 부품 2)/3(+8 L, 탱크 20, 부품 4), 축전지 2(120 W, 부품 3)/3(140 W, 부품 5, 설계도), 손전등 2(8분·넓게, 부품 2).
- 구역 조건: 무너진 통로(해치 길게) → 중앙 통로·동면실(잔해 하나) → 생명 유지실(문 전력 28 W + 부품 2) → 정비고 창고(손전등 2 + 부품 3) → 기밀문(느티나무 본잎 + 정비고 창고) = 데모 끝.
- C-4 칸은 첫 풋콩 수확 때 열림(씨앗 20 + J-04 + 첫 신호). 폭풍은 온실 개방 후 3·5일차 오후 고정, 90초·환기창 셋.
- 1일차만 목표 하나 + 위치 표시. 이후 「할 수 있는 일」(Tab) + 위치 표시 설정 「항상 / 고른 것만(기본) / 끄기」. 1분 진척 없으면 귀띔.
- 저장 version 4. 옛 저장(1~3)은 안내 후 새로 시작, meta(업적·설정)는 유지.
- 소리: CC0 녹음 + 합성. 내려받기 전 사용자 허락 필수. 전체 소리 용량 ≤ 8 MB, Ogg(Opus). 출처는 `public/sfx/CREDITS.md`. 견본 페이지에서 사용자가 고른 것만 사용.
- 외부 AI 호출 없음, 외부 3D 모델 없음, 60fps 목표, 공개 데모(main)는 S 완성 전까지 건드리지 않음.

## Review Focus
1. **새로고침·탭 이동으로 시간 피하기**: 폭풍·기동 전류 중 새로고침해도 타이머가 처음으로 돌아가지 않고, 탭이 숨겨지거나 메뉴가 열리면 게임 시계가 멈추며, 큰 프레임 간격(dt)은 0.12초로 자른다. → Task 3, 13 테스트.
2. **막다른 길**: 씨앗을 다 쓰고 작물이 다 시들거나, 부품을 업그레이드에 써서 필수 문을 못 여는 상황이 생기지 않아야 한다. 냉동고 예비 씨앗, 필수 수리 몫 부품 보호(업그레이드가 필수 몫을 깎으면 EVO가 막음). → Task 4, 6, 9 테스트.
3. **강제 잠 반복**: 산소 60 미만 + 식량 0이 겹쳐도 매일 아침 바로 다시 강제로 잠드는 고리가 생기면 안 된다(아침 정산 후 산소 하한 62 보장). → Task 3 테스트.
4. **전력 예산 넘기기**: 생명 유지실 개방 뒤 재배등을 다시 올리거나 업그레이드로 W가 늘 때 예산을 넘기면 거부, 저장을 고쳐 기억을 되살리는 것도 거부. → Task 5 테스트.
5. **안내 구간 이탈**: 1일차 안내 중 해치·온실 같은 다른 곳을 먼저 건드려도 안내가 꼬이지 않고, 안내를 끝내지 않고 잠들 수 없다. → Task 8 테스트.

---

## 병렬 줄기

| 줄기 | 작업 | 먼저 끝나야 하는 것 |
|---|---|---|
| A 규칙 | Task 2~9 | Task 1 |
| B 3D 공간 | Task 10 | Task 1 |
| C 화면 | Task 11~12 | Task 2의 상태 모양(인터페이스만) |
| D 소리 | Task 14~18 | Task 1 (Task 16은 사용자 허락) |
| E 글 | 진행 중(`docs/story/s-demo-text.md`) | — |
| F 통합 | Task 13 | A, B, C |
| G 검수·배포 | Task 19~20 | 전부 |

A·B·C·D는 동시에 돌린다. 같은 파일을 두 줄기가 고치지 않는다(파일 주인 표시는 각 Task의 Files).

---

### Task 1: 기준점과 테스트 경로 *(완료: 커밋 5e0b9b4)*
- [x] 작업 중 파일(3장 장면·배전반·단말기·메뉴·meta) 커밋, `npm test` 70개 통과, 빌드 통과.
- [ ] `sim/*.test.js`가 `node --test`에 잡히는지 확인: `mkdir sim && echo "import t from 'node:test';t('x',()=>{})" > sim/probe.test.js && npm test 2>&1 | grep -c probe` → 1 이상, 확인 뒤 삭제.

### Task 2: 상수·세계 상태·저장 v4

**Files:** Create `sim/constants.js`, `sim/state.js`, `sim/state.test.js`

**Interfaces — Produces:**
- `sim/constants.js`: `DAY_START=360, DAY_END=1320, SLEEP_FROM=1080, FORCE_SLEEP=1440, REAL_PER_MIN=.625`, `CROPS={tomato:{days:3,food:1,seeds:2,slots:'workroom'},bean:{days:4,food:2,slots:'hydro'},sunflower:{days:6,slots:'sunbed'},zelkova:{days:4,slots:'nursery'}}`, `UPGRADES`(Global Constraints 표 그대로), `ZONES=['workroom','greenhouse','collapsed','corridor','life','storage','airlock']`, `START={water:4,food:2,parts:0}`.
- `newGame(): State`. `State={version:4,day:1,minute:360,res:{water,food,parts},tank:12,o2:72,crops:Crop[],slots:{[slotId]:cropId|null},zones:{[zone]:'locked'|'open'},up:{lamp:1,cond:1,battery:1,torch:1},circ:{cap7:true,lamps:30,hall:true,memA:true,memB:true,memC:true},flags:{},records:{},tut:0,storm:{day:0,state:'none',left:90},hunger:false,bed:'capsule',playTime:0,seed:{tomato:3,bean:0,sunflower:0,zelkova:0}}`. `Crop={id,kind,slot,planted:absMin,growth:0..1,wateredDay:0,dryDays:0,dusty:false,wilted:false}`. 절대 시각 `absMin=(day-1)*1440+minute`.
- `serialize(s):string`, `restore(str): {state, notice:''|'old'|'broken'}` — version 1~3이면 `newGame()` + notice 'old', 깨진 값이면 `newGame()` + 'broken'.
- 슬롯 id: `pot0..2`(작업실), `hydro0..3`, `sun0..1`, `nursery0`.

- [ ] Step 1: 테스트 — `newGame()`가 위 모양·시작값, `restore(serialize(s))`가 같은 상태, `restore('{"version":3,...}')` notice 'old', `restore('x')` notice 'broken', 범위를 벗어난 값(물 −1, 날짜 0, 모르는 구역 이름)은 'broken'.
- [ ] Step 2: 실패 확인 `node --test sim/state.test.js`.
- [ ] Step 3: 구현. 검증은 필드별 범위 확인 함수 하나.
- [ ] Step 4: 통과 확인. Step 5: 커밋 "sim: 세계 상태·저장 v4".

### Task 3: 시계·잠·자원 정산

**Files:** Create `sim/clock.js`, `sim/clock.test.js`

**Interfaces — Consumes:** Task 2. **Produces:**
- `advance(s, realSec, {scale=1}={}): Event[]` — `realSec`는 0~0.12로 자름, 게임 분 += realSec/REAL_PER_MIN×scale. 작물 성장(Task 4 `growCrops`)·폭풍 타이머(Task 7)·산소 재계산 호출. 사건: `{type:'nudge'}`(22:00 처음), `{type:'forceSleep',why:'late'|'o2'}`, `{type:'o2low'}`(70 처음 아래).
- `canSleep(s): boolean`(minute≥1080 또는 강제) / `sleep(s): Report` — 다음 날 06:00, 응축 보충(min(tank, water+condRate)), 식량 −1(없으면 hunger=true), 정산 뒤 `o2=Math.max(62,o2)`, 보고 `{day,water,food,o2,hunger,grown:[{kind,growth}]}`.
- `o2Of(s): number` = `72 + Σ작물(tomato .5, bean 1, sunflower 2, zelkova 1)×growth + (flags.gen?6:0) − (열린 구역 수−2)`, 정수.
- `condRate(s)`(4/6/8), `tankOf(s)`(12/16/20).
- `paused` 판단은 화면 쪽(Task 13): advance를 부르지 않으면 시간이 안 간다.

- [ ] Step 1: 테스트 — 실제 600초 advance로 06:00→22:00, realSec 5를 넣어도 0.12초만 진행, 22:00에 nudge 한 번, 24:00 forceSleep 'late', o2<60이면 forceSleep 'o2', sleep 후 day+1·minute 360·물 보충이 탱크를 넘지 않음, 식량 0에서 잠들면 hunger=true, 다음 정산에 식량 있으면 false, **o2 50·식량 0에서 잠들어도 아침 o2 ≥ 62**(Review Focus 3).
- [ ] Step 2~4: 실패 확인 → 구현 → 통과. Step 5: 커밋 "sim: 하루 시계·잠·정산".

### Task 4: 작물

**Files:** Create `sim/crops.js`, `sim/crops.test.js`

**Interfaces — Produces:**
- `plant(s, slot, kind, now): {ok, line?, why?}` — 씨앗 −1, 슬롯·종류 맞는지(CROPS.slots), 해바라기는 흙 풀기 물 2 L, 느티나무는 `zones.life==='open'` + `circ` 히터 몫 확보.
- `water(s, cropId, now)` — 물 −1 L(해바라기 −1, 느티나무 −0.5 반올림 없이 소수 허용), 같은 날 두 번 안 함.
- `growCrops(s, fromAbs, toAbs)` — 하루 성장량 1/days를 분 단위로, 그날 물 받은 작물만, 재배등 배율(up.lamp 1/1.3/1.6, circ.lamps 30→×1, 15→×.6, 0→×0, 작업실 화분은 재배등 대신 작업실 등이라 circ.lamps 영향 없음), dusty ×0.5, 뿌리혹 +10%(콩 수확 이후 심은 작물).
- `endOfDay(s)` — 물 못 받은 날 dryDays+1, 2면 wilted. Task 3 sleep이 부른다.
- `harvest(s, cropId)` — growth≥1, 식량·씨앗 더함, 콩 첫 수확이면 `flags.c4=true`.
- `reseedFromFreezer(s)` — 모든 씨앗 0 + 살아 있는 작물 0이면 냉동고 예비(토마토 2) 지급, EVO 대사 id `crop.freezerSpare`(Review Focus 2).

- [ ] Step 1: 테스트 — 토마토 3일 매일 물이면 3일째 06:00 근처 growth 1, 물 안 준 날 성장 0, 이틀 연속 → wilted, 재배등 0이면 온실 작물 정지·작업실 토마토는 자람, dusty 절반, 콩 첫 수확 → flags.c4, 씨앗·작물 다 없으면 냉동고 예비.
- [ ] Step 2~4. Step 5: 커밋 "sim: 작물 성장·물·수확·시듦".

### Task 5: 전력

**Files:** Create `sim/power.js`, `sim/power.test.js` (game3.js의 `CIRCUITS·load·spare`를 옮겨 쓰고 game3.js는 건드리지 않는다)

**Interfaces — Produces:**
- `budget(s)`(100/120/140), `loadOf(s)` = 냉동고 18 + 응축 8 + cap7 12 + lamps(30/15/0, 재배등 업그레이드 +5/+10은 lamps>0일 때) + hall 8 + 기억 각 8 + (zones.life==='open'?28:0) + 업그레이드로 늘어난 장비 몫.
- `applyCircuits(s, next): {ok, line?, why?}` — 기억·cap7은 끄기만, lamps·hall은 자유, 결과 load ≤ budget.
- `openLifeDoor(s, next): {ok,...}` — 생명 유지실 여는 순간의 선택(next 배선으로 load+28 ≤ budget, 부품 2 소비). cap7을 끄면 `bed='cot'`.
- `forgotten(s): ('memA'|'memB'|'memC')[]`.
- 업그레이드 설치 전 확인 `fits(s, extraW): boolean`.

- [ ] Step 1: 테스트 — 시작 load 100·예산 100, 생명 유지실을 28 W 없이 열기 거부, 캡슐 끄기+재배등 0으로 열기 → bed 'cot', 열린 뒤 재배등 30으로 올리기 거부(예산 초과), 축전지 2 뒤 허용, 기억 되살리기 거부, `restore`된 상태에 `circ.memB=true`로 바꿔 넣어도 `flags.lost.memB`가 있으면 Task 2 restore가 'broken'(Review Focus 4 — Task 2 검증에 `flags.lost` 확인 추가).
- [ ] Step 2~4. Step 5: 커밋 "sim: 상시 전력 할당·생명 유지실 선택".

### Task 6: 구역 수리·업그레이드·부품

**Files:** Create `sim/base.js`, `sim/base.test.js`

**Interfaces — Produces:**
- `canOpen(s, zone): {ok, why?}` / `openZone(s, zone): {ok, line?}` — Global Constraints의 구역 조건. 생명 유지실은 Task 5 `openLifeDoor`로만.
- `PICKUPS`: 구역별 줍기 목록 `{id, zone, parts?, record?}` — 무너진 통로 부품 5·기록 2, 중앙 통로 부품 2, 정비고 창고 부품 7·설계도 2(`bp_lamp3`,`bp_battery3`)·기록 3. `pickup(s, id)` 한 번만.
- `canUpgrade(s, kind): {ok, why?}` / `upgrade(s, kind)` — 비용·설계도·전력(`fits`)·축전지는 `zones.life==='open'`. **필수 몫 보호**: 업그레이드 후 남은 부품 + 아직 안 주운 부품 < 남은 필수 수리비(생명 유지실 2 + 정비고 3 − 이미 연 것)이면 거부, why id `base.reserve`(Review Focus 2).

- [ ] Step 1: 테스트 — 각 구역 조건 순서대로 열림/거부 이유, 줍기 중복 없음, 설계도 없이 3단계 거부, 축전지는 생명 유지실 전 거부, 필수 몫 보호.
- [ ] Step 2~4. Step 5: 커밋 "sim: 구역 수리·줍기·업그레이드".

### Task 7: 폭풍

**Files:** Create `sim/storm.js`, `sim/storm.test.js` (규칙 수치는 game2.js `LINES2`·90초를 따름)

**Interfaces — Produces:** `stormCheck(s): Event[]`(온실 개방 후 3·5일차 14:00에 시작, 하루 한 번), `closeVent(s, n)`, `stormTick(s, realSec)` — 실제 초로 감소, 0이면 실패: 온실 작물 dusty=true. `wash(s, cropId)` 물 2 L. `storm.left`는 저장에 남아 새로고침해도 이어짐(Review Focus 1).

- [ ] Step 1: 테스트 — 3일차 14:00 시작·5일차 다시, 온실 닫혀 있으면 없음, 셋 닫으면 성공, 90초 넘기면 dusty, `restore(serialize())` 후 남은 시간 유지.
- [ ] Step 2~4. Step 5: 커밋 "sim: 먼지 폭풍".

### Task 8: 안내 구간·이야기 사건·「할 수 있는 일」·행동 창구

**Files:** Create `sim/story.js`, `sim/tasks.js`, `sim/act.js`, `sim/story.test.js`, `sim/act.test.js`

**Interfaces — Consumes:** Task 2~7, 글 id는 `docs/story/s-demo-text.md`. **Produces:**
- `TUTORIAL`: 1일차 단계 `[key, 글id, flag]` — pod(씨앗) → pot(흙) → pot(심기) → tap(물 받기) → pot(물 주기) → desk(퓨즈) → panel(재배등) → terminal(「할 수 있는 일」 소개, 끝). `tutGoal(s)`, 안내 중 다른 대상 행동은 거부하고 글 id `tut.notYet`, 안내 전 잠들기 거부(Review Focus 5).
- `EVENTS`: `{id, when(s), lines:[글id], once:true, effect?(s)}` — 온실 개방(안내 끝), C-4(flags.c4), 동면실 첫 진입, EVO 본체, 생명 유지실 선택 뒤, 느티나무 본잎(growth≥1 → flags.sprout), 기밀문 확인(flags.sprout && zones.storage → flags.end). `checkEvents(s): {id,lines}[]`.
- `RECORDS`: 기록 id 목록(J-01~04, 이름판 11, 캡슐 기록, 순서표, 무너진 통로 2, 정비고 3, 기밀문). `readRecord(s,id)`.
- `availableTasks(s): {id, text:글id, target:key}[]` 3~6개, 우선순위: 위험(산소·폭풍·물 못 받은 작물) → 수확 → 열 수 있는 구역 → 업그레이드 → 읽지 않은 기록.
- `evoWarmth(s): 1|2|3` — 산소·열린 구역 수로(1: 기본, 2: o2≥76 또는 구역≥4, 3: flags.sprout). 잡담 글 id 고를 때 씀.
- `act(s, key, now, extra?): {ok, line, reward?, fx?}|{ok:false, why}` — 대상 key별 창구(물 주기·심기·수확·줍기·수리·업그레이드·해치·잠들기·단말기). 미니게임(밸브·양액·배전반)은 `extra.proof`로 결과를 받는다.

- [ ] Step 1: 테스트 — 안내 순서대로 끝나고 tut===TUTORIAL.length, 안내 중 해치 거부, 안내 전 잠들기 거부, 각 사건이 조건에서 한 번만, availableTasks가 늘 1개 이상(데모 끝 전), act 거부 시 why가 글 id.
- [ ] Step 2~4. Step 5: 커밋 "sim: 안내·이야기 사건·할 수 있는 일·행동 창구".

### Task 9: 규칙만으로 끝까지 (자동 플레이)

**Files:** Create `sim/playthrough.test.js`, `sim/bot.js`

**Interfaces — Produces:** `bot(s, policy): Action` — 매 결정마다 `availableTasks` 중 하나를 고르는 단순 정책('first'|'random(seed)'|'greedyUpgrade'). 이동 시간은 대상 간 거리 / 1.6 m/s를 게임 시간에 더한다(대상 좌표 표 `sim/places.js`, Task 10 좌표 사용).

- [ ] Step 1: 테스트 — 정책 'first'로 flags.end 도달, 걸린 실제 시간 45~75분, 날짜 ≤ 8. 시드 20개 random 정책이 모두 막다른 길 없이 끝(Review Focus 2). 'greedyUpgrade'(부품을 보이는 대로 업그레이드에 씀)도 끝.
- [ ] Step 2~4: 실패 → 수치 조정(성장 날수·부품·하루 길이 ±2분, spec 15절 허용 범위) → 통과. 바꾼 수치는 `sim/constants.js`와 spec 7·9·10절에 같이 적는다.
- [ ] Step 5: 커밋 "sim: 자동 플레이로 60분·막다른 길 검증".

### Task 10: 3D — 탐험 구역 둘·간이침대·충돌 (줄기 B)

**Files:** Create `zone-collapsed.js`, `zone-storage.js`, `check-zones.mjs`; Modify `chapter3-scene.js`(충돌 상자·방호복), `props.js`(간이침대만)

**Interfaces — Produces:** 각 구역 모듈 `createXxx(scene) → {root, O, points:{key:[x,y,z,'이름']}, interactables, walkable(s):Rect[], blockers:Rect[], arrival:{[from]:{pos,yaw}}, update(dt,time,s,opts), poke}`. 무너진 통로: 원점 (−40,0,12), 작업실 해치(chapter3-scene의 hatch 그대로) ↔ 무너진 통로 ↔ 중앙 통로 입구(hatchB 자리). 정비고 창고: 원점 (−40,0,−40), 기밀문 옆 문으로. 생명 유지실 `blockers`: 발생기·육묘 상자·책상. 간이침대: 작업실 남동쪽 빈 바닥, key `cot`.

- [ ] Step 1: 무너진 통로(무너진 천장 콘크리트·휜 철근·잔해 더미 2(하나는 치워야 통과, 길게 1400ms)·부품 5·기록 2 위치, 손전등 전용 어둠), 정비고 창고(선반·공구·작업 등 꺼짐·설계도 2·부품 7·도강현 기록 3).
- [ ] Step 2: 충돌 — `walkable`에서 `blockers`를 빼는 건 nav(Task 12)가 한다. 여기선 blockers만 낸다.
- [ ] Step 3: `GAME_URL=http://127.0.0.1:5173 node check-zones.mjs` 로 구역마다 4장씩 스크린샷 → 직접 보고 고침(분위기 기준: 지금 통로·동면실 수준 이상, 너무 어두워 아무것도 안 보이는 장면 금지).
- [ ] Step 4: 커밋 "3D: 무너진 통로·정비고 창고·간이침대·충돌 상자".

### Task 11: 화면 — HUD·할 수 있는 일·날짜 카드·정산 (줄기 C)

**Files:** Create `hud-s.js`, `hud-s.css`, `check-hud.mjs`

**Interfaces — Consumes:** State 모양(Task 2), `availableTasks` 결과 모양(Task 8). **Produces:** `createHud() → {update(s, view), tasks.open(list, onPick)/close/isOpen, dayCard(day, dateStr, onDone), settlement(report, onDone), vignette(level 0..1), markerMode: 'always'|'picked'|'off'}`. `view={goalName, goalDist, near, caption, hold}`. 기존 `#hud` 스타일·`theme.css` 유지, 날짜·시각 + 다섯 자원 칸(부족하면 호박색 깜빡임).

- [ ] Step 1: 임시 확인 페이지(스크립트 안에서 내보내기, 파일 남기지 않음)로 각 화면 스크린샷 → 직접 확인.
- [ ] Step 2: 커밋 "화면: 하루 HUD·할 수 있는 일·날짜 카드·정산".

### Task 12: 구역 기준 이동 (줄기 C)

**Files:** Create `nav.js`, `nav.test.js`

**Interfaces — Produces:** `createNav(zones) → {move(p, dx, dz) → {x,z}`(walkable 합집합 − blockers, x·z 따로 미끄러짐), `path(from, to) → waypoint[]`(문 앞 지점 그래프 BFS), `zoneAt(x,z)`, `transition(fromZone, toZone) → arrival`}`. 작업실·온실은 지금 main.js 범위(작업실 x −4~4, z −5.1~5.32 / 온실 통로 x −1~1, z 5.32~9.6, 재배대 −2.72~−4.55 충돌)를 직사각형으로 옮긴다.

- [ ] Step 1: 테스트 — 벽을 넘지 못함, blockers 통과 불가, 작업실→생명 유지실 경로가 해치·통로 문을 거침, 범위 밖 시작점은 가장 가까운 자리로.
- [ ] Step 2~4. Step 5: 커밋 "nav: 구역 기준 이동·경로".

### Task 13: main.js 다시 짜기 (통합, 줄기 F)

**Files:** Modify `main.js`, `world.js`(구역 장면 등록·구역별 표시), `menu.js`(장 선택 → 「새로 시작 / 이어하기」), `meta.js`(업적 새 목록, 글은 s-demo-text.md 11절). 기존 `chapter3.js`는 삭제.

**Interfaces — Consumes:** Task 2~12 전부, `power.js`, `terminal3.js`, `valve.js`, `nutrient.js`, `storm.js`, `timelapse.js`(「몇 시간 보내기」: scale 60, 대상 작물 앞), `menu.js`.

- [ ] Step 1: 프레임: `document.hidden` 또는 모달·메뉴 열림이면 `advance` 안 부름(Review Focus 1). 강제 잠·잠들기 → 정산 화면 → 날짜 카드.
- [ ] Step 2: 조준·행동: 가까운 상호작용 대상 → `act`. 거부 why → EVO 한 줄. 안내 중엔 목표 하나 + 위치 표시.
- [ ] Step 3: 미니게임 연결: 밸브(온실 급수), 양액, 배전반(생명 유지실 선택·평소 재배등/비상등 조절), 단말기(캡슐 기록·이름판·순서표·기밀문), 폭풍.
- [ ] Step 3-1: 귀띔: 진척(행동 성공) 없이 실제 60초면 `availableTasks` 첫 항목을 EVO 한 줄로. 옛 저장 notice 'old'면 타이틀에서 「새 버전입니다. 처음부터 시작합니다」 한 번. 설정에 위치 표시 「항상 / 고른 것만 / 끄기」 추가(meta.settings.marker).
- [ ] Step 4: 산소 70 아래 달리기 막기·시야 어둡게, 허기 이동 ×0.75·길게 누르기 ×1.3.
- [ ] Step 5: `smoke-s.mjs` — 새 게임 → 안내 끝 → 저장 주입으로 5일차·생명 유지실 직전 상태 → 배전반 선택 → 기밀문까지, 콘솔 오류 0. 통과 확인.
- [ ] Step 6: 커밋 "S 데모 통합: 하루 순환 main".

### Task 14: 소리 엔진 (줄기 D)

**Files:** Create `sound/engine.js`, `sound/engine.test.js`(믹스 규칙만 순수 함수로); Modify `audio.js`, `lampaudio.js`, `c2audio.js`, `c3audio.js`, `timelapse.js`(각자 AudioContext 대신 엔진의 버스로 연결)

**Interfaces — Produces:** `engine.bus(name: 'sfx'|'amb'|'music'|'ui'|'evo') → GainNode`, `engine.setVolume(name|'master', v)`, `engine.duck(on, {db:-6, ms:300})`(EVO 말할 때 amb·music), `engine.muffle(on)`(단말기 열림: amb·sfx 저역 통과 800 Hz), `engine.play(buffer|synthFn, {bus, at?:Vector3, gain, pitchVar:.06, gainVar:.1, maxVoices:4, key})`, 마스터 리미터(DynamicsCompressor −3 dB). 순수 함수 `mixRules`: 동시 발음 제한·변주 계산 테스트.

- [ ] Step 1: 테스트(순수 부분) → Step 2: 구현 → Step 3: 기존 모듈 연결 후 게임에서 소리 남(콘솔 오류 0) → Step 4: 설정 화면에 버스별 음량(전체·효과·환경·음악) → 커밋 "소리: 엔진·버스·리미터·더킹".

### Task 15: 위치 소리·구역 잔향·환경음 층·발소리 (줄기 D, 합성 먼저)

**Files:** Create `sound/space.js`(PannerNode HRTF, 벽 너머 저역 통과), `sound/reverb.js`(구역별 합성 임펄스 응답: 작업실 0.6 s, 온실 1.1 s 밝게, 통로 2.4 s 금속성, 동면실 3.0 s 어둡게, 생명 유지실 1.2 s, 탐험 구역 1.8 s; 구역 바뀌면 1초 교차), `sound/ambience.js`(구역별 2~4겹, 밤에 −4 dB, 폭풍 층), `sound/footsteps.js`(재질: grate/concrete/wet/soil, 걷기 0.52 s·달리기 0.34 s 간격, 허기 끌림)

- [ ] Step 1: 합성 버전으로 먼저 전부 동작(녹음 파일은 Task 16 뒤 교체). Step 2: 커밋 "소리: 위치·잔향·환경음·발소리(합성)".

### Task 16: 녹음 소리 고르기 (줄기 D, 사용자 허락 필요)

**Files:** Create `public/sfx/`, `public/sfx/CREDITS.md`, `scripts/sfx-process.sh`, `sound-lab.html`, `sound-lab.js`

- [ ] Step 1: `docs/sound/candidates.md`의 내려받기 목록(파일 이름·출처·크기)을 사용자에게 보이고 허락을 받는다. **허락 전 내려받지 않는다.**
- [ ] Step 2: 내려받아 원본은 `scratchpad`에, `scripts/sfx-process.sh`(ffmpeg: 앞뒤 무음 자르기, 높은 대역 살짝 깎기(9 kHz 위 −4 dB), 금속 음높이 −1~−2 반음, −16 LUFS 맞춤, Ogg Opus 96 kbps 모노)로 처리해 `public/sfx/`에.
- [ ] Step 3: 견본 페이지 — 어두운 통로·작업실을 배경으로, 소리 종류마다 후보 2~3개 버튼, 그 자리 잔향을 입혀 재생, 고른 것 표시 → 결과를 JSON으로 복사. 사용자에게 열어 주고 고르게 한다.
- [ ] Step 4: 고른 것만 남기고 `sound/samples.js` 목록으로 Task 15 합성음 교체. 총 용량 ≤ 8 MB 확인(`du -sh public/sfx`). 커밋 "소리: CC0 녹음(사용자 선택)·처리·출처".

### Task 17: 음악·EVO 소리 (줄기 D)

**Files:** Create `sound/music.js`, `sound/evo.js`

- [ ] 상황 음악: 평소 없음, 짧은 주제(첫 싹·구역 개방·EVO 기억/고백·데모 끝, 8~20초), 긴장 층(폭풍·기동 전류), 정산 마무리 음. 합성(느린 패드 + 낮은 피아노풍 음), 화음은 D단조 중심.
- [ ] EVO: 대사 시작 신호음(짧고 낮게) + 글자 찍힘 데이터 소리(작게), 기억을 끈 뒤 신호음에 잡음.
- [ ] 커밋 "소리: 상황 음악·EVO 신호음".

### Task 18: 소리 검사 (줄기 D)

**Files:** Create `scripts/sound-check.mjs`

- [ ] Playwright로 구역마다 30초 녹음(MediaRecorder로 마스터 버스 캡처) → `scratchpad/sound/zone-*.webm`, ffmpeg `ebur128`으로 통합 크기 −20~−14 LUFS, 최고점 < −1 dBFS, 동시 발음 최대 ≤ 24 확인. 결과 표 출력. 녹음 파일은 사용자에게 들어 보라고 전달.
- [ ] 커밋 "소리: 크기·찢어짐 자동 검사".

### Task 19: 검수 (줄기 G)

- [ ] 독립 검토자(새 하위 에이전트)에게 가지 전체 코드 검토.
- [ ] `smoke.mjs`·`smoke2.mjs`는 S 구조에 맞게 `smoke-s.mjs`로 대체, 옛 장 테스트(game/game2/game3 단계 테스트) 중 안 쓰는 것 정리 — 미니 규칙(valveTick, mix) 테스트는 유지.
- [ ] 화면 검수: 구역마다·주요 화면마다 스크린샷을 직접 보고 지금 데모보다 나빠진 곳이 없는지 확인. 60fps(실제 브라우저 `preview_start`로 측정).
- [ ] QA 사람 흉내 플레이: 위치 표시 '끄기'로 처음부터 끝까지(하위 에이전트, 막힌 곳 기록).

### Task 20: 미리보기 배포

- [ ] `git push -u origin s-demo` → Vercel 미리보기 주소 확인 → 주소에서 새 게임·이어하기·콘솔 오류 0 확인 → 사용자에게 주소 전달. main 병합은 사용자 확인 후.
