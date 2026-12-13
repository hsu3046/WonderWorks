# 검색과 AI 답변을 위한 공개 정보

Wonderworks는 AIB Inc.의 작품 34개를 모은 갤러리다. Fruit Jelly는 귤과 수박을 독립적으로 열 수 있어 메인을 포함한 대표 URL이 36개다.

## 어떤 내용을 검색할 수 있나

- 메인 HTML에 작품명, 설명, 사용 기술, 조작 정보, 작품 링크와 소스 다운로드가 들어간다. 창작자 정보는 Credits and licenses에 모은다.
- 개별 화면은 캔버스 초기화 전에 작품 설명과 조작 안내를 제공한다. 귤과 Web Crawler는 한국어로 제공한다. JavaScript를 끄면 간단한 소개와 갤러리 링크가 남는다.
- About은 Three.js 렌더링과 일부 에셋의 Blender 작업, 개발 과정에서 사용한 OpenAI GPT Astra와 Anthropic Claude Fable을 구분해 설명한다. 각 모델의 버전이나 개별 작품의 사용 여부는 제작 기록이 확인된 범위에서만 추가한다. 모델 명칭은 [OpenAI](https://openai.com/index/introducing-gpt-6-3-astra/)와 [Anthropic](https://www.anthropic.com/claude/fable)에서 확인할 수 있다.
- [Google의 AI 검색 안내](https://developers.google.com/search/docs/appearance/ai-features)에 따라 독자가 읽을 수 있는 본문과 크롤링 가능한 링크를 우선한다. 검색 순위나 AI 인용 빈도는 이 빌드에서 측정하지 않는다.

## 구현과 확인

[discovery.ts](../projects/gallery/src/discovery.ts)는 카탈로그에서 canonical, Open Graph, Twitter 카드, JSON-LD, sitemap.xml, robots.txt와 보조 색인 llms.txt를 생성한다. 메인에는 Organization, WebSite, CollectionPage와 ItemList가 들어간다. 작품은 WebPage의 mainEntity로 CreativeWork를 연결한다. 쿼리로 지정한 미리보기나 설정은 새 대표 URL을 만들지 않는다.

실제 공개 도메인을 PUBLIC_SITE_URL로 지정한다. 지정하지 않으면 Vercel 프로덕션 도메인, 로컬 개발 주소 순으로 선택한다. [빌드 검증](../scripts/check-site.mjs)은 HTML과 공개 파일을 다시 읽어 카탈로그 순서, 자산 경로, 메타데이터와 색인 일치 여부를 확인한다.

```sh
PUBLIC_SITE_URL=https://wonderworks.vercel.app npm run build
node scripts/check-site.mjs
```

배포 후에는 Search Console의 URL 검사와 사이트맵 보고서에서 크롤링과 실제 대표 URL 선택을 확인할 수 있다.
