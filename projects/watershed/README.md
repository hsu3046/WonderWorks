# Watershed · Wonderworks

빌드로 생성한 `dist/Watershed.html`을 WebGL 2를 지원하는 브라우저에서 열면 28초의 해안 상공에서 시작한다. 40초에 일몰이 끝나면 눈 덮인 계곡으로 돌아간다. 시스템에서 동작 줄이기를 선택했다면 첫 화면이 멈춰 있다. 원본 영상과 음원, 네트워크 연결은 필요 없다.

| 조작 | 동작 |
| --- | --- |
| 클릭, 탭, Space | 비행 정지 및 재개 |
| M, 오른쪽 위 스피커 | 배경음악 켜기 및 끄기 |
| R, Home | 첫 장면으로 이동 |
| 1–8 | 해당 장면의 첫 프레임으로 이동 |
| 드래그, 휠 또는 두 손가락 확대 | 시선과 배율 조절 |
| 두 번 클릭, Esc, 초기화 버튼 | 카메라 원위치 |
| 좌우 방향키, Shift와 좌우 방향키 | 1초 또는 5초 탐색 |
| 쉼표, 마침표 | 60분의 1초 단위로 앞뒤 프레임 확인 |
| H, F | 조작부 표시 전환, 전체 화면 전환 |

배경음악 *First Light*는 Higgsfield에서 ElevenLabs Music v2.5로 생성한 오케스트라 연주곡이다. 자동 재생이 차단되면 오른쪽 위 **Play music**을 누른다. 음악은 비행의 재생 위치와 속도를 따라가며 탭을 숨기면 함께 멈춘다.

주소에 `?t=0`을 붙이면 처음부터 재생한다. `?t=28&still&clean`은 조작부 없이 해변에서 정지한다. 자원을 처음 준비할 때 잠시 기다려야 한다.

## 빌드

저장소의 기존 Vite와 TypeScript를 공유한다. 로컬 `node_modules`는 `../fish/node_modules`를 가리키며 슬라이더 스타일은 `../shared/ranges.css`를 사용한다. 처음에는 Wonderworks 루트에서 `npm run setup`으로 빌드 도구를 준비한다. 이후 같은 위치에서 다음 명령을 실행한다.

```sh
npm test --prefix projects/watershed
npm run build --prefix projects/watershed
npm run dev --prefix projects/watershed
```

개발 주소는 http://127.0.0.1:4195/ 이다. 빌드 시 일반 웹 배포용 `dist/index.html`과 단독 실행용 `dist/Watershed.html`이 만들어진다.

처음 실행한 뒤 Space로 정지하고 드래그하면 같은 시각에서 카메라만 움직인다. 5번을 눌러 바위 위로 지나가고 6번으로 같은 해안선을 위에서 확인할 수 있다. 7번에서 카메라가 들릴 때 수면에 비치는 하늘과 새 무리를 확인한다.

[구현과 검증 기록](../../docs/watershed/README.md) · [원작 및 제작 크레딧](SOURCE_NOTICE.md)

© 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3
