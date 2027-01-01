# 미노스의 미궁 · The Labyrinth of Minos

© 2026 [AIB Inc.](https://www.aib.vote) · [GNU GPL v3](LICENSE) (GPL-3.0-only)

이 작품은 고대 그리스의 미궁 설화를 바탕으로 새로 만든 1인칭 게임입니다. 신전 구조, 황소와 태양 장식, 토기, 식생, 거미줄, 광물과 조명, 균열, 지도, 분필 자국, 도구와 사용자 인터페이스는 이 프로젝트를 위해 제작했습니다. 도구 아이콘은 `tools/inventory.py`에서 만든 Blender 모델을 렌더링했습니다. 게임 화면으로 만든 포스터와 영상에도 같은 자산을 사용합니다. 아래 항목에는 각각의 라이선스가 적용됩니다.

## 렌더링과 글꼴

- [Three.js](https://threejs.org/) © 2010–2026 three.js authors. [MIT](LICENSES/Three-MIT.txt)
- [Noto CJK](https://github.com/notofonts/noto-cjk) Korean. Sans Regular © 2014–2021 Adobe. Serif Bold © 2017–2024 Adobe. 게임에 쓰는 문자만 선별해 WOFF2로 변환했습니다. [SIL Open Font License 1.1](LICENSES/Noto-OFL.txt)
- Wonderworks 공용 모듈과 테스트 도구는 © 2026 AIB Inc., GPL-3.0-only입니다.

## 석재 및 원경

[Poly Haven의 CC0 자산](https://polyhaven.com/license)에서 가져왔습니다. 색상, 표면 법선, 음영, 거칠기와 높이 정보를 웹용으로 변환했고, 햇빛이 드는 계단 너머로 보이는 원경은 HDR 환경을 압축해 사용합니다. 확인일은 2026년 12월 31일입니다.

| 출처 | 제작자 | 사용한 부분 |
| --- | --- | --- |
| [Sandstone Blocks 05](https://polyhaven.com/a/sandstone_blocks_05) | Rob Tuytel | 벽과 천장 |
| [Cobblestone Floor 03](https://polyhaven.com/a/cobblestone_floor_03) | Rob Tuytel | 젖은 바닥 |
| [Rock Boulder Dry](https://polyhaven.com/a/rock_boulder_dry) | Dimitrios Savva, Rico Cilliers | 기둥, 장식과 잔해 |
| [Mossy Rock](https://polyhaven.com/a/mossy_rock) | Rob Tuytel | 이끼와 지의류, Wonderworks Mountain Fog에서 변환한 색상 맵 |
| [Cape Hill](https://polyhaven.com/a/cape_hill) | Greg Zaal | 바다와 산이 보이는 HDRI |

## 음악

**The Lost Motif** (`sound/lost-motif.m4a`)는 사용자가 유료 Suno 계정으로 만든 곡입니다. AAC로 변환해 사용합니다. 게임 코드의 GPL은 이 곡에 적용되지 않습니다.

## 효과음

이 게임의 야광석 공명, 수정에 물방울이 닿는 소리, 젖은 돌 위의 발소리, 빵을 부수고 흩뿌리는 소리, 실을 당기고 끊는 소리, 분필을 쓰고 지우는 소리, 양피지, 작은 돌과 모래가 떨어지는 소리, 해안 바람과 갈매기는 OpenAI Sound로 2026년 12월 31일 생성한 비음악 효과음을 편집했습니다. 개별 파일은 `tools/foley.sh`에서 확인할 수 있습니다. 바람, 접촉음의 일부와 잔향은 Web Audio로 계산합니다.

추가 녹음은 Joseph SARDIN의 [BigSoundBank](https://bigsoundbank.com/)에서 [CC0](https://bigsoundbank.com/licenses.html)로 제공한 아래 자료입니다. 확인일은 2026년 12월 31일입니다. 녹음에서 필요한 구간을 잘라 필터와 페이드를 적용하고 음량을 맞췄습니다. 불 소리는 반복 재생용으로 두 구간을 겹쳐 연결했습니다.

| 자료 | 게임에서 쓰는 파일 |
| --- | --- |
| [Footsteps, Shoe on Concrete](https://bigsoundbank.com/footsteps-shoe-on-concrete-s0514.html) | step1–3.wav |
| [Fast Steps on Concrete](https://bigsoundbank.com/fast-steps-on-concrete-s1318.html) | heel1–3.wav |
| [Chalk on Blackboard](https://bigsoundbank.com/chalk-on-blackboard-s0541.html) | chalk1–3.wav |
| [Drops of water #4](https://bigsoundbank.com/drops-of-water-4-s1387.html) | drop1–3.wav |
| [Coin in cup #3](https://bigsoundbank.com/coin-in-cup-3-s0341.html) (DavidGreck), Gacha Yokocho에서 편집한 파일 | coin.m4a |
| [Coins #1](https://bigsoundbank.com/coins-1-s0193.html), Gacha Yokocho에서 편집한 파일 | coins.m4a |
| [Fireplace #4](https://bigsoundbank.com/fireplace-4-s2856.html) | torch.m4a |
