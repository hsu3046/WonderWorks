# ORI — crane folding lesson

## Scope

52 instructional steps, 156 seconds at 1×. Fold a square sheet, select its colour and pattern, scrub between folds, jump to chapters, orbit and export a PNG. The standalone project runs on port 4189 and is published as Wonderworks study 17.

## Original 44-step implementation (2026-11-10)

The following sections document the earlier runtime. The latest revision is documented at the end of this file.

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

## 2026-11-11 — 37단계 이후 교체 (이전 구현)

앞선 후반부 근사 동작 및 마지막 회전 보정은 폐기했다. **처음 36개 교육 단계와 그 끝의 재료 좌표/위치는 유지**한다. 전체는 51단계, 기본 재생 153초다. 양면 동일 색·문양, 속도 1/2/5/10은 유지한다.

`finishing.ts`가 원본 op-33의 시작 상태에서 새 메시와 15개 동작을 생성한다. 런타임은 원본 op-01~32 + 새 동작을 사용하며, 원본 op-33~40은 재생하지 않는다.

1. 뒤쪽 두 겹을 책장처럼 넘긴다. 가져온 시작 메시의 좁은 두 끝은 앞뒤로 겹쳐 있었으므로, 겹을 바꿔 잡아 목과 꼬리의 두께 방향을 좌우로 구분한다. 이 단계는 시작 상태를 몰래 교체하지 않고 실제 회전으로 재생한다.
2. 목, 꼬리, 머리마다 열기 / 뒤집기 / 닫기 3동작. 축 위의 공통 가장자리를 경계로 연결 성분을 나눠 한 페이지를 선택한다. 축 위의 선을 통한 탐색을 차단하지 않으면 포개진 양쪽 페이지를 한꺼번에 선택하므로 주의한다.
3. 벌어진 두 접힘선이 이루는 평면에 대해 안쪽 끝의 위치를 반사시켜 중할접기의 다른 해를 선택한다. 움직이는 각 면은 접힘선 주위 회전과 등거리 변환을 따르며, 양쪽에 공유된 중심선의 정점은 하나로 유지한다. 닫히는 극한에서는 평면 위 접힘선에 대한 반사를 사용한다. 단일 묶음 180° 회전이나 완성 메시 모핑이 아니다.
4. 머리는 목과 **같은 원래 종이 모서리**를 대상으로 작은 중할접기를 수행한다. 다른 끝인 꼬리는 머리 접기 끝에서도 유지된다.
5. 넓은 두 날개를 서로 반대쪽으로 펼친 뒤 작품 전체를 세운다. 마지막 몸통 팽창/변형은 없다.

접는 선마다 공통 모서리 교차점을 재사용해 메시를 세분하고 원래 UV를 보간한다. 원본 정사각형의 경계 외에는 새 열린 경계를 만들지 않는다. 새 후반부에는 물리적 두께/접촉 해석을 추가하지 않았으며, 완전한 충돌 자유성을 증명한 것은 아니다.

검증: **16 tests + strict build 통과**. 앞 36단계 유지, 각 중할접기에서 실제 페이지가 열리는지, 모든 동작 경계의 재료 좌표 연속성, 면 길이/넓이, 새 13개 접기 동작의 각 31개 내부 표본에서 횡단 관통 없음, 목·꼬리의 좌우/높이와 날개의 반대 방향, 마무리 거리 보존을 확인했다. Chrome: 단계 이동, 마지막 바로가기, 1→2→5→10→1 속도, 색·무늬, 재생/정지, 모바일 넘침/조작판 겹침을 확인한다. 기존 큰 번들 경고는 남아 있다.

## 2026-12-13 현재 접기 순서

전체 52단계, 기본 재생 시간은 156초다. [영상·도해 대조표](REFERENCE.md)에 각 단계의 근거를 기록했다.

- `square-base.ts`는 아래 사분면을 기준으로 윗면을 접는다. 양옆 꼭짓점은 종이 중심과 양쪽 변의 중점까지의 거리를 보존하며 동시에 내려온다. 원본의 마주 보는 변 대신 이웃한 두 변의 중점이 포개지면서 목과 꼬리가 될 두 끝이 처음부터 좌우로 구분된다.
- `sequence.ts`는 원본 op-13 이후 가운데 이음선을 기준으로 한 묶음의 방향을 바꾼다. 앞면은 양옆, 윗삼각형, 윗삼각형 펴기, 양옆 펴기 순으로 직전 상태를 이어받는다. 뒤집은 뒤 먼저 만든 긴 삼각형은 계속 세워 둔다. 28–29단계에서는 앞쪽의 짧은 삼각형만 접고 편다. 꽃잎 접기는 한 겹을 세우는 시점에서 두 단계로 나눈다. 두 번째 꽃잎을 만든 면에서 바로 좁히도록 원본 op-27 이후의 재료 좌표를 180° 돌려 대응시킨다.
- `finishing.ts`는 원본 op-32의 시작 자세에 같은 좌표 변환을 적용한 상태에서 시작한다. 원래 종이 좌표 u+v의 부호로 열어야 할 겹을 고른다. 목과 꼬리의 위치를 맞추기 위해 별도로 뒤쪽을 넘기던 두 단계는 사라졌다. 39–41단계에서 목을 세우고, 42–44단계에서 목 끝을 벌려 부리를 한 번만 안쪽으로 접고 닫은 후 45–47단계에서 꼬리를 올린다.
- 목과 꼬리의 양쪽 겹을 같은 각도로 반대 방향으로 벌린다. 중할접기에서는 열린 두 접힘선의 평면을 기준으로 안쪽 점들을 반사한다. 끝이 가로지르는 각도로 재생 시간을 배분해 수평을 지나 올라가는 과정을 보여 준다.
- 부리 아래 20 mm 지점에서 시작하는 양쪽 삼각형이 목 끝의 회전을 흡수한다. 대각선에서 두 면의 위치가 일치하도록 각도를 계산한다. 겉겹과 속겹은 모두 끝점에서 추적한다.
- `creases.ts`는 움직이는 면과 고정된 면이 공유하는 접힘선을 종이 좌표로 저장한다. 선접기가 끝나면 `paper.ts`가 원래 무늬 위에 가는 음영을 더한다. 재생 위치에서 자국을 복원하므로 되감기와 색상 변경 뒤에도 같은 결과를 얻는다.
- 두 번째 꽃잎을 닫은 뒤에는 종이 좌표로 안쪽 모서리를 구별해 마름모 안에 선이 비치지 않게 한다. 앞뒤를 좁힐 때는 먼저 접은 겹이 뒤집힌 뒤 아래로 가도록 그리는 순서를 정한다. 흰 접기 안내선은 별도로 유지한다.
- 48단계에서 학을 돌린 뒤 49–50단계에서 날개를 펼친다. 51단계에서 날개 뿌리를 더 벌리면 몸통 앞뒤의 꽃잎 접힘점 간 거리가 약 11.7 mm에서 16.5 mm로 늘어난다. 52단계의 날개 폭은 약 122 mm다. 날개를 각각 약 81도로 펴 끝을 약간 올려 둔다.
- 어깨에서 위로 향한 V자 접힘선을 따라 날개를 펼치고 아래쪽의 반대 방향 접힘선으로 몸통이 벌어지게 한다. 새로 나눈 변에도 원래 중할접기 소속을 기록해 목과 꼬리의 접힘축을 함께 움직인다.
- 사진의 볼록한 등을 표현하기 위해 두 날개 사이의 종이 중심부를 세 겹의 고리로 세분화했다. 51단계에서 가장 바깥 고리의 양 끝이 약 29 mm까지 벌어진다. 등판의 가장자리는 그대로 두고 중앙을 2.4 mm 높여 직선 경사가 한 꼭짓점에 모이도록 했다. 목과 꼬리 근처는 좁혀서 두 끝이 드러나게 했다. 화면에 그리는 곡면은 재료 좌표가 연결된 근사 형상이다. 이 부분은 변 길이가 달라질 수 있다. `rigidPoints`에 곡면 보정 전 좌표를 보존한다.
- 영어로 조작과 단계를 안내한다. 세로 제목, 낙관, 색과 문양 이름, 아틀리에 표제와 바닥글의 일본어는 유지한다.
- 32개 테스트로 선접기 자국과 되감기, 등 꼭짓점과 경사, 마름모 외곽선, 앞뒤 겹 순서, 부리의 단일 접기, 완성된 날개의 고정, 등 곡면의 폭과 연속성, 실제 단계 경계, 한 장 연결성, 곡면 보정 전 변 길이, 포켓 쌍, 선접기 순서, 목·꼬리·부리의 원래 꼭짓점, 날개의 대칭 움직임을 확인한다. 기본형과 꽃잎은 동작당 99개, 양옆 선접기부터 등 부풀리기까지는 화면에 그리는 면을 기준으로 동작당 31개 중간 표본에서 횡단 관통을 검사한다. 한 면의 접힘선이 다른 면 위에 놓인 접촉과 두 면의 내부가 서로 통과하는 경우를 구분한다. 실제 종이 두께, 탄성, 모든 시점의 접촉 순서는 보증하지 않는다.


### 회전과 비행

- 51단계에서 목과 꼬리 끝을 가운데 평면 쪽으로 눌러 날개와 함께 벌어지지 않게 한다. 두 경계에서 면을 분할해 겹친 종이에 같은 변형을 적용한다. 등 안쪽은 여덟 면으로 구분하고 같은 면 안에서 정점 법선을 면적에 따라 평균한다. 등과 양 끝의 보정은 유연한 종이를 근사한 것이다.
- 마지막 단계가 끝나면 1.5초 뒤 10초간 학 15마리가 날아오른다. `flight.ts`는 완성한 학의 메시와 날갯짓 두 자세를 공유한다. 맨 앞 학에는 선택한 종이를 그대로 입힌다. 나머지 학은 색상, 비율, 날갯짓과 출발 시점을 달리한다.
- 비행은 52단계 재생 시간에 포함되지 않는다. 완성작의 시점과 진행률을 그대로 두고 연출이 끝나면 다시 보여 준다. 회전, 단계 변경, 저장 또는 Land로 즉시 돌아올 수 있다. 동작 줄이기를 켜면 Take flight로만 시작한다.
