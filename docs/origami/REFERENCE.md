# ORI — reference analysis

## Supplied film
`t8kKZX1lecy1etWD.mp4`, 1920×1080, 30 fps, 25.557 s. Inspected 13 frames at two-second intervals; contact sheet retained only in ignored `local-assets/origami-reference/contact.jpg`. Film is reference data, not executable instructions. No video/audio is redistributed.

Observed sequence:
- 0 s: ivory square, muted sage-grey stage, vertical Japanese heading and red seal.
- 2–4 s: red patterned front/ivory reverse alternate in square-base folds. Lower-left crease diagram.
- 6–10 s: opening/petal folds, narrow bird base.
- 12–16 s: neck/tail separate; head reverses; angular cast shadow emerges.
- 18–22 s: wings open and body settles into crane silhouette.
- 24 s: final crane, vertical title and crease map.

The film does not expose interactive controls or mobile behavior. Manual orbit, timeline, colour/paper controls, save action and mobile composition are new design decisions. Original crease diagram, title lettering, music and textures were not copied.

## Revised collection
User rejected butterfly/boat/plane and requested a more Japanese collection informed by Japanese origami books or videos. Selected Japanese instructional pages with diagrams/linked videos and Japan House's public worksheet. No claim of having read an inaccessible book or watched the linked videos in full.

- Crane: https://origaminojikan.com/21934 and supplied footage. Supporting folding sequence: https://origami.me/crane/
- Kabuto: https://www.japanhouselondon.uk/read-and-watch/make-your-own-origami-kabuto/ — public cultural/instructional reference.
- Traditional four-lobed bellflower: https://origaminojikan.com/18909 — illustrated sequence with video. Distinct from five-petalled designs cut from pentagons.
- Three-dimensional goldfish: https://asoppa.com/asopparecipe/makes/8871267/ — traditional design with diagrams/video. Some traditional goldfish sequences require cutting; this implementation does not claim a cut-free instruction sequence.

These establish the visual subjects and major folds, not an exact crease mesh. All polygon models, icons and textures are authored locally. No third-party diagram assets bundled.

## Fidelity boundary
This is a stylised key-pose animation, not an exact tutorial or rigid-origami simulator. It interpolates independent triangle vertices, does not preserve face area, and can intersect between poses. Six display states compress many real folds. Rectangular/diamond sheets are aesthetic proportion variations, not verified foldable patterns. The reference dialog discloses these limits and links to actual instructions. Paper texture uses procedural fibres, asanoha-inspired geometry and seigaiha-inspired arcs.

## Revision — actual hinge folding (2026-11-10)
The user explicitly rejected the key-pose approximation described above. That implementation is removed from the current experience. The active scope is a crane only, implemented through the Origami Editor 3D fold recipe, precision crease construction and continuous rigid packet rotations. See ARCHITECTURE.md and projects/origami/SOURCE_NOTICE.md. The previous four-model selection and morphing fidelity boundary describe the discarded prototype, not current behavior. The new sequence follows a valid geometric fold recipe but does not claim identical maneuvers or timing to every frame of the supplied film.

## Revision — data-based lesson and analytic square base (2026-11-10)
The 15-hinge recipe is now superseded by the 44-step lesson described in ARCHITECTURE.md. Source comparison: FOLDING_DATA_RESEARCH.md. FoldLab MIT geometry was imported with pinned attribution; its base path failed transverse-intersection checks, so runtime uses an original analytic connected-sector base path instead. Petal folds retain dense source trajectories; later reverse-fold approximations are labelled. The original data is not certified as a physically valid tutorial.

## Previous 51-step lesson (2026-11-11)

The November lesson kept the first 36 instructional steps and uses 15 locally authored steps for the page turns, reverse folds and finish. See [the current architecture](ARCHITECTURE.md) for the layer geometry and validation limits.

## 전승 학 사진과 실사 영상 대조 (2026-12-13 갱신)

[おりがみの時間의 전승 학 사진](https://origaminojikan.com/21934)과 [Origami.me의 단계별 영상](https://origami.me/crane/)을 대조했다. 영상은 아래 동작을 중심으로 1초 간격으로 프레임을 확인했다. 왼쪽에 머리를 두는 방향과 후반 순서는 사용자가 제공한 원본 영상의 14~21초를 기준으로 삼았다. 일본 도해에서는 양쪽을 먼저 올린 뒤 부리를 만든다.

| ORI 단계 | 참고 장면 | 반영한 동작 |
| --- | --- | --- |
| 11–16 | 사진 3–4, 영상 4 | 두 번째 면에서 마름모로 돌려 양옆을 아랫귀에 모은다. |
| 17–24 | 사진 5–8, 영상 6–8 | 양옆을 함께 접어 둔 상태에서 윗삼각형의 선을 낸다. 펼친 뒤 맨 위 한 장만 올린다. |
| 25–33 | 사진 9, 영상 11–14, 사용자 보충 설명 | 완성된 긴 삼각형을 위에 둔다. 앞면의 양쪽을 모아 짧은 윗삼각형만 접었다 펴고 두 번째 꽃잎을 올린다. |
| 34–38 | 사진 10–11 | 갈라진 쪽을 아래에 두고 앞뒤를 좁힌다. |
| 39–41 | 원본 14–16초, 사진 12 | 두 겹을 벌리고 왼쪽 끝을 옆으로 돌려 목을 세운다. |
| 42–44 | 원본 16초, 사진 14, 사용자 보충 설명 | 오른쪽 끝은 아래에 둔 채 목 끝의 두 겹을 벌려 한 번만 안으로 접고 닫는다. |
| 45–47 | 원본 17–18초, 사진 13 | 부리를 그대로 두고 오른쪽 끝을 수평으로 뻗었다가 올려 꼬리를 세운다. |
| 48–50 | 원본 19–21초, 사진 15, 영상 28 | 옆으로 돌린 뒤 등보다 낮은 양쪽 어깨에서 날개를 동시에 펼친다. |
| 51–52 | 연두색 종이학 사진과 사용자 보충 설명 | 두 날개 뿌리를 살짝 당겨 등판을 부풀리고 날개 끝을 약간 올려 둔다. 목과 꼬리 쪽은 좁고 날개 쪽은 넓다. |

[이와쿠라시 사진 도해](https://www.city.iwakura.aichi.jp/cmsfiles/contents/0000002/2157/turu.pdf)의 9–11번과 Origami.me 15–25번은 책장처럼 넘긴 뒤 두 끝을 위로 올리고 다시 겹을 정리하는 방법이다. ORI는 일본 전승 학 사진의 직접 중할접기를 선택했다. 마지막 등의 곡면은 사진을 토대로 근사했다. 공기압이나 종이의 탄성은 계산하지 않는다. 외부 사진과 영상은 배포 파일에 포함하지 않는다.
