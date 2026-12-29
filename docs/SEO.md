# Wonderworks 검색과 제작 가이드

메인 3개(영어 `/`, 한국어 `/ko/`, 일본어 `/ja/`), 작품 화면 47개, 언어별 제작 가이드 목록 1개와 개별 가이드 46개를 합쳐 대표 URL은 191개다. Fruit Jelly는 두 화면에서 같은 탄성 원리를 다뤄 가이드 하나를 공유한다.

## 독자가 따라가는 경로

- 메인과 가이드 하단에서 언어를 바꿀 수 있다. 메인에서 언어를 전환하면 검색어와 선택한 태그, 보고 있던 위치를 유지한다. 검색어와 태그 조합은 별도의 대표 URL로 등록하지 않는다.
- 메인에 작품명, 설명, 기술, 조작 정보, 미리보기, GitHub 소스 링크와 Prompts 링크를 정적 HTML로 제공한다. 창작자 정보는 Credits and licenses에 모은다.
- 작품 화면에는 캔버스가 열리기 전부터 제목과 갤러리 복귀 링크가 있다. JavaScript가 꺼져 있으면 소개와 제작 가이드 링크를 표시한다.
- [제작 가이드 목록](../projects/gallery/src/workshop.ts)은 초보자가 한 가지 효과부터 실습할 수 있게 안내한다. [작품별 원고](../projects/gallery/src/lessons.ts)에 질문, 기술 원리, 소스 경로와 식별자, 첫 구현 지시문, 선택 가능한 후속 작업 두 가지와 결과 확인법이 있다. 소스 경로는 세 언어가 영어 원고의 것을 함께 쓴다. 예제는 전체 작품을 그대로 만드는 과정을 기록한 제작 로그와 구분한다.
- 각 가이드는 원작 체험, 코드, 출처와 관련 실습으로 이어진다. 텍스트와 링크는 JavaScript 없이도 읽을 수 있다. 복사 버튼은 권한이 없으면 해당 문장을 선택해 둔다.
- 스킬은 [Wonderworks Skills](https://github.com/hsu3046/wonderworks-skills)의 main 브랜치 ZIP으로 제공한다. 전체 프롬프트는 `/guides/prompts.md`, 개별 실습은 `/guides/{id}.md`로 제공한다. 한국어와 일본어는 `/ko/guides/`, `/ja/guides/` 아래에 같은 이름으로 있다. 이전 `/make/`, `/ko/make/`, `/ja/make/` 주소는 파일명과 쿼리를 유지하며 해당 언어의 가이드로 이동한다.

## 검색과 공유

메인 제목, 공유 이미지와 소셜 카드 제목에는 “Make interactive art with AI”를 쓴다. 가이드는 사용자가 만들고 싶은 효과를 질문으로 제시하고 기술과 원리를 본문에서 설명한다. LearningResource에는 화면에 보이는 기술, 영상과 GitHub 파일을 함께 연결한다. 복사하는 프롬프트에는 로컬에서도 외부 AI가 접근할 수 있게 공개 도메인의 MP4 주소를 넣는다. 가이드 내 재생에는 현재 사이트의 상대 경로를 쓴다.

[discovery.ts](../projects/gallery/src/discovery.ts)가 대표 URL과 Open Graph, Twitter 카드, JSON-LD, sitemap.xml, robots.txt, 보조 색인 llms.txt를 생성한다. 컬렉션에는 CollectionPage와 ItemList, 작품에는 CreativeWork, 가이드에는 LearningResource를 연결한다. AIB Inc.는 사이트 발행자다. 외부 창작자의 표기와 원본 코드의 권리는 각 항목에 따로 표시한다.

[Google AI 검색 가이드](https://developers.google.com/search/docs/appearance/ai-features)와 [구조화 데이터 정책](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)을 참고해 독자가 볼 수 있는 본문, 내부 링크, 실제 페이지와 일치하는 구조화 데이터를 우선했다. 검색 순위와 AI 답변 인용 여부는 로컬 테스트로 확인할 수 없다.

## 한국어와 일본어

- [locales](../projects/gallery/src/locales) 폴더의 `en.ts`, `ko.ts`, `ja.ts`가 메인 화면과 제작 가이드의 모든 문구를 가진다. 가이드 원고는 `lessons.ko.ts`, `lessons.ja.ts`에 있다. [index.html](../projects/gallery/index.html)에는 이름만 있고, 빌드가 언어마다 정적 HTML 한 벌을 만든다. 번역한 글도 JavaScript 없이 읽힌다.
- 같은 화면의 세 언어는 `hreflang`으로 서로를 가리키고 sitemap에도 같은 관계를 적는다. 대표 주소는 각자 자기 주소다. 브라우저 언어나 접속 국가를 보고 자동으로 옮기지 않는다. 검색 로봇이 한 언어만 보게 될 수 있기 때문이다.
- 태그 주소(`?tag=Water`)는 모든 언어에서 영어 이름을 쓴다. 언어를 바꿔도 고른 태그가 유지된다.
- 메인 화면과 제작 가이드는 마지막으로 본 언어를 브라우저의 `ww-language`에 적어 둔다. 작품 화면은 이 값을 읽어 제목, 이동 버튼, 안내 문장과 공용 버튼을 같은 언어로 바꾼다. 작품 안의 조작 화면은 아직 영어다. 번역한 요소에는 저마다 `lang`을 적어 화면 낭독기가 맞는 발음으로 읽게 한다.
- 새 작품은 번역이 없으면 영어로 나온다. `npm run check:release`가 번역이 없거나 항목 수가 달라진 작품을 알려 준다.

## 영상과 날짜

- 미리보기 영상은 제작 가이드 화면에서 재생된다. 검색 엔진은 화면에 보이지 않는 영상을 색인하지 않으므로 `VideoObject`와 sitemap의 영상 항목도 가이드 화면에만 둔다. 작품 화면은 공유 카드에 쓰이는 `og:video`만 가진다.
- 재생 버튼을 누르기 전에는 영상을 내려받지 않는다.
- `npm run update:dates`가 작품별 마지막 수정일, 영상의 첫 게시일·길이·크기를 [dates.json](../projects/gallery/src/dates.json)에 기록한다. 배포 환경에는 Git 기록과 ffprobe가 없으므로 작품이나 영상을 바꾼 뒤 이 명령을 실행하고 결과를 함께 커밋한다. 기록이 없는 작품이 있으면 빌드가 멈추고 이 명령을 안내한다.
- sitemap의 `lastmod`는 작품 폴더가 바뀐 날짜다. 공용 화면 요소만 바뀐 경우에는 갱신하지 않는다.

## 검증

기본 공개 주소는 https://wonderworks.aib.vote 이며 다른 도메인을 쓸 때는 빌드 환경의 PUBLIC_SITE_URL을 바꾼다. 호스트별 설정은 [배포 문서](DEPLOYMENT.md)를 참고한다.

```sh
npm run check:release
```

[정적 검사](../scripts/check-site.mjs)가 대표 URL과 메타데이터, 실습 원고, 다운로드, 사이트맵을 비교하고 세 언어의 작품, 링크, 태그가 같은지 확인한다. [브라우저 검사](../scripts/check-workshop.mjs)는 모바일 줄바꿈, 시연 영상 41개 재생, 영어 프롬프트 120개 복사, 권한 거부 시 선택 동작과 JavaScript 비활성화를 확인한다.
