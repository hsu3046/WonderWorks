---
name: wonderworks-loading
description: Wonderworks 작품의 SVG 파비콘(favicon), 로딩 화면과 배경, 썸네일 분리, 블러·명암·모바일 구도를 만들거나 검수한다. 새 작품 등록, 변형 추가, 미리보기 교체 후 로딩 장면 점검에도 사용한다.
license: GPL-3.0-only
---

# 작품별 파비콘과 로딩 화면

저장소 루트에서 작업한다. 파비콘 또는 배경 한 가지만 요청받으면 그 부분만 수정한다. [등록 안내](../../../docs/COLLECTION.md)와 작품의 원본 진입점을 먼저 확인한다.

## 범위 확인

- `projects/gallery/src/catalog.ts`에서 작품 ID와 각 변형의 `id`, `path`, `movie`, `image`를 확인한다. 폴더 이름을 ID로 추정하지 않는다. 예를 들어 작품 `jelly`의 `citrus`와 `melon`은 같은 탭 아이콘을 쓰지만 각자 로딩 장면이 있다.
- 탭 아이콘, 작품 안의 로고·로딩 심벌, 갤러리 대표 이미지, 첫 로딩 배경을 따로 관리한다. `variant.image`는 카드·가이드·공유 이미지에 계속 쓰인다. 배경만 바꿀 때는 카드 영상과 썸네일을 그대로 둔다.
- 비공개 초안은 초안 폴더에서 확인한다. 등록 요청이 있을 때만 공개 카탈로그와 미디어 폴더에 추가한다. 빌드 결과인 `dist/`와 `public/experiments/`는 직접 수정하지 않는다.

## 탭에서 알아볼 수 있는 SVG

1. 작품을 한눈에 알아볼 상징을 하나 고른다. 강아지의 발자국이나 잉크 한 방울처럼 작은 크기에서 형태가 남는 소재가 좋다. 기존 로딩 심벌이 있으면 특징적인 윤곽만 가져온다. 초안의 이니셜은 교체한다.
2. [발자국 예시](../../../projects/good-dog/favicon.svg)처럼 투명한 24×24 viewBox에 단색으로 그린다. 선화는 약 2단위의 둥근 선 끝과 모서리로 시작한다. SVG 안의 `currentColor`와 `@media (prefers-color-scheme: dark)`로 밝은 탭에는 진한 색, 어두운 탭에는 밝은 색을 준다. 16px에서 붙는 선은 덜어낸다.
3. 원본 HTML의 head에 `<link rel="icon" href="./favicon.svg">` 하나를 둔다. Vite 단일 파일 내보내기는 `./favicon.svg?inline`을 쓴다. 직접 복사하거나 HTML을 생성하는 작품은 복사 목록과 진입점도 확인한다. 예시는 `projects/kyoto/web_build.sh`와 `projects/gallery/scripts/prepare-works.mjs`에 있다. 같은 파일을 본문에서도 쓰면 원본을 보존하고 탭 전용 파일을 연결한다.

## 로딩 장면 선정과 적용

1. 사용 권한이 있는 원본 렌더나 전체 해상도 영상에서 서로 다른 시점의 후보를 비교한다. 조작부, 자막, 로딩 문구, 컷 전환이 없는 프레임을 고른다. 작은 화면 중앙에 주제가 남고 제목이 놓일 하단에 여백이 있는지 본다. 기존 작품은 대개 1200×800 원본을 쓴다. 더 큰 원본이 있으면 먼저 확인한다. 저해상도 카드 복사본은 피한다.
2. [loading-scenes.json](../../../projects/gallery/src/loading-scenes.json)에 **변형 ID**로 등록한다. 아래 세 가지 중 하나를 사용한다.

   - 영상은 `"good-dog": {"time": 10.714, "position": "50% 70%", "brightness": 1.05, "lift": 13}`처럼 초 단위 시점을 지정한다. 기본 영상은 `variant.movie`다. 별도 원본 영상이면 `projects/` 기준의 `source`도 지정한다.
   - 정지 이미지는 `"small-hours": {"source": "small-hours/src/assets/bath.webp", "position": "61% 100%", "brightness": 1.13, "lift": 22}`처럼 시점을 생략한다.
   - 직접 캡처한 장면은 `"capture": true`를 지정하고 완성된 WebP를 직접 저장한다. 인코더는 이 파일의 존재만 확인한다.

3. 원본이나 시점을 바꿨다면 `node projects/gallery/scripts/encode-loading.mjs VARIANT_ID`를 실행한다. FFmpeg가 필요하다. ID를 생략하면 전체를 다시 인코딩하므로 대상만 지정한다. `projects/gallery/public/media/loading/VARIANT_ID.webp`와 설정을 함께 남긴다.
4. 구도만 바꾸면 JSON을 조정하고 다시 빌드한다. `position`은 CSS 배경 위치이며 세로 화면에서는 첫 번째 값이 좌우 잘림을 결정한다. `lift`는 화면 높이의 백분율로 하단을 올려 낮은 피사체를 글자 위에 둔다. `brightness`는 1이 원래 밝기다. [공통 CSS](../../../projects/shared/loading.css)가 배경에만 블러를 주고 제목 높이에 맞춰 그라데이션을 그린다. 한 작품의 문제는 먼저 해당 항목에서 조정한다.
5. 실제 첫 프레임 신호와 실패·재시도 처리를 보존한다. 새 작품은 `prepare-works.mjs`의 `withLoader`가 감지할 준비 상태를 연결한다. 연출을 위해 로딩을 늦추거나 임의의 진행률을 표시하지 않는다. 작품 내부 장면 전환은 해당 작품의 로더도 별도로 확인한다.

## 검증과 전달

- `npm run build`로 독립 실행본과 갤러리 출력을 만든다. 각 탭에 아이콘이 하나인지, 변형별 WebP가 미리 로드되는지, 카드와 공유 이미지가 유지되는지 확인한다.
- [review.mjs](scripts/review.mjs)로 빌드에서 뽑은 파비콘과 로딩 장면을 비교한다. 예를 들어 `node .agents/skills/wonderworks-loading/scripts/review.mjs /tmp/ww-review.html citrus melon`을 실행한다. ID를 생략하면 모든 공개 변형이 포함된다. 밝고 어두운 배경의 16px 아이콘, 가로·세로 구도, 세 언어의 긴 제목을 확인한다.
- 정적 비교 후 `npm run preview -- --port 4175`로 빌드를 열고 별도 터미널에서 `node scripts/check-loading.mjs 4175 VARIANT_ID`를 실행한다. 실제 탭과 첫 프레임 전환, 느린 연결, 재시도, 모션 축소를 점검한다. 단일 HTML을 배포하는 작품은 오프라인에서도 아이콘이 표시되는지 확인한다. 변경한 ID, 원본과 시점, 검증 결과와 남은 한계를 알린다.
