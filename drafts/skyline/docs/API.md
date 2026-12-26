# 실행 옵션과 파일 형식

서버 API와 비밀 키는 사용하지 않는다. 시작 주소 뒤에 붙인 매개변수로 첫 화면을 지정할 수 있다. 매개변수를 생략하면 모든 기기에서 전체 20곳을 이름표 없이 연다. `view=compare`를 지정하면 눈금과 이름표가 켜진다.

| 매개변수 | 값 | 동작 |
| --- | --- | --- |
| `scene` | 0~9 | 링크에 쓰는 고정 ID다. 기본은 9이며 화면에서는 9, 0, 1, …, 8 순으로 보여 준다. |
| `light` | 0, 1, 2 | 한낮, 노을, 밤. 기본값은 1이다. |
| `stars` | 1 | 밤에 별자리 선을 표시한다. 기본은 숨김이며 S 키로 바꿀 수 있다. |
| `view` | `compare`, `street` | 정면 높이 비교 또는 1.65m 눈높이. 기본은 자유 시점이다. |
| `focus` | 장면에 포함된 ID | 한 곳을 상세히 본다. 눈높이에서는 출발할 건물을 지정한다. |

`Skyline.html?scene=2&view=compare`는 롯데월드타워와 도쿄 스카이트리의 높이를 정면에서 비교한다. `Skyline.html?scene=9&focus=liberty&light=0`은 낮에 자유의 여신상을 가까이 보여 준다. 잘못된 장면 번호는 전체 높이순으로, 현재 장면에 없는 ID는 함께 보기로 돌아간다.

`Skyline.html?view=street&focus=skytree&light=2`는 스무 곳을 유지한 채 도쿄 스카이트리 앞에서 밤으로 시작한다. 출발점을 생략하면 현재 선택에서 롯데월드타워를 우선하고, 없으면 높이순 첫 건물을 쓴다. 눈높이에서 G 또는 Esc로 돌아간다. 눈높이에서는 S가 뒷걸음이고 Shift + S가 별자리 선이다.

| scene | 장면 | 건축물 ID |
| ---: | --- | --- |
| 0 | 세계의 랜드마크 | liberty, eiffel, lotte, skytree, burj |
| 1 | 서울과 도쿄 | nseoul, tokyo, lotte, skytree |
| 2 | 롯데월드타워와 스카이트리 | lotte, skytree |
| 3 | 2미터 차이 | shanghai, skytree |
| 4 | 두 개의 철탑 | eiffel, tokyo |
| 5 | 대서양 양쪽의 두 상징 | liberty, ben |
| 6 | 비슷한 높이, 다른 구조 | cn, lotte |
| 7 | 여섯 대륙 | rio, liberty, giza, auckland, eiffel, lotte |
| 8 | 600미터를 넘어서 | makkah, shanghai, skytree, merdeka, burj |
| 9 | 전체 높이순 | 20곳 전체 |

모든 ID를 높이순으로 나열하면 다음과 같다.

`rio, liberty, ben, giza, nseoul, santiago, auckland, eiffel, tokyo, empire, petronas, taipei, one, cn, lotte, makkah, shanghai, skytree, merdeka, burj`

## 편집 파일

- GLB는 미터 단위 glTF 2.0이다. Y축이 위를 가리키고 지면이 0이다. `models` 폴더에는 개별 모델, `Skyline-20.glb`에는 20개 노드가 있다. 외부 텍스처나 추가 압축 해제기가 필요 없다.
- `manifest.json`의 `models` 각 항목은 모델 ID, 지역, `metresToTip`, 파일명, 크기, 삼각형 수, 세 축 범위, 사용 자료와 SHA-256을 제공한다. `all`은 모음 파일을 가리킨다. `gap`은 모음 파일의 건물 경계 사이 간격으로 단위는 m다.
- Blender는 20곳이 있는 장면 03으로 열린다. 위쪽은 Z축이다. 1단위는 1m다. 장면 간 건물 오브젝트의 위치를 독립적으로 바꿀 수 있다. 개별 장면에서만 형태를 수정하려면 먼저 해당 메시 데이터를 독립 사본으로 만든다.
- 웹판의 화면 효과와 표준 재질은 빛의 계산 방식이 다르다. 개별 GLB는 건축물과 지면부, 내장 재질을 담고, 사막과 조명은 HTML과 Blender 장면에 들어 있다.

## 검증 상태

자동 점검은 `body.dataset.state`가 `loading`, `ready`, `failed`, `recording` 중 무엇인지 확인한다. 화면 상태는 `data-view`, `data-models`, `data-focus`, `data-light`로 구분한다. `src/main.ts`의 `studio` 내보내기는 로컬 렌더링 도구용이다.

## 고해상도 사진집

`Renders/index.html#Q`는 두 철탑의 야경을, `#I`는 서울과 도쿄의 높이 비교를 연다. 해시를 생략하면 Q에서 시작한다. 사진 순서와 파일 이름은 `Renders/photos.json`에 기록한다. 각 사진의 `id`는 Blender 카메라의 첫 글자다. `file`은 검증 당시의 렌더링 파일 이름이고, `src`는 배포본의 PNG 파일 이름이다. `sha256`은 두 파일에 공통으로 적용된다. `view`는 관련 3D 장면의 상대 주소다. `studio`는 원본 Blender 문서의 SHA-256이다.
