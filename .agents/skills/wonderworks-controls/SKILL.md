---
name: wonderworks-controls
description: Wonderworks 작품을 만들거나 상단 메뉴, Esc 일시 정지, 설정, 전체 화면, 카메라, WASD, 방향키, 마우스 또는 터치 조작을 수정할 때 공통 기준을 적용하고 실제 동작을 검증한다. 갤러리 카드와 일반 웹 문서에는 적용하지 않는다.
---

# Wonderworks 작품 공통 조작 필수 규칙

먼저 docs/CONTROLS.md와 해당 작품의 독립 실행 및 갤러리 진입점을 확인한다. 사용자가 명시한 작품별 예외는 유지한다. 기존 다른 작품의 차이를 새 기본값으로 복제하지 않는다.

## 공통 컴포넌트 적용

- 새 작품과 메뉴를 통일할 작품은 projects/shared/work-menu.js의 menuWorks에 ID를 등록한다. projects/shared/work-controls.js에서 mountWorkMenu를 한 번만 호출하며 원본 버튼을 placeTool로 배치한다. CSS 순서만 바꾸거나 아이콘과 버튼을 따로 복사하지 않는다.
- 적용 사례는 quarantine, commerce-globe, ocean, tension, labyrinth, good-dog, small-hours, paragliding, karst, formicarium이다. 소리가 없는 작품은 silentWorks에도 등록해 소리 버튼과 볼륨을 생략한다. 새 대상은 scripts/check-session.mjs의 공통 메뉴 검사에 자동으로 포함된다. 갤러리 프레임 없이 독립 실행하는 경로를 함께 확인한다.

## 상단 버튼

- 오른쪽 위 기본 순서는 소리 → 촬영 → 전체 화면 → 설정이다. 재생 제어가 별도로 필요한 작품만 맨 앞에 추가한다. DOM 순서와 탭 순서도 같아야 한다. 같은 동작은 한 번만 제공한다.
- projects/shared/work-controls.js의 프레임 전환과 session-tools.js의 사진 삽입 경로를 재사용한다. 전체 화면은 #ww-tools 안의 단일 #ww-fullscreen이다. controls.svg의 frame-out과 frame-in만 사용한다. 대각선 화살표와 설정창 내부 전체 화면 버튼은 금지한다. 미지원 기기에서는 버튼을 생략한다.
- projects/shared/session-tools.css의 공통 크기와 간격을 유지한다. 기본 44×44, 좁은 화면 40×44, 아이콘 21px이다. 키보드 접근성, 현지화, Esc와 fullscreenchange 동기화, 자동 숨김과 복귀를 유지한다.
- 첫 프레임 뒤 사진이 늦게 추가돼도 전체 화면 바로 앞에 와야 한다. 설정이 없는 작품에서는 전체 화면을 마지막에 둔다. Silver Current의 슬라이더 전용 설정은 해당 작품의 선택이다.

## 설정창

- 설정창은 하나다. 설정창 안의 버튼으로 두 번째 창을 띄우지 않는다. 작품 고유의 설정, 조작법, 자료는 projects/shared/work-sheet.js의 표에 원래 노드를 등록해 #ww-guide 안으로 옮긴다. 짧으면 한 화면에 모두 표시하고, 길면 탭 두세 개로 나눈다. 새 탭 이름은 work-sheet.js에 영어·한국어·일본어로 넣는다.
- 상단에 물음표, 새로 시작 같은 작품별 버튼을 따로 두지 않는다. 설정창의 탭에 넣는다.
- Esc와 #ww-open은 동일한 #ww-guide를 연다. 별도 일시 정지 창을 겹쳐 만들지 않는다. 닫기, Esc, 배경 클릭은 같은 경로로 처리한다. 다른 모달이 열려 있으면 해당 모달에 Esc를 맡긴다. 화면 정리 상태처럼 모달이 아닌 화면은 mountWorkMenu의 yields 선택자로 맡긴다.
- 계속하기와 다시 시작은 플레이 중에만 아이콘과 함께 표시한다. 게임 상태는 설정창에 반복하지 않는다. study-visibility로 입력을 해제하고 필요하면 ww-menu-open과 취소 가능한 ww-menu-dismiss를 사용한다. 포인터 잠금 복귀가 실패하면 게임은 멈춘 채 유지한다. 일시 정지 중 상단 조작이 필요하면 data-ww-keep-tools로 원본 툴바를 유지한다.

- 모든 작품에서 이전·다음 작품 링크와 전용 하단 구분선을 만들지 않는다. 창 상단의 제목 자리에 공통 로고와 같은 경로로 연결되는 왼쪽 화살표와 ‘메인 화면’(Main, メイン)을 둔다. 별도의 작품 목록 버튼과 장식용 구분선은 생략한다. 작품 자체의 시점이나 장면 선택은 유지한다.

- 공통 볼륨은 #ww-volume 한 개로 음악과 모든 효과음을 조절한다. Web Audio는 projects/shared/runtime/sound.ts의 workOutput에 최종 믹스를 연결한다. 별도 미디어는 원래 음량에 슬라이더 비율을 곱한다. 음소거와 페이드가 저장 음량을 덮어쓰지 않게 한다. 슬롯이 필요하면 data-ww-volume-slot을 사용한다.

## 이동 가능한 3D 공간

- projects/shared/runtime/walk-keys.ts의 walkKeys를 연결한다. W/S 전진·후진, A/D 좌우 이동, ←/→ 좌우 시선, ↑/↓ 위아래 시선이 필수다. 대각선 이동량을 정규화하고 시간에 비례해 움직인다. Shift는 빠른 이동 토글이다. Space는 재생 전환 또는 작품 고유 게임 동작을 유지한다.
- 자유 카메라는 오른쪽 드래그로 화면에 평행하게 이동한다. 컨텍스트 메뉴는 캔버스에서만 막는다. 우클릭을 왼쪽 클릭 효과와 분리한다. 조준 등 명시된 게임 동작은 보존한다.
- 설정창이나 입력 필드에서 조작을 가로채지 않는다. 창 전환·모달 진입·포인터 취소 시 눌린 상태를 해제한다. 터치와 핀치를 검증한다.

## 완료 검사

실제 갤러리 경로에서 첫 프레임을 기다린 뒤 PC와 320px 화면의 버튼 순서·크기·중복·가림을 확인한다. 전체 화면 진입과 해제, 설정 닫기, 사진 저장, 이동과 시선의 구분, 입력 해제를 직접 검증한다. Esc와 설정 버튼의 창이 동일한지, 게임 재개와 초점 복귀가 정상인지 확인한다. 로컬 서버에서 node scripts/check-session.mjs PORT ID와 node scripts/check-work-ui.mjs PORT ID를 실행하고 작품별 예외와 회귀 검사를 함께 관리한다. 테스트 서버의 공통 파일과 소스가 다르면 해당 작품의 변경만 반영한다.
