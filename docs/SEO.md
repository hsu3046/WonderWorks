# Wonderworks 검색과 제작 가이드

메인 1개, 작품 화면 37개, 제작 가이드 목록 1개, 개별 가이드 36개를 합쳐 대표 URL은 75개다. Fruit Jelly는 두 화면에서 같은 탄성 원리를 다뤄 가이드 하나를 공유한다.

## 독자가 따라가는 경로

- 메인에 작품명, 설명, 기술, 조작 정보, 미리보기, GitHub 소스 링크와 Prompts 링크를 정적 HTML로 제공한다. 창작자 정보는 Credits and licenses에 모은다.
- 작품 화면에는 캔버스가 열리기 전부터 제목과 갤러리 복귀 링크가 있다. 기본 조작 안내는 영어다. JavaScript가 꺼져 있으면 소개와 제작 가이드 링크를 표시한다.
- [제작 가이드 목록](../projects/gallery/src/workshop.ts)은 초보자가 한 가지 효과부터 실습할 수 있게 안내한다. [작품별 원고](../projects/gallery/src/lessons.ts)에 질문, 기술 원리, 소스 경로와 식별자, 첫 구현 지시문, 선택 가능한 후속 작업 두 가지와 결과 확인법이 있다. 예제는 전체 작품을 그대로 만드는 과정을 기록한 제작 로그와 구분한다.
- 각 가이드는 원작 체험, 코드, 출처와 관련 실습으로 이어진다. 텍스트와 링크는 JavaScript 없이도 읽을 수 있다. 복사 버튼은 권한이 없으면 해당 문장을 선택해 둔다.
- 공통 스킬은 `/make/wonderworks-motion/SKILL.md`, 전체 프롬프트는 `/make/prompts.md`, 개별 실습은 `/make/{id}.md`로 제공한다.

## 검색과 공유

메인 제목, 공유 이미지와 소셜 카드 제목에는 “Make interactive art with AI”를 쓴다. 가이드는 사용자가 만들고 싶은 효과를 질문으로 제시하고 기술과 원리를 본문에서 설명한다. LearningResource에는 화면에 보이는 기술, 영상과 GitHub 파일을 함께 연결한다. 복사하는 프롬프트에는 로컬에서도 외부 AI가 접근할 수 있게 공개 도메인의 MP4 주소를 넣는다. 가이드 내 재생에는 현재 사이트의 상대 경로를 쓴다.

[discovery.ts](../projects/gallery/src/discovery.ts)가 대표 URL과 Open Graph, Twitter 카드, JSON-LD, sitemap.xml, robots.txt, 보조 색인 llms.txt를 생성한다. 컬렉션에는 CollectionPage와 ItemList, 작품에는 CreativeWork, 가이드에는 LearningResource를 연결한다. AIB Inc.는 사이트 발행자다. 외부 창작자의 표기와 원본 코드의 권리는 각 항목에 따로 표시한다.

[Google AI 검색 가이드](https://developers.google.com/search/docs/appearance/ai-features)와 [구조화 데이터 정책](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)을 참고해 독자가 볼 수 있는 본문, 내부 링크, 실제 페이지와 일치하는 구조화 데이터를 우선했다. 검색 순위와 AI 답변 인용 여부는 로컬 테스트로 확인할 수 없다.

## 검증

기본 공개 주소는 https://wonderworks.aib.vote 이며 다른 도메인을 쓸 때는 빌드 환경의 PUBLIC_SITE_URL을 바꾼다. 호스트별 설정은 [배포 문서](DEPLOYMENT.md)를 참고한다.

```sh
npm run check:release
```

[정적 검사](../scripts/check-site.mjs)가 대표 URL과 메타데이터, 실습 원고, 다운로드, 사이트맵을 비교한다. [브라우저 검사](../scripts/check-workshop.mjs)는 모바일 줄바꿈, 데모 36개 재생, 프롬프트 108개 복사, 권한 거부 시 선택 동작과 JavaScript 비활성화를 확인한다.
