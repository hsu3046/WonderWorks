# Wonderworks 꽃 에셋

[TreeGen Studio](https://samg-coder.github.io/ProcThreeTree/)의 [v2.12.1 소스](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.12.1)에서 3D 야생화 생성기와 프리셋 92개를 가져왔다. 같은 프리셋도 시드, 밀도, 높이, 색과 개화 상태를 바꿀 수 있다. GLB로는 기본 군락 92개와 Koi Pond용 붓꽃 한 송이를 제공한다. 세부 출처와 MIT 고지는 프로젝트의 `vendor/treegen/README.md`와 `public/TreeGen-LICENSE.txt`에 있다.

![실제 GLB에서 렌더링한 꽃 12개](flowers-preview.webp)

위에서부터 왼쪽에서 오른쪽으로 읽는다.

| 줄 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| 1 | Stillwater Iris | Blood Iris | Yellow Flag Iris | Japanese Primrose |
| 2 | Garden Cosmos | Cornflower | Common Poppy | English Bluebell |
| 3 | Japanese Anemone | Alpine Aster | Japanese Trout Lily | African Lily |

## Koi Pond에 적용한 부분

`src/bank-iris.ts`에서 Blood Iris를 한 줄기로 생성한다. `src/planting.ts`가 기존 여섯 군락에 세 송이씩 심는다. 바람은 정점의 뿌리 기준 높이를 따르므로 잎과 줄기, 꽃잎이 이어진다. 색은 정점에 기록하고 별도 텍스처는 요청하지 않는다. 수련, 개구리, 수국, 철쭉과 물고기는 기존 구현을 유지했다.

- 변경 전후 식재 모듈을 같은 시드로 실행해 18개 뿌리 좌표가 모두 일치함을 확인했다. 붓꽃의 인스턴스 메시 수는 3개에서 1개로 줄었다.
- 한 송이는 1,908삼각형이다. 18송이의 합은 7,560개에서 34,344개로 늘었다. `createPlanting` 기준 전체는 1,812,292개에서 1,839,076개로 약 1.48% 증가했다. 화면에 보이는 삼각형 수와 프레임 시간은 카메라와 렌더 패스에 따라 달라진다.
- 전체 프리셋 생성 검사와 내보낸 GLB 93개 재로딩을 통과했다. 카탈로그는 GLB의 정점 색상과 형상을 직교 투영한다. 실제 연못의 조명과 반사, 바람, 모바일 프레임은 브라우저에서 추가 확인이 필요하다.

## 2026-12-14에 추가한 꽃

Koi Pond의 기존 붓꽃 18송이 주변에 17개 군락을 심었다. 일본앵초 9줄기, 용담 15줄기, 일본아네모네 20줄기, 피나물 12줄기, 얼레지 12줄기다. 다리 입구와 석등을 피하고 식재 난수는 기존 나무와 분리했다. 추가된 다섯 종류는 각각 하나의 인스턴스 메시로 묶었다. 식재 모듈에는 삼각형 259,696개가 추가돼 총 2,098,772개가 됐다.

Through the Seasons는 계절별 세 종 외에 TreeGen의 Common Poppy, Oxeye Daisy, Alpine Aster를 경량화해 16,777줄기를 심었다. 세 군락은 아홉 가지 기본색으로 나뉘며 나무 밑에서 경사면까지 이어진다. 개화 시기가 겹치고 눈이 쌓이면 사라진다.

Bouquet in Code는 TreeGen의 Barberton Daisy, Chinese Pink, Golden Peruvian Lily, Garden Cosmos를 꽃잎부터 줄기와 잎까지 그대로 사용한다. 혼합 꽃다발에는 네 가지 꽃이 모두 들어간다. 기존 공유 주소는 같은 번호의 새 꽃다발을 연다. 꽃다발에 쓰는 세 색으로 화면과 PNG의 QR 그라데이션을 만든다.

## 다섯 작품 미리보기

![Koi Pond](pond-card.jpg)
![Through the Seasons](foliage-card.jpg)
![Bouquet in Code](bloom-card.jpg)

![When the Maples Burn](golden-temple-card.jpg)
![A Bubble’s Journey](shabon-card.jpg)

다섯 작품의 표지는 로컬 미리보기에서 촬영했다.

| 작품 | 적용 내용 | 확인 방법 |
| --- | --- | --- |
| Koi Pond | 붓꽃과 일본 야생화 5종 | `?flowers`로 첫 군락을 가까이 본다. |
| Through the Seasons | 계절별 대표 꽃과 아홉 가지 색의 들꽃이 함께 핀다. | `?flowers&auto=0&year=.54`로 여름을 고정한다. 봄은 .29, 가을은 .79, 겨울은 .06이다. |
| Bouquet in Code | 거베라, 패랭이꽃, 알스트로메리아, 코스모스와 혼합 꽃다발을 고른다. | `#template=4`에서 꽃을 눌러 QR로 전환한다. |
| When the Maples Burn | 연못 가장자리의 돌담과 다리, 촬영 경로를 피해 붓꽃, 일본앵초, 용담과 일본아네모네를 심었다. | `?mode=dev&cam=2.06,1.05,31.37&look=.72,.34,33.85`로 남쪽 둑을 본다. |
| A Bubble’s Journey | 길가의 풀밭에 Japanese Wood Poppy와 Japanese Trout Lily를 투명 텍스처로 배치했다. | `?flowers`에서 길가를 바라보며 시작한다. |

저장소 루트에서 다음 명령으로 꽃 모델과 독립 실행용 장면을 다시 만든다. FFmpeg가 필요하다. Bouquet in Code의 썸네일과 미리보기만 다시 만들 때는 `node projects/bloom/flower-icons.mjs`와 `node scripts/flower-preview.mjs bloom`을 실행한다.

```sh
node projects/pond/flower-kit/studies.mjs
node projects/bloom/flower-icons.mjs
node scripts/flower-preview.mjs
```

`local-assets/flower-test/index.html`을 브라우저에서 직접 열 수 있다. HTTP로 보려면 해당 폴더에서 `python3 -m http.server 4198 --bind 127.0.0.1`을 실행하고 `http://127.0.0.1:4198/`을 연다.

## 재사용

저장소 루트에서 아래 명령을 실행하면 기존 도구와 Three.js로 파일을 다시 만들 수 있다. 카탈로그 생성에는 cwebp가 필요하다. 각 GLB의 학명, 서식지 태그, 시드, 줄기 수, 삼각형 수와 크기는 manifest.json에 있다. 군락마다 높이가 달라 미리보기 크기와 실제 배치 크기는 다르다.

```sh
cd projects/pond
node flower-kit/export.mjs ../../local-assets/treegen
node flower-kit/catalog.mjs ../../local-assets/treegen
```

`local-assets/treegen/flowers.html`을 열고 영문 이름이나 학명을 검색하거나 서식지로 좁힌다. 꽃을 선택하면 옆의 models 폴더에 있는 GLB를 받는다. 다른 프로젝트로 옮길 때는 TreeGen-LICENSE.txt도 함께 둔다. 대량 배치 전에는 manifest.json의 삼각형 수를 보고 한 줄기 또는 저밀도 버전을 만든다.
