# RE:EARTH 소리 후보 목록 (녹음 효과음)

작성 2026-12-18. 기준 문서: `docs/superpowers/specs/2026-12-18-reearth-s-demo-design.md` 12-1절.
**아직 아무것도 내려받지 않았다.** 이 문서는 조사 결과와 후보 목록이고, 실제 내려받기는 제작자 허락 뒤에 한다.

한 줄 기준: **127년 버려진 지하 40미터 벙커에서 혼자 깨어난 사람이 듣는 소리.** 조용하고, 낡고, 가깝고, 무겁다.

---

## 0. 읽는 법

- "확인함" = Freesound 개별 페이지를 열어 라이선스·파일 형식·크기·길이를 직접 확인한 것.
- "미확인" = 검색 목록에서만 본 것. 라이선스는 CC0 필터로 걸렀지만 크기·길이는 내려받기 전에 페이지에서 다시 본다.
  (주의: Freesound 검색 목록의 괄호 숫자는 길이가 아니었다. 예: 목록에 "(5)"로 보인 kyles 407323은 실제 41초·23.1 MB. 그래서 목록 숫자는 문서에 쓰지 않았다.)
- 크기는 **원본 파일** 크기다. 게임에는 필요한 부분만 잘라 Ogg(Opus)로 줄이므로, 실제로 들어가는 용량은 원본의 1~5% 수준이 된다.
- 처리 약어: **고역 깎기**(high-cut, 6~10 kHz 위 줄임), **음높이 내리기**(pitch down, 반음 2~5개), **구역 잔향**(엔진 쪽 잔향으로 공간 입히기), **잡음 정리**(배경 소음 줄이기).

---

## 1. 출처별 라이선스 조사

| 출처 | 라이선스 | 저작자 표시 | 상업 사용 | 원본 파일 재배포 | 웹 게임(브라우저가 파일을 받아 감)에서 쓸 때 | 판정 |
|---|---|---|---|---|---|---|
| **Kenney** (kenney.nl) | CC0 (공공 영역 기증) | 필요 없음 | 됨 | 됨(제한 없음) | 문제 없음 | **1순위** |
| **Freesound** (CC0 표시 파일만) | CC0 1.0 | 필요 없음 | 됨 | 됨 | 문제 없음. 단 파일마다 라이선스가 다르므로 CC0인지 파일 페이지에서 꼭 확인(CC-BY, CC-BY-NC가 섞여 있음) | **1순위** |
| **OpenGameArt** (CC0 표시 묶음만) | 묶음마다 다름 | CC0면 필요 없음 | CC0면 됨 | CC0면 됨 | CC0면 문제 없음. 이번 조사에서 사이트가 자동 접근을 막아(403) 페이지 확인을 못 함 | 보조, 확인 후 사용 |
| **Sonniss GDC 무료 묶음** | Sonniss 자체 라이선스 2.0 (2026-08-27 시행). **CC0 아님** | 필요 없음 | 됨(게임·앱 포함 명시) | **금지**: "효과음을 효과음으로서 다른 사람에게 배포·게시·재허락·공급"할 수 없음. 고친 파일도 여전히 라이선스 대상. AI 학습 사용도 금지 | 게임 안에 넣어 "완성 작품"으로 내는 건 허용. 다만 웹 게임은 Ogg 파일이 그대로 공개 주소로 나가므로, 누군가 파일만 뽑아 갈 수 있다는 위험이 남음. 잘라서 처리·섞은 짧은 조각이면 위험이 낮음 | 조건부. 다른 출처로 안 될 때만 |
| **Pixabay 효과음** | Pixabay Content License | 필요 없음 | 됨 | **금지**(가공 없이 "단독으로" 배포·판매 불가) | Sonniss와 같은 위험. 게다가 남의 녹음을 다시 올린 파일이 섞여 있다는 지적이 있어 출처 신뢰도가 낮음 | 쓰지 않음 |
| **BBC Sound Effects** (RemArc) | 개인·교육·연구용만 | BBC 표시 필요 | **안 됨**(광고·후원 붙은 것도 상업으로 봄) | 안 됨 | 공개 배포 게임은 해당 없음 | **제외** |

정리: 이번 후보는 **Kenney + Freesound CC0**만으로 꾸렸다. Sonniss·Pixabay는 목록에 넣지 않았다.

---

## 2. 종류별 후보

### 2-1. 발소리 (장화 고무창 · 느리고 무게 있음)

**철판 격자**
| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ A | Freesound · IENBA · https://freesound.org/people/IENBA/sounds/834029/ | Footsteps On Metal | CC0 (확인함) | WAV 762 KB, 5.4초, 48 kHz 모노 | 철 구조물 위 발소리 변형 여러 개를 한 걸음씩 미리 잘라 둠(게임용). 음높이 2반음 내리기 + 고역 깎기 + 통로 잔향 |
| B | Freesound · SoftDistortionFX · https://freesound.org/people/SoftDistortionFX/sounds/398937/ | Metal Footsteps | CC0 (확인함) | FLAC 3.5 MB, 1분 31초 | 철 격자 위 딱딱한 밑창. 굽 소리가 날카로운 부분은 버리고 둔한 걸음만 고름 |
| C | Freesound · Oilcan03 · https://freesound.org/people/Oilcan03/sounds/786977/ | Metal Grate Running | CC0 (미확인) | — | 달리기용. 철판 위 달리기 |

**콘크리트**
| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ A | Freesound · conleec · https://freesound.org/people/conleec/sounds/149232/ | FOLEY_Footsteps_Sidewalk_002.wav | CC0 (확인함) | WAV 14.4 MB, 1분 45초 | **딱딱한 고무창 장화**, 가까이서 녹음. 요구와 가장 가깝다. 고역 깎기 + 작업실 잔향 |
| B | Freesound · SoftDistortionFX · https://freesound.org/people/SoftDistortionFX/sounds/465299/ | Concrete Footsteps | CC0 (확인함) | FLAC 4.8 MB, 1분 | 큰 장화로 차고 콘크리트 바닥. 숨소리·차 소리가 섞여 있어 깨끗한 구간만 골라야 함 |
| C | Kenney · Impact Sounds · https://kenney.nl/assets/impact-sounds | `footstep_concrete_000~004.ogg`(알려진 이름, 받은 뒤 확인) | CC0 | 묶음 전체 130개 | 짧고 깔끔해서 바로 쓸 수 있음. 다만 너무 깨끗할 수 있어 음높이 내리기 + 고역 깎기 필수 |

**얕은 물·젖은 바닥**
| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ A | Freesound · patchytherat · https://freesound.org/people/patchytherat/sounds/531566/ | puddle footsteps.wav | CC0 (확인함) | WAV 3.0 MB, 11초 | 웅덩이 걷기. 철벅이 과하지 않은 걸음만 골라 크기 낮춤 |
| B | Freesound · Kodack · https://freesound.org/people/Kodack/sounds/253735/ | Wet Metal Footsteps | CC0 (확인함) | WAV 1.6 MB, 19초 | 젖은 철판 발소리(게임 모드용 녹음). 통로의 물 고인 철판에 딱 맞을 수 있음 |
| C | Freesound · bruno.auzet · https://freesound.org/people/bruno.auzet/sounds/670304/ | steps on wet area.wav | CC0 (미확인) | — | 고무장화로 젖은 땅. 진흙 철벅 느낌이 강하면 탈락 |

**마른 흙길 (온실)**
| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| A | Freesound · goochiano · https://freesound.org/people/goochiano/sounds/632363/ | Better Boots Dirt Path:Driveway.wav | CC0 (확인함) | WAV **138.9 MB**, 8분 25초 | 딱딱한 밑창으로 다진 흙길 걷기·달리기, 속도별. 내용은 제일 맞지만 **너무 큼** |
| B | Freesound · Frigus_XIII · https://freesound.org/people/Frigus_XIII/sounds/456428/ | footsteps on surfaced road in boots | CC0 (미확인) | — | 장화로 포장길. 흙 느낌은 약함 |
| ★ 권장 | **합성 겹치기** | 콘크리트 발소리(위 ★A) + 합성 "모래 사각임" 짧은 잡음 알갱이 | — | — | 큰 파일 없이 흙길 느낌을 냄. 1차는 이 방법, 견본 페이지에서 A와 비교 |

**달리기**: 위 철판 C(Oilcan03), 흙길 A(goochiano)에 달리기가 있다. 나머지 바닥은 걷기 소리를 빠르게 재생·짧게 자르고 크기를 키워 만든다. **허기 상태의 끌리는 걸음**은 걷기 소리 + 짧은 긁힘(아래 금속 긁기·흙 손질 소리 조각)으로 만든다.

**탈락**: unfa "Snow Footsteps"(눈), DaniloSFX "Flip Flop Wet Floor"(슬리퍼, 경쾌함), qubodup "FPS Footsteps Loop"(게임 고리 소리, 리듬이 기계적), OpenGameArt "Footsteps on different surfaces"(CC-BY 3.0이라 표시 의무 있음).

### 2-2. 녹슨 철문·해치

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ 열기 | Freesound · kyles · https://freesound.org/people/kyles/sounds/637583/ | gate big rusty metal door garage open heavy creak rattle.flac | CC0 (확인함) | FLAC 555 KB, 6.3초 | 큰 녹슨 철문을 무겁게 여는 끼익과 덜컹. "힘으로 여는 저항"에 맞음. 음높이 1~2반음 내리기 |
| ★ 닫기 | Freesound · kyles · https://freesound.org/people/kyles/sounds/406197/ | door metal big heavy close kinda slam thud echo offmic.wav | CC0 (확인함) | WAV 425 KB, 3초 | 큰 철문 닫힘, 둔한 쿵 + 울림(멀리서 녹음). 긴 금속 울림은 구역 잔향으로 늘림 |
| ★ 해치 | Freesound · kyles · https://freesound.org/people/kyles/sounds/407323/ | metal heavy dungeon heavy metal prison door unlatch open close thud rattle and hatch open close slide squeak ….wav | CC0 (확인함) | WAV **23.1 MB**, 41초, 96 kHz | 무거운 감옥 철문 걸쇠 풀기·열기·닫기·해치 미닫이까지 한 파일. 쓸 조각이 많음. 배경에 부엌 소리가 있어 잡음 정리 필요 |
| B | Freesound · qubodup · https://freesound.org/people/qubodup/sounds/218888/ | Door Smash 3 | CC0 (미확인) | — | 아주 무거운 문이 저절로 닫히는 소리(대학 건물) |
| C | Freesound · laserlife · https://freesound.org/people/laserlife/sounds/385988/ | Door Slamming | CC0 (미확인) | — | 큰 복도에서 무거운 철문 닫힘, 공간 울림 포함. 통로 문에 좋음 |
| D | Freesound · gokalp_gonen · https://freesound.org/people/gokalp_gonen/sounds/640564/ | Water_Tank_…Large_Rusty_Metallic_Open_Close_v2.wav | CC0 (미확인) | — | 큰 녹슨 물탱크 뚜껑 여닫기. 해치 뚜껑 후보 |

**탈락**: qubodup "Creepy Door …" 시리즈(공포 게임식, 나무 집 문), MalikArsYasakani "Metal Door Open and Close"(전자레인지 문, 얇음), Yin_Yang_Jake007 "Metal Door.mp3"(가볍게 삐걱), AudioPapkin "Closing large metal door"(설명이 "영화식 충격"이라 과장 위험, 견본 비교용으로만), unfa "Rusty Metal Creaking"(실은 드럼 의자).

### 2-3. 미닫이 철문

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ A | Freesound · wlabarron · https://freesound.org/people/wlabarron/sounds/509114/ | Door sliding along a metal track | CC0 (확인함) | WAV 1.6 MB, 12초 | 오래된 문이 쇠 레일 위로 밀림, 레일 딸각과 끝의 부드러운 쿵. 음높이 내리기 + 저항감을 위해 느리게(0.8배) |
| B | Freesound · kyles · https://freesound.org/people/kyles/sounds/451223/ | sliding metal door on floor freezer open and close | CC0 (미확인) | — | 바닥에 닿는 금속 미닫이(냉동고). 짧고 무거움 |
| C | Freesound · humi74 · https://freesound.org/people/humi74/sounds/432268/ | opening and sliding metal grid gate with key .wav | CC0 (미확인) | — | 쇠창살 미닫이 문. 창고 철망 문에 쓸 수 있음 |

**탈락**: vestibule-door "… futuristic slide door"(미래식, 삑 소리), TheBuilder15 "Open/Close Sliding Door2"(매끄러움), LampEight 엘리베이터 문(현대식).

### 2-4. 금속 (두껍고 오래된 강철)

| 용도 | 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|---|
| 무거운 충격 | ★ | Kenney · Impact Sounds · https://kenney.nl/assets/impact-sounds | `impactMetal_heavy_*`, `impactPlate_heavy_*`(알려진 이름, 받은 뒤 확인) | CC0 | 묶음 | 짧고 다루기 쉬움. 음높이 3~4반음 내리기 + 고역 깎기로 "두꺼운 강철"로 |
| 무거운 충격 | B | Freesound · qubodup · https://freesound.org/people/qubodup/sounds/812592/ | Clang | CC0 (미확인) | — | 보일러 문 닫힘에서 뗀 쇳소리. 두꺼운 주철 느낌 |
| 무거운 충격 | C | Freesound · mickyman5000 · https://freesound.org/people/mickyman5000/sounds/340598/ | Metallic_Slamming_Heavy_Many.wav | CC0 (미확인) | — | 무거운 금속 쾅 여러 개 |
| 배관 두드림 | ★ | Freesound · kyles · https://freesound.org/people/kyles/sounds/455808/ | metal pipe or sign sheet hit thud soft resonate.flac | CC0 (확인함) | FLAC 2.0 MB, 40초 | 부드럽게 울리는 둔한 쿵. "먼 금속 신음"·배관 두드림 둘 다 됨. 저역만 남기면 벽 너머 소리 |
| 배관 두드림 | B | Freesound · Joao_Janz · https://freesound.org/people/Joao_Janz/sounds/478679/ | Metal Pipe Hit 1_5 | CC0 (미확인) | — | 96 kHz 녹음이라 음높이를 내려도 깨끗함 |
| 작은 잔해 | ★ | Kenney · Impact Sounds | `impactMetal_light_*`, `impactMining_*`(받은 뒤 확인) | CC0 | 묶음 | 작은 쇠붙이·돌 조각. 음높이 조금 내리기 |
| 작은 잔해 | B | Freesound · loganzsound · https://freesound.org/people/loganzsound/sounds/874699/ | Metal Trash Hit | CC0 (미확인) | — | 콘크리트 바닥 위 쇠 쓰레기를 밟음. 잡음 정리됨 |
| 녹 긁기 | ★ | Freesound · qubodup · https://freesound.org/people/qubodup/sounds/743250/ | Rusty Grind Sound | CC0 (확인함) | FLAC 15 KB, 0.25초 | 녹슨 주철 갈리는 짧은 소리. 반복·변형으로 끌림 소리에도 씀 |
| 녹 긁기 | B | Freesound · nellylongarms · https://freesound.org/people/nellylongarms/sounds/627523/ | metal_polyhedron_scrape.wav | CC0 (미확인) | — | 녹슨 금속 조형물 표면 긁기 |
| 녹 긁기 | C | Freesound · mmmtoop · https://freesound.org/people/mmmtoop/sounds/674024/ | …inside_car_scrape.wav | CC0 (미확인) | — | 녹슨 옛 차 계기판 긁기, 이미 저역 통과 처리됨 |

**탈락**: martian "Foley bullet hit metal pipe"(총알), dersinnsspace "Tube hit 08, high+ringing"(높고 쨍함), esmayorga "Impactos de Ultratumba"(공포식), AardsReal "2 Heavy Metal Clangs"(유료 묶음 맛보기, 영화식), Bibow "hollow pipe … 400Hz High-Pass"(알루미늄, 가벼움), Kenney "Sci-fi Sounds"(밝은 SF).

### 2-5. 물

| 용도 | 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|---|
| 응축수 한 방울 | ★ | Freesound · Lunardrive · https://freesound.org/people/Lunardrive/sounds/22438/ | Drip.wav | CC0 (확인함) | WAV 405 KB, 2.2초 | 한 방울 + 옅은 잔향. 3D 위치 소리로 놓고 높이·간격을 조금씩 바꿈 |
| 응축수 한 방울 | B | Freesound · banasz · https://freesound.org/people/banasz/sounds/583804/ | water drops in cave.wav | CC0 (확인함) | WAV 3.9 MB, 23초 | 동굴 잔향 속 물방울. 큰 방(동면실) 느낌. 방울만 잘라 씀 |
| 응축수 한 방울 | C | Freesound · LilMati · https://freesound.org/people/LilMati/sounds/348022/ | Water Drop 01 | CC0 (미확인) | — | 마른 한 방울. 잔향은 엔진에서 |
| 배관 꾸르륵 | ★ | Freesound · kyles · https://freesound.org/people/kyles/sounds/454291/ | water run through water pipe basement clean hiss and gurgle2 long.flac | CC0 (확인함) | FLAC 13.0 MB, 1분 8초 | **지하실 배관** 속 물 흐름과 꾸르륵. 벽 너머(저역만) 처리하면 딱 맞음 |
| 배관 꾸르륵 | B | Freesound · titi2 · https://freesound.org/people/titi2/sounds/564426/ | 210228_0028_water_pipe.wav | CC0 (미확인) | — | 배관 속 꾸르륵 |
| 조심히 붓기 | ★ | Freesound · Melon11 · https://freesound.org/people/Melon11/sounds/810382/ | Watering Can in a Potted Plant | CC0 (확인함) | M4A 423 KB, 24.6초 | "화분에 조심스럽게 물 주기". 귀한 물을 아껴 붓는 느낌에 가장 가까움 |
| 조심히 붓기 | B | Freesound · Iamgiorgio · https://freesound.org/people/Iamgiorgio/sounds/371712/ | F1_watering.mp3 | CC0 (미확인) | — | 화분 물 주기 |
| 밸브·물 쏟아짐 | ★ | **합성** + Freesound · JazzyBay · https://freesound.org/people/JazzyBay/sounds/435052/ | Hose Sounds.mp3 (밸브 삐걱 부분만) | CC0 (미확인) | — | 밸브 손잡이 삐걱은 녹음, 물 쏟아짐은 걸러진 잡음 합성(관 속 쉭 소리가 콸콸보다 맞음) |
| 밸브 | B | Freesound · CHallSmith · https://freesound.org/people/CHallSmith/sounds/870874/ | Shower Valves Squeak | CC0 (미확인) | — | 큰 밸브 돌릴 때 삐걱, 물은 조금 |

**탈락**: pimstoltz "Rotary sprinkler", elittle13 호스 물 주기(시원한 콸콸), METKIR "drops in a cave"(잡음으로 만든 가짜 물방울), Klangkobold "Water Cave"(인공), Sclolex(과하게 가공), himura.kazuto 변기.

### 2-6. 흙 (마르고 굳은 흙, 손으로)

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ 손으로 파기 | Freesound · SpliceSound · https://freesound.org/people/SpliceSound/sounds/260130/ | Hand digging dirt, leaves crunch.wav | CC0 (확인함) | WAV 3.7 MB, 26초 | **손으로** 빽빽한 흙 파기. 낙엽 바스락 부분은 빼고 흙만 씀 |
| ★ 흙 부서짐·쓸기 | Freesound · NeoSpica · https://freesound.org/people/NeoSpica/sounds/426175/ | Soil Brush | CC0 (확인함) | WAV 12.8 MB, 23초 | 손으로 땅을 쓸기(가까이). 굳은 흙 부서지는 가까운 소리에 씀 |
| B | Freesound · ernstBWP · https://freesound.org/people/ernstBWP/sounds/568846/ | SHOVELING.WAV | CC0 (확인함) | WAV 5.7 MB, 20.5초 | **아주 마른 흙**에 구멍 파기. 삽이라 금속 소리를 잘라 내고 흙 부서짐만 |
| C | Freesound · dhallcomposer · https://freesound.org/people/dhallcomposer/sounds/696531/ | Digging Into Soft Soil with Small Trowell.wav | CC0 (미확인) | — | 화분 흙에 모종삽. 작은 구멍 파기(씨앗 심기)에 맞음. 너무 부드러우면 탈락 |

**탈락**: TRP 삽 시리즈(정원 삽질), kyles 451001(목소리 섞임), dr19 "Shovel_dirt"(풀·뿌리 뜯김), JeffPearson(저품질, 진흙).
**합성 권장 보조**: "흙이 갈라짐"(식물 싹 틀 때)은 아주 짧은 잡음 알갱이 합성이 더 따뜻하고 깔끔하다.

### 2-7. 유리 (두꺼운 온실 유리)

| 용도 | 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|---|
| 두꺼운 유리 만짐 | ★ | Freesound · pepotx · https://freesound.org/people/pepotx/sounds/511480/ | Rubber scrub over glass surface - THICK GLASS.aif | CC0 (확인함) | AIFF 8.7 MB, 1분 33초 | **두꺼운 유리** 위 고무장갑 문지름. 장갑 낀 손으로 유리 닦기·만지기 |
| 두꺼운 유리 두드림 | B | Freesound · bpwebster · https://freesound.org/people/bpwebster/sounds/658607/ | Tapping on window - 3 types.WAV | CC0 (미확인) | — | 안에서 창 두드리기, 유리 3종 |
| 모래가 유리에 | ★ | **합성** | — | — | — | 걸러진 잡음 알갱이를 바람 세기에 따라 뿌림. 녹음보다 폭풍 강도 조절이 쉬움 |
| 모래가 유리에 | B | Freesound · martinimeniscus · https://freesound.org/people/martinimeniscus/sounds/199395/ | sand slide on glass FF676.aif | CC0 (미확인) | — | 유리 위로 모래 미끄러짐. 합성의 질감 참고·겹치기용 |
| 바람에 떠는 유리 | ★ | Freesound · risto_alcinov · https://freesound.org/people/risto_alcinov/sounds/371256/ | Residential staircase window rattle.wav | CC0 (미확인) | — | 계단 창 떨림. 짧아서 고리로 씀, 음높이 내리기 |
| 바람에 떠는 유리 | C | Freesound · kyles · https://freesound.org/people/kyles/sounds/637990/ | wind gusty through quiet studio … rattle metal window frame ….flac | CC0 (확인함) | FLAC **40.4 MB**, 3분 47초 | 돌풍에 **금속 창틀** 덜컹. 내용은 좋지만 큼 |

**탈락**: 와인잔·병 깨지는 소리 전부, FOSSarts "knocking over … glass bottles"(병, 쨍그랑), vmgraw "Knocking on Glass Jar"(유리병, 높음), Kenney `impactGlass_*`(맑은 쨍).

### 2-8. 스위치·차단기·레버

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ 차단기 | Freesound · sribubba · https://freesound.org/people/sribubba/sounds/130152/ | Circuit Breaker 1 SP.wav | CC0 (확인함) | WAV 51 KB, 0.54초 | 실제 차단기 철컥. 가정용이라 가벼우니 음높이 3반음 내리기 + 저역 쿵 합성을 겹침 |
| 차단기 | B | Freesound · sribubba · https://freesound.org/people/sribubba/sounds/130154/ | Circuit Breaker 3 DP.wav | CC0 (미확인) | — | 2극 차단기, 더 두꺼움 |
| 차단기 | C | Freesound · clgood · https://freesound.org/people/clgood/sounds/454590/ | Circuit Breaker handling noise mechanical rattle.wav | CC0 (미확인) | — | 차단기 만지는 덜그럭(손에 쥐고). 배전반 열 때 |
| ★ 레버 | Freesound · timgormly · https://freesound.org/people/timgormly/sounds/151271/ | Metal Lever 1.aif | CC0 (확인함) | AIFF 162 KB, 0.6초 | 중간 크기 금속 레버 젖히기. 앞에 저항(녹 긁기 조각)을 붙여 "손잡이 저항 뒤 철컥" |
| 레버 | B | Freesound · SoundsofTheMachine · https://freesound.org/people/SoundsofTheMachine/sounds/843093/ | Steel Levers and Cranks Steampunk/Dieselpunk | CC0 (미확인) | — | 크기별 강철 레버·크랭크 모음. 밸브 손잡이에도 씀 |
| 레버 | C | Freesound · BMacZero · https://freesound.org/people/BMacZero/sounds/94121/ | Mechanical2.wav | CC0 (미확인) | — | 레버 당길 때 가벼운 기계 긁힘 |

**탈락**: EchoCinematics "Kill Switch (Large Breaker Switch)"(작성자가 "인공으로 만든" 소리라고 밝힘, 영화식 위험), spanrucker 토스터 레버, Sound45EVEM 의자 레버, sprinkleCipher 장난감 타자기, Kenney "Interface Sounds"·"UI Audio"(버튼 클릭).
**전기 들어올 때 낮은 웅**은 합성(아래 2-12).

### 2-9. 천·장갑

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ 장갑 | Freesound · pawsound · https://freesound.org/people/pawsound/sounds/154872/ | work gloves cloth.wav | CC0 (확인함) | WAV **30.6 MB**, 56초 | **작업 장갑** 비비기. 요구와 정확히 맞음. 짧게 여러 조각으로 잘라 씀 |
| 장갑 | B | Freesound · Err0rC0de · https://freesound.org/people/Err0rC0de/sounds/704770/ | Leather Gloves Clench Fist | CC0 (미확인) | — | 가죽 장갑 주먹 쥐기. 무언가 쥘 때 |
| ★ 천 | Freesound · LordForklift · https://freesound.org/people/LordForklift/sounds/448391/ | Cloth Rubbing | CC0 (미확인) | — | 몰스킨 군용 재킷 가까이 비비기. 두꺼운 작업복 느낌 |
| 천 | B | Freesound · IENBA · https://freesound.org/people/IENBA/sounds/850705/ | Soft Fabric Rustle | CC0 (미확인) | — | 조용한 천 만짐 |
| 천 | C | Kenney · RPG Audio · https://kenney.nl/assets/rpg-audio | `cloth1~4.ogg`, `handleSmallLeather.ogg`(알려진 이름, 받은 뒤 확인) | CC0 | 묶음 50개 | 짧고 바로 씀. 걷기 때 옷 스침 층으로 |

**탈락**: 라텍스·일회용·비닐 장갑 전부(의료용, 찍찍 소리), 권투 장갑, NachtmahrTV 비옷 지퍼(나일론 바스락이 큼), xkeril 달리기 옷 소리(청바지·후드).

### 2-10. 잔해 치우기

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ 콘크리트 덩어리 | Freesound · loganzsound · https://freesound.org/people/loganzsound/sounds/843339/ | Concrete Breaks Several Denoised | CC0 (확인함) | WAV 2.2 MB, 8.8초 | 콘크리트 조각을 1.2 m 높이에서 떨어뜨림, 잡음 정리됨. 음높이 조금 내리기 + 통로 잔향 |
| 콘크리트 덩어리 | B | Kenney · Impact Sounds | `impactMining_*`(받은 뒤 확인) | CC0 | 묶음 | 돌 부딪힘. 작은 조각 겹치기용 |
| ★ 철판 끌기 | Freesound · kyles · https://freesound.org/people/kyles/sounds/453366/ | sheet metal pieces drag on workshop floor various2.flac | CC0 (확인함) | FLAC 4.2 MB, 47초 | **작업장 바닥에서 철판 조각 끌기.** 그대로 맞음 |
| 철판 끌기 | B | Freesound · bsumusictech · https://freesound.org/people/bsumusictech/sounds/62332/ | Sheet metal shake and drag.wav | CC0 (미확인) | — | 금속판 흔들고 끌기. 흔들 때 "와블" 소리가 얇으면 끌기만 |

**탈락**: kyles 451369(철거 현장, 중장비·군중), lordvanye 쿠키 판(얇은 양철), aleksiflam(포크로 긁음).

### 2-11. 종이

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ 장 넘김 | Freesound · xkeril · https://freesound.org/people/xkeril/sounds/856497/ | Turning page (heavy paper) | CC0 (확인함) | WAV 299 KB, 3.2초 | 두꺼운 종이 넘김. 오래된 기록 단말기 옆 클립보드에 맞음 |
| 장 넘김·낡은 종이 | B | Freesound · kyles · https://freesound.org/people/kyles/sounds/450803/ | paper sheets flip through turn page nice various.wav | CC0 (미확인) | — | 여러 장 넘기기·뒤적이기. 바삭한 조각만 골라 "낡은 종이" |
| 클립보드 | C | Freesound · cambrianman · https://freesound.org/people/cambrianman/sounds/418331/ | clipboard slaps | CC0 (미확인) | — | 클립보드 내려놓기·툭. 고역 깎기 |
| 종이 | D | Kenney · RPG Audio | `bookFlip1~3.ogg`, `bookClose.ogg`(받은 뒤 확인) | CC0 | 묶음 | 짧고 바로 씀 |

**탈락**: bbrocer·KaosMakinesi(신문·잡지, 얇고 매끈), mickdow "Paper Flutter"(바람에 날림).

### 2-12. 그 밖에 (전기)

| 후보 | 출처 · 주소 | 파일 | 라이선스 | 크기·길이 | 맞는 이유 / 처리 |
|---|---|---|---|---|---|
| ★ 오래된 안정기 웅웅 | **합성** | — | — | — | 60 Hz(또는 50 Hz)와 배음 몇 개 + 아주 옅은 잡음, 세기를 천천히 흔듦. 고리로 끝없이 돌리기 쉽고 용량 0 |
| 웅웅(참고·겹치기) | B | Freesound · kyles · https://freesound.org/people/kyles/sounds/453445/ | hum electric transformer in large room2.flac | CC0 (미확인) | — | **큰 방**의 변압기 웅웅. 생명 유지실 층으로 |
| ★ 형광등 깜박임 틱 | Freesound · kentspublicdomain · https://freesound.org/people/kentspublicdomain/sounds/777053/ | Flickering Fluorescent Light with Background Hum (Seamless Loop, 44100 Hz Mono) | CC0 (확인함) | WAV 775 KB, 9초 | 깜박임 + 웅웅, **이미 끊김 없는 고리**. 깜박임 틱만 따로 잘라 3D 소리로도 씀 |
| 형광등 켜짐 | C | Freesound · ImpendingOfficial · https://freesound.org/people/ImpendingOfficial/sounds/531063/ | FluorescentLight.m4a | CC0 (미확인) | — | "오래된 형광등"이 켜지고 웅웅. 재배등 켤 때 |

**탈락**: chungus43A "BPSN electrical hum"(지하철 인버터 합성), bassimat "Electric Arcs…GLORB"(생성 SF), Garuda1982 전자기 잡음(너무 디지털).

---

## 3. 녹음 대신 합성으로 할 것

| 종류 | 이유 |
|---|---|
| 전기 웅웅(안정기·변압기·재배등), 전기 들어올 때 낮은 웅 | 끝없이 도는 고리, 전력량에 따라 세기·높이를 바꿔야 함. 합성이 더 맞고 용량 0 |
| 모래가 유리에 부딪힘 | 폭풍 세기에 맞춰 밀도를 실시간으로 바꿔야 함 |
| 바람이 덕트를 지나는 소리, 바닥 웅웅거림, 먼 금속 신음 | 환경음 층. 설계서대로 합성(먼 금속 신음은 위 배관 두드림 녹음을 저역만 남겨 섞어도 됨) |
| 밸브 열 때 물 쏟아짐 | 관 속 쉭~ 흐름은 걸러진 잡음으로 충분. 녹음 "콸콸"은 오히려 분위기를 깸 |
| 흙이 갈라짐(싹 틀 때), 잎 스침 | 식물 소리는 "아주 작고 따뜻하게". 짧은 알갱이 합성이 조절하기 쉬움 |
| 흙길 발소리의 사각임 층 | 큰 파일(138.9 MB) 대신 콘크리트 발소리 + 합성 사각임 |
| 기계(발생기·응축수 장치·환풍기) | 설계서에 이미 합성으로 정함 |

---

## 4. 추천 목록 (종류마다 1개)

| # | 종류 | 고른 것 | 원본 크기 |
|---|---|---|---|
| 1 | 발소리 · 철판 격자 | IENBA · Footsteps On Metal (834029) | 762 KB |
| 2 | 발소리 · 콘크리트 | conleec · FOLEY_Footsteps_Sidewalk_002 (149232) | 14.4 MB |
| 3 | 발소리 · 얕은 물 | patchytherat · puddle footsteps (531566) | 3.0 MB |
| 4 | 발소리 · 흙길 | 합성 + 2번 재가공 (받을 것 없음) | 0 |
| 5 | 철문 열기 | kyles · gate big rusty metal door … (637583) | 555 KB |
| 6 | 철문 닫기 | kyles · door metal big heavy close … (406197) | 425 KB |
| 7 | 해치 | kyles · metal heavy dungeon … hatch … (407323) | 23.1 MB |
| 8 | 미닫이 철문 | wlabarron · Door sliding along a metal track (509114) | 1.6 MB |
| 9 | 금속 충격·작은 잔해·흙 부딪힘·콘크리트 발소리 예비 | Kenney · Impact Sounds 묶음 | 약 2 MB(추정, 받기 전 확인) |
| 10 | 배관 두드림 | kyles · metal pipe or sign sheet hit … (455808) | 2.0 MB |
| 11 | 녹 긁기 | qubodup · Rusty Grind Sound (743250) | 15 KB |
| 12 | 응축수 방울 | Lunardrive · Drip.wav (22438) | 405 KB |
| 13 | 배관 꾸르륵 | kyles · water run through water pipe basement … (454291) | 13.0 MB |
| 14 | 물 붓기 | Melon11 · Watering Can in a Potted Plant (810382) | 423 KB |
| 15 | 밸브 물 | 합성 (받을 것 없음) | 0 |
| 16 | 흙 파기 | SpliceSound · Hand digging dirt (260130) | 3.7 MB |
| 17 | 흙 부서짐 | NeoSpica · Soil Brush (426175) | 12.8 MB |
| 18 | 두꺼운 유리 | pepotx · Rubber scrub over glass - THICK GLASS (511480) | 8.7 MB |
| 19 | 모래·바람 유리 | 합성 (받을 것 없음) | 0 |
| 20 | 차단기 | sribubba · Circuit Breaker 1 SP (130152) | 51 KB |
| 21 | 레버 | timgormly · Metal Lever 1 (151271) | 162 KB |
| 22 | 장갑 | pawsound · work gloves cloth (154872) | 30.6 MB |
| 23 | 천·옷 스침·종이 예비 | Kenney · RPG Audio 묶음 | 약 1 MB(추정, 받기 전 확인) |
| 24 | 콘크리트 덩어리 | loganzsound · Concrete Breaks Several Denoised (843339) | 2.2 MB |
| 25 | 철판 끌기 | kyles · sheet metal pieces drag on workshop floor (453366) | 4.2 MB |
| 26 | 장 넘김 | xkeril · Turning page (heavy paper) (856497) | 299 KB |
| 27 | 형광등 깜박임 | kentspublicdomain · Flickering Fluorescent Light … Loop (777053) | 775 KB |
| 28 | 전기 웅웅 | 합성 (받을 것 없음) | 0 |

**원본 내려받기 합계: 약 128 MB** (Freesound 원본 약 125 MB + Kenney 두 묶음 약 3 MB).
큰 것 다섯 개(장갑 30.6 · 해치 23.1 · 콘크리트 발소리 14.4 · 꾸르륵 13.0 · 흙 부서짐 12.8 MB)가 94 MB를 차지한다. 원본은 작업용으로만 두고 저장소에 넣지 않는다(`.gitignore` 대상 폴더 권장).
**게임에 들어갈 용량 예상: 약 1.5~3 MB** (필요한 조각만 잘라 Opus 64~96 kbps, 모노). 설계서의 8 MB 한도 안이다.

용량을 줄이고 싶으면: 장갑은 Err0rC0de 704770(미확인, 짧을 것), 해치는 kyles 637583/406197로 대신하고 해치 미닫이만 합성 → 약 55 MB 줄어듦.

---

## 5. 라이선스 위험

1. **Freesound는 파일마다 라이선스가 다르다.** 위 목록은 CC0 필터로 걸렀고, "확인함" 표시는 페이지에서 CC0를 직접 봤다. "미확인" 항목은 내려받기 직전에 페이지에서 CC0인지 다시 본다. CC-BY·CC-BY-NC면 쓰지 않는다.
2. **CC0 파일에 남의 소리가 섞였을 가능성.** CC0는 올린 사람이 권리를 가졌다는 전제다. 유료 묶음 맛보기(AardsReal 등)나 "다른 사이트 묶음과 같다"는 말이 있는 묶음(OpenGameArt rubberduck "100 CC0 metal and wood SFX")은 피했다. 직접 녹음했다고 밝힌 파일(장비·장소가 적힌 것) 위주로 골랐다.
3. **녹음 속 배경 소리.** kyles 407323에는 숙소 부엌 소리, SoftDistortionFX 465299에는 차 소리가 있다. 사람 말소리가 들리는 구간은 쓰지 않는다(누군가의 목소리가 담길 수 있음).
4. **Sonniss·Pixabay를 쓰게 될 경우**: 둘 다 "원본을 효과음으로서 배포" 금지다. 웹 게임은 소리 파일이 공개 주소로 브라우저에 내려가므로, 누구나 파일을 받아 갈 수 있다. 짧게 자르고 처리·섞은 조각이면 "완성 작품의 일부"로 볼 여지가 크지만, 원본 그대로에 가까운 파일은 위험하다. 이번 추천에는 넣지 않았다. Sonniss는 AI 학습 사용도 금지한다.
5. **BBC는 상업·공개 배포 불가**라 제외.
6. **Kenney 파일 이름**은 알려진 이름을 적었고 묶음 페이지에는 목록이 나오지 않는다. 받은 뒤 실제 이름으로 고친다. 라이선스(CC0)는 페이지에서 확인했다.
7. **OpenGameArt**는 이번에 자동 접근이 막혀 페이지를 확인하지 못했다. 쓰려면 사람이 직접 라이선스를 확인한다.
8. CC0라 표시 의무는 없지만, 설계서대로 `public/sfx/CREDITS.md`에 출처·작성자·주소·라이선스를 남긴다(나중에 문제가 생겼을 때 추적용).

---

## 6. 내려받기 허락용 목록 (제작자에게 보여 줄 형식)

> Freesound 원본 파일은 **로그인해야** 받을 수 있다. 만드는 쪽은 비밀번호를 넣지 않으므로, 제작자가 직접 로그인해서 받거나(아래 주소 순서대로), 로그인된 브라우저에서 받기를 허락해 준다. Kenney는 로그인 없이 받는다.
> 견본 페이지에서 먼저 들어 보기만 할 거라면, Freesound의 미리듣기 파일(로그인 없이 받는 낮은 음질 mp3/ogg, 파일당 수십~수백 KB)로 비교하고, 고른 것만 원본을 받는 방법도 있다.

```
번호  저장할 파일 이름                                  출처 주소                                                        원본 크기
01   fs_834029_IENBA_footsteps-on-metal.wav            https://freesound.org/people/IENBA/sounds/834029/               762 KB
02   fs_149232_conleec_footsteps-sidewalk-002.wav      https://freesound.org/people/conleec/sounds/149232/             14.4 MB
03   fs_531566_patchytherat_puddle-footsteps.wav       https://freesound.org/people/patchytherat/sounds/531566/        3.0 MB
04   fs_637583_kyles_rusty-metal-door-open.flac        https://freesound.org/people/kyles/sounds/637583/               555 KB
05   fs_406197_kyles_metal-door-heavy-close.wav        https://freesound.org/people/kyles/sounds/406197/               425 KB
06   fs_407323_kyles_prison-door-hatch.wav             https://freesound.org/people/kyles/sounds/407323/               23.1 MB
07   fs_509114_wlabarron_door-sliding-metal-track.wav  https://freesound.org/people/wlabarron/sounds/509114/           1.6 MB
08   fs_455808_kyles_metal-pipe-hit-thud.flac          https://freesound.org/people/kyles/sounds/455808/               2.0 MB
09   fs_743250_qubodup_rusty-grind.flac                https://freesound.org/people/qubodup/sounds/743250/             15 KB
10   fs_22438_Lunardrive_drip.wav                      https://freesound.org/people/Lunardrive/sounds/22438/           405 KB
11   fs_454291_kyles_basement-pipe-gurgle.flac         https://freesound.org/people/kyles/sounds/454291/               13.0 MB
12   fs_810382_Melon11_watering-can-potted-plant.m4a   https://freesound.org/people/Melon11/sounds/810382/             423 KB
13   fs_260130_SpliceSound_hand-digging-dirt.wav       https://freesound.org/people/SpliceSound/sounds/260130/         3.7 MB
14   fs_426175_NeoSpica_soil-brush.wav                 https://freesound.org/people/NeoSpica/sounds/426175/            12.8 MB
15   fs_511480_pepotx_rubber-scrub-thick-glass.aiff    https://freesound.org/people/pepotx/sounds/511480/              8.7 MB
16   fs_130152_sribubba_circuit-breaker-1sp.wav        https://freesound.org/people/sribubba/sounds/130152/            51 KB
17   fs_151271_timgormly_metal-lever-1.aiff            https://freesound.org/people/timgormly/sounds/151271/           162 KB
18   fs_154872_pawsound_work-gloves-cloth.wav          https://freesound.org/people/pawsound/sounds/154872/            30.6 MB
19   fs_843339_loganzsound_concrete-breaks.wav         https://freesound.org/people/loganzsound/sounds/843339/         2.2 MB
20   fs_453366_kyles_sheet-metal-drag.flac             https://freesound.org/people/kyles/sounds/453366/               4.2 MB
21   fs_856497_xkeril_turning-page-heavy.wav           https://freesound.org/people/xkeril/sounds/856497/              299 KB
22   fs_777053_kentspublicdomain_fluorescent-loop.wav  https://freesound.org/people/kentspublicdomain/sounds/777053/   775 KB
23   kenney_impact-sounds.zip                          https://kenney.nl/assets/impact-sounds                          약 2 MB (받기 전 확인)
24   kenney_rpg-audio.zip                              https://kenney.nl/assets/rpg-audio                              약 1 MB (받기 전 확인)
                                                                                                         합계 약 128 MB
```

모두 CC0 (1~22는 Freesound 페이지에서 직접 확인, 23·24는 Kenney 페이지에서 확인).
받을 곳 제안: 작업용 원본 `assets-src/sfx/`(저장소에 올리지 않음) → 자르고 줄인 결과만 `public/sfx/`.
