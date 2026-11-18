# ORI — crane folding lesson

## Scope

51 instructional steps, 153 seconds at 1×. Fold a square sheet, select its colour and pattern, scrub between folds, jump to chapters, orbit and export a PNG. The standalone project runs on port 4189 and is published as Wonderworks study 17.

## Original 44-step implementation (2026-11-10)

The following sections document the earlier runtime. The finishing revision below describes the current sequence from step 37 onward.

The 15-packet-rotation engine is superseded in the runtime. It remains in `engine.ts` for reference and regression tests, not playback. Main now imports `lesson.ts` and the new `view.ts`.

## Data and motion

- `lesson.json`: compact offline conversion of MIT FoldLab resolved crane geometry. 40 operations with shared vertices, triangular faces and original 150×150 mm material coordinates. Face IDs become numeric indices during import. Pinned revision/hash/license in `SOURCE_NOTICE.md`.
- `instructions.json`: 44 Korean steps with explicit operation intervals. The square-base operation is split into opening, side pockets, lowering, flattening and a check. Full fold/unfold precreases are shown rather than silently inserted.
- `lesson.ts`: validated data loader, analytic single-hinge rotations, whole-sheet rigid transforms, and dense sampled trajectories for coupled petal folds. Those source samples have small interpolation strain; they are not measured real-paper motion capture.
- `square-base.ts`: **local analytic replacement** for source op-12. Source data failed a transverse penetration check at t=.36. Eight connected sectors use two staggered side rotations; the opposite corner solves equal-distance constraints on a sphere intersection, taking the non-penetrating branch. Material points map barycentrically to their sector. A whole-sheet rotation/translation matches the next lesson boundary. Every sector preserves its edge lengths; shared source vertices remain joined.
- `view.ts`: persistent material UVs, two-sided paper, small render-only layer offsets from source ranks. Draws paper boundaries and actual non-coplanar creases, not the full triangulation grid. Re-centers the paper for inspection. Reserves stage space above controls.

Runtime uses a separate custom base path, not the imported op-12 sample positions. Front/back petal folds use the supplied coupled trajectories. Neck/tail/head and body remain source approximations and display an explicit label and explanation.

## Validation

`npm test --prefix projects/origami` — 11 tests: seven current-lesson tests and four earlier-engine regressions. Current tests check:

- ordered 44-step intervals;
- square material area, disk topology and absence of internal boundary tears;
- all operation edge strains at 101 samples under 0.2%; analytic base at 501 samples within 1e-7 mm absolute edge error;
- material-point continuity across topology subdivisions, under 1e-6 mm;
- no transverse triangle penetration detected in base and two petal operations at 99 interior samples each, including face pairs with a common vertex;
- finite, deterministic rendering and reverse scrubbing.

These sampled checks do not certify continuous collision freedom, coplanar layer contact/order, finite thickness, forces or real-paper usability. Render offsets are not physical thickness.

`npm run build --prefix projects/origami` — strict TypeScript and Vite pass; existing chunk-size warning persists (bundled geometry adds data). Chrome desktop/mobile UI checks: empty page-error list, chapter jumps, next/previous, play/pause, colour/pattern, approximation label, no mobile overflow or canvas/transport overlap. Real iOS gestures remain untested.

## Commands

```sh
npm run dev --prefix projects/origami
npm test --prefix projects/origami
npm run build --prefix projects/origami
```

To regenerate the bundled geometry, explicitly supply the pinned upstream source JSON to `python3 projects/origami/scripts/import-foldlab.py /path/to/crane.fold.json`. This script does not access the network.

## Finishing and two-sided appearance correction

User requested a cleaner final form and identical paper sides. Removed the ivory reverse texture path: both sides now use the selected colour/pattern and matching roughness. Lighting may still shade differently by surface angle.

Source op-39 body inflation exposed interior flaps and degraded the final silhouette. Runtime op-39/40 now keep op-38's completed shape, using op-39's first key as the material-matched endpoint and a rigid 20° presentation turn. Vertices are matched by original UV because operation arrays reorder indices. Final framing adds uniform 22% zoom, not deformation. The 43rd instruction now describes posture, not body inflation. Neck/tail/head approximations remain.

12 tests include all-pair distance invariance during finishing; strict build passes. Headless Chrome final-stage captures show the uniform-colour completed crane and no page errors.

## 2026-11-11 — 37단계 이후 교체 (현재 구현)

앞선 후반부 근사 동작 및 마지막 회전 보정은 폐기했다. **처음 36개 교육 단계와 그 끝의 재료 좌표/위치는 유지**한다. 전체는 51단계, 기본 재생 153초다. 양면 동일 색·문양, 속도 1/2/5/10은 유지한다.

`finishing.ts`가 원본 op-33의 시작 상태에서 새 메시와 15개 동작을 생성한다. 런타임은 원본 op-01~32 + 새 동작을 사용하며, 원본 op-33~40은 재생하지 않는다.

1. 뒤쪽 두 겹을 책장처럼 넘긴다. 가져온 시작 메시의 좁은 두 끝은 앞뒤로 겹쳐 있었으므로, 겹을 바꿔 잡아 목과 꼬리의 두께 방향을 좌우로 구분한다. 이 단계는 시작 상태를 몰래 교체하지 않고 실제 회전으로 재생한다.
2. 목, 꼬리, 머리마다 열기 / 뒤집기 / 닫기 3동작. 축 위의 공통 가장자리를 경계로 연결 성분을 나눠 한 페이지를 선택한다. 축 위의 선을 통한 탐색을 차단하지 않으면 포개진 양쪽 페이지를 한꺼번에 선택하므로 주의한다.
3. 벌어진 두 접힘선이 이루는 평면에 대해 안쪽 끝의 위치를 반사시켜 중할접기의 다른 해를 선택한다. 움직이는 각 면은 접힘선 주위 회전과 등거리 변환을 따르며, 양쪽에 공유된 중심선의 정점은 하나로 유지한다. 닫히는 극한에서는 평면 위 접힘선에 대한 반사를 사용한다. 단일 묶음 180° 회전이나 완성 메시 모핑이 아니다.
4. 머리는 목과 **같은 원래 종이 모서리**를 대상으로 작은 중할접기를 수행한다. 다른 끝인 꼬리는 머리 접기 끝에서도 유지된다.
5. 넓은 두 날개를 서로 반대쪽으로 펼친 뒤 작품 전체를 세운다. 마지막 몸통 팽창/변형은 없다.

접는 선마다 공통 모서리 교차점을 재사용해 메시를 세분하고 원래 UV를 보간한다. 원본 정사각형의 경계 외에는 새 열린 경계를 만들지 않는다. 새 후반부에는 물리적 두께/접촉 해석을 추가하지 않았으며, 완전한 충돌 자유성을 증명한 것은 아니다.

검증: **16 tests + strict build 통과**. 앞 36단계 유지, 각 중할접기에서 실제 페이지가 열리는지, 모든 동작 경계의 재료 좌표 연속성, 면 길이/넓이, 새 13개 접기 동작의 각 31개 내부 표본에서 횡단 관통 없음, 목·꼬리의 좌우/높이와 날개의 반대 방향, 마무리 거리 보존을 확인했다. Chrome: 단계 이동, 마지막 바로가기, 1→2→5→10→1 속도, 색·무늬, 재생/정지, 모바일 넘침/조작판 겹침을 확인한다. 기존 큰 번들 경고는 남아 있다.
