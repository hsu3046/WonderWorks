# 물이 잠든 곳 · Where Water Sleeps

© 2026 [AIB Inc.](https://www.aib.vote/) · 이 작품의 코드와 셰이더, 동굴 설계, 제작 도구, 직접 만든 음향 효과에는 [GNU GPL v3](LICENSE)가 적용됩니다. 동굴과 생물의 배치는 가상입니다. 아래 자료에는 각각 원작자의 이용 조건이 적용됩니다.

## 종유석과 석순

* Grab3D의 [Stalactite](https://grab3d.com/models/nature/stalactite/)와 [Stalagmite](https://grab3d.com/models/nature/stalagmite/)는 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)입니다. 면 수를 줄이고 부착부와 세로 윤곽을 변형한 뒤 지형에 합쳤습니다.
* 비엘리치카 크라쿠프 제염 박물관 소장 [Salt stalagmite](https://sketchfab.com/3d-models/salt-stalagmite-997b65c1df8d4fc68ddc2cfc50252745), MŻKW III/250/M. RDW MIC · Virtual Museums of Małopolska가 디지털화한 CC0 스캔입니다. 해당 개별 모델을 [Hugging Face의 Objaverse 사본](https://huggingface.co/datasets/allenai/objaverse/blob/main/glbs/000-033/997b65c1df8d4fc68ddc2cfc50252745.glb)에서 받았습니다. 소금 석순 특유의 주름을 물가의 침전물과 석주 밑동에 활용하고 암석 재질을 새로 입혔습니다.

## 암석과 식생

다음 원천 모델과 표면 지도는 [Poly Haven](https://polyhaven.com/license)이 CC0 1.0으로 배포합니다. 컬렉션의 [Mountain Fog](../../projects/fog-mountain/SOURCE_NOTICE.md)와 [Moonlit River](../../projects/moonlit-river/SOURCE_NOTICE.md)에 이미 가공되어 있는 형태를 우선 사용했습니다.

| 원본 | 제작자 | 이 작품에서의 쓰임 |
| --- | --- | --- |
| [Rock Face 01](https://polyhaven.com/a/rock_face_01), [Rock Face 02](https://polyhaven.com/a/rock_face_02) | Dario Barresi, 02 공동 제작 Rico Cilliers | Mountain Fog의 절벽과 바위 |
| [Boulder 01](https://polyhaven.com/a/boulder_01), [Namaqualand Boulder 04](https://polyhaven.com/a/namaqualand_boulder_04), [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) | 각각 Rico Cilliers, Jenelle van Heerden, Kless Gyzen | Moonlit River의 둥근 돌, 협곡 돌출부, 자갈 |
| [River Small Rocks](https://polyhaven.com/a/river_small_rocks) | Rob Tuytel, Rico Cilliers | Moonlit River의 물밑 자갈 색과 법선 |
| [Pachira Aquatica 01](https://polyhaven.com/a/pachira_aquatica_01), [Island Tree 02](https://polyhaven.com/a/island_tree_02), [Anthurium Botany 01](https://polyhaven.com/a/anthurium_botany_01), [Calathea Orbifolia 01](https://polyhaven.com/a/calathea_orbifolia_01), [Fern 02](https://polyhaven.com/a/fern_02), [Shrub 02](https://polyhaven.com/a/shrub_02) | Rob Tuytel, Rico Cilliers. Shrub 02는 Rico Cilliers | Moonlit River의 잎 텍스처 모음. AIB가 제작한 양치류 잎과 덩굴, 갈대도 포함합니다 |
| [Marble Cliff 06](https://polyhaven.com/a/marble_cliff_06), [Rock Face 03](https://polyhaven.com/a/rock_face_03), [Rock 08](https://polyhaven.com/a/rock_08) | 각각 Amal Kumar, Dario Barresi와 Rico Cilliers, Rob Tuytel | 1K 색과 법선, 거칠기 지도를 WebP로 변환해 벽면과 방해석 층에 사용 |

## 생물

* [なちゃっと水族館 · Nachat Aquarium](https://cda-social.github.io/aquarium/models-gallery.html)의 [@nachat_dayo](https://x.com/nachat_dayo)가 공개한 CC0 1.0 모델 `kawamutsu_lo.glb`, `dojou_lo.glb`, `vallis.glb`를 [Aquarium](../../projects/aquarium/SOURCE_NOTICE.md)에서 가져왔습니다. 수중 움직임, 크기와 색을 바꿨습니다. 깊은 곳의 옅은 물고기는 이 민물고기를 바탕으로 상상한 생물입니다.
* [Quaternius · Animated Monster Pack](https://quaternius.com/packs/animatedmonster.html)의 Bat과 비행 동작은 CC0 1.0입니다. [The Lost Storm의 에셋 기록](https://github.com/marginsystems/the-lost-storm/blob/main/ASSETS.md)에 명시된 [박쥐 몸체](https://github.com/marginsystems/the-lost-storm/blob/main/public/models/creatures/bat.glb)와 [비행 클립](https://github.com/marginsystems/the-lost-storm/blob/main/public/models/animations/bat/Bat_Flying.glb)을 사용합니다. 뼈대의 날갯짓을 샘플링해 개체마다 다른 시점에 재생합니다.

## 환경음

Freesound에 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)으로 공개된 현장 녹음 두 편을 사용했습니다. 다운로드한 고음질 미리듣기에서 일부를 자르고 음량을 조정했습니다. 반복 경계에서 2초간 앞뒤 소리를 겹친 뒤 AAC로 저장했습니다.

* [nomadas · Many drops of water in a big cave](https://freesound.org/people/nomadas/sounds/609161/) — 스페인 오호 과레냐 동굴의 카시케 홀에서 녹음한 물방울과 잔향.
* [BonnyOrbit · Big waterfall from stone bridge](https://freesound.org/people/BonnyOrbit/sounds/442479/) — 돌다리에서 녹음한 폭포 소리. 장면 속 두 낙수 지대의 거리와 방향에 맞춰 음량과 좌우 위치를 조절합니다.

Joseph Sardin이 BigSoundBank에 공개한 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 녹음 일곱 편을 사용했습니다. 원음에서 짧은 소리를 잘라 저역과 음량을 조절하고 끝을 부드럽게 줄인 뒤 AAC로 저장했습니다.

* [자갈길](https://bigsoundbank.com/steps-on-gravels-s0510.html), [콘크리트 위의 신발](https://bigsoundbank.com/footsteps-shoe-on-concrete-s0514.html), [물속의 신발](https://bigsoundbank.com/shoes-in-the-water-s0690.html)에서 발걸음 14개를 골랐습니다.
* 작은 물보라 [1](https://bigsoundbank.com/splash-small-1-s1529.html), [2](https://bigsoundbank.com/splash-small-2-s1530.html), [4](https://bigsoundbank.com/splash-small-4-s1532.html)를 수면 터치와 물속 걸음에 섞었습니다.
* [새의 날갯짓 효과음](https://bigsoundbank.com/flight-bird-1-s2891.html)을 빠르게 겹쳐 박쥐 무리가 스쳐 가는 소리를 만들었습니다.

## 글꼴과 라이브러리

* [Gowun Batang](https://github.com/google/fonts/tree/main/ofl/gowunbatang) Regular는 컬렉션의 Chromatography에서 가져왔습니다. 화면에 필요한 글자만 WOFF2로 변환했습니다. [SIL Open Font License 1.1 전문](public/karst/OFL-GowunBatang.txt).
* [Three.js](https://threejs.org/), [meshoptimizer](https://github.com/zeux/meshoptimizer), [fflate](https://github.com/101arrowz/fflate)의 [MIT 라이선스와 저작권 표시](public/karst/software.txt). 수면 반사 카메라에는 Three.js Reflector와 같은 Eric Lengyel의 비스듬한 근평면 기법을 적용했습니다.

## 관찰 자료

지형과 생물의 모습을 정할 때 [미국 국립공원관리청의 동굴 생성물 안내](https://www.nps.gov/maca/learn/nature/stalactites-stalagmites-and-cave-formations.htm), [그레이트베이슨의 석회 동굴](https://www.nps.gov/grba/learn/nature/speleothems-cave-formations.htm), [Te Ara의 발광 유충 설명](https://teara.govt.nz/mi/glow-worms), [슈케켄 세노테의 천창 사진](https://commons.wikimedia.org/wiki/File:Cenote_Xkeken.jpg)을 참고했습니다. 표지와 녹화 영상은 작품의 실시간 렌더러로 직접 촬영했습니다.
