# 모션 그래픽 샘플

코드로 만드는 모션 그래픽이 어디까지 가능한지 시험하는 단편 모음이다. 편마다 장르와 제작 기법이 다르다. 화면 글은 모두 영어이고, 소재는 [AIB](https://www.aib.vote)의 생각에서 가져온다. 같은 질문을 던지고, 여러 답을 비교하고, 직접 고른다.

이 폴더에는 영상을 만드는 코드만 있고, 완성본은 저장소에 넣지 않는다. 웹용으로 줄인 영상과 스무 편을 보는 페이지는 [projects/motion-reel](../projects/motion-reel/README.md)에 있다.

| 번호 | 작품 | 규격 | 기법 |
| --- | --- | --- | --- |
| 01 | 장르 변주 "Same question. Different answers." | 16.2초, 1920×1080, 60fps | Blender Cycles, Skia |
| 02 | 재질 변화 "Choose" | 10초, 1920×1080, 60fps | 광선 추적 셰이더: 얼음, 네온, 크롬, 펠트, 금, 대리석 |
| 03 | 로고 등장 열 가지 "aib." | 10초, 1080×1080, 60fps | 벡터, 거리장, 격자, 색 분리 |
| 04 | 착시 조형물 "It depends where you stand." | 10초, 1920×1080, 60fps | 두 글자를 함께 만족하는 조각 계산, 광선 추적 셰이더 |
| 05 | 설명 영상 "Hide the names. Pick one. Now look." | 14초, 1920×1080, 60fps | 세 가지 잉크를 겹치는 리소그래프 인쇄 흉내 |
| 06 | 데이터 이야기 | 12초, 1920×1080, 60fps | 실제 비율대로 그린 조사 수치 |
| 07 | 화면 전환 "One document. Every view." | 12초, 1920×1080, 60fps | 같은 물체가 자리만 바꾸는 배치 전환 |
| 08 | 스포츠 중계 그래픽 "New Leader" | 10초, 1920×1080, 60fps | 원근 카메라를 단 평면 그래픽. 수치는 모두 지어낸 값 |
| 09 | 무한 확대 "Look closer." | 14초, 1920×1080, 60fps | 서로를 품은 벡터 그림 여섯 장, 끝과 처음이 이어짐 |
| 10 | 파괴 "Keep what holds." | 8초, 1920×1080, 60fps | 보로노이 분할, 강체 물리, 조각마다 빛이 꺾이는 유리 추적 |
| 11 | 실사 "Imagine a moment that doesn’t exist yet." | 10초, 1920×1080, 24fps | 암실 광선 추적, 물결이 모으는 빛, 구름과 고래 |
| 12 | 3D 캐릭터 글자 "Boing!" | 8초, 1080×1920, 60fps | 스프링으로 움직이는 장난감, 광선 추적 셰이더 |
| 13 | 유체 "How do you feel?" | 10초, 1080×1920, 60fps | 그래픽 카드로 푸는 유체 |
| 14 | 수식 공간 "Breathe in. Breathe out." | 12초 반복, 1920×1080, 60fps | 프랙털 거리장, 자취를 남기는 빛 |
| 15 | 음악 시각화 | 16초, 1920×1080, 60fps | 악보 한 벌로 소리와 그림을 함께 만듦 |
| 16 | 한 줄 자수 "One line" | 14초, 1920×1080, 60fps | 한 번도 끊기지 않는 실, 천의 짜임 |
| 17 | 종이 스톱모션 | 10초, 1920×1080, 24fps(그림은 초당 12장) | 오린 종이, 등불 하나의 그림자 |
| 18 | 무성 단편, 파란 점 둘 | 14초, 1920×1080, 60fps | 거리장 두 개의 무게와 탄성 |
| 19 | 드라마 오프닝 "The AI Divide" | 18초, 1920×804, 24fps | 광선 추적 셰이더, 안개와 빛줄기. 실제로 있는 드라마가 아님 |
| 20 | 8비트 격투 게임 | 10초, 1440×1080, 60fps | 288×216 픽셀 그림, 브라운관 |

편마다 잘된 점과 모자란 점은 [RESULTS.md](RESULTS.md)에 적었다.

## 다시 만들기

macOS, Blender 5.2, FFmpeg, Python 3.14가 필요하다. 내려받은 도구와 중간 파일은 `~/.cache/motion-samples`에 둔다. 위치는 `MOTION_CACHE`로 바꾼다. 첫 명령은 스킬, Python 패키지, 글꼴을 합쳐 약 70MB를 내려받는다.

```bash
./setup.sh
./01-genre-shift/build.sh                                      # 1번
~/.cache/motion-samples/venv/bin/python common/run.py 05 --final   # 2번부터 20번까지. 번호는 두 자리로 쓴다
```

`--at 0,120,300`은 고른 프레임만 한 장에 모아 보여 주고, `--sound`는 소리만 만든다. `scene.py`가 있는 편은 Blender를 창 없이 띄워 그래픽 카드로 그린다.

결과는 `out/`에 생기며 Git에서 제외한다. 1번은 이미 만든 3D 프레임을 건너뛰므로 중간에 멈춰도 같은 명령으로 이어서 만든다. 2번부터는 `--final --resume`이 완성된 프레임을 남기고 나머지만 그리고, `--final --redo 100-160`은 그 구간만 다시 그린다. 1번의 장면 코드를 고쳤다면 `~/.cache/motion-samples/work/01/frames`에서 그 장면 폴더를 지운 뒤 다시 실행한다.

## 구성

- `common/`: 글자 윤곽 추출, Blender 장면 도우미, 색 보정, 소리 합성, 인코딩
- `번호-이름/`: 작품 하나. `movie.py`에 화면과 소리가 있고, 그래픽 카드로 그리는 편은 `scene.py`가 더 있다. 1번만 `timeline.py`와 장면별 파일로 나뉜다.
- 프레임 번호를 그림과 소리가 함께 쓴다.

## 출처

- 글자 배치, 소리 합치기, 검수는 Leonxlnx의 [cinetic](https://github.com/Leonxlnx/cinetic)(MIT)에 들어 있는 Studio 스킬을 쓴다. 정해 둔 커밋을 내려받고 원본은 고치지 않는다. `common/lettering_fix.py`는 skia-python 144의 오류를 우회하고, 스킬의 세리프 글꼴 금지 규칙을 이 모음에서만 푼다.
- 이 모음은 cinetic의 소개 영상을 보고 시작했다. 그 영상의 화면과 소리는 쓰지 않았다.
- 6번의 수치는 한국은행 [BOK 이슈노트 제2026-29호](https://www.bok.or.kr/portal/bbs/P0002353/view.do?nttId=11066699&menuNo=200433)(2026년 11월 17일)에서 확인했다. 만 18~64세 취업자 가운데 업무에 생성형 AI를 쓰는 비율은 51.8%에서 66.5%로 늘었다. 지난 한 주 동안 업무에 쓴 사람은 일하는 시간을 9.2% 줄였다고 답했다. 화면의 "3.7 hours"는 이 비율을 주 40시간에 곱한 값이다.
- 글꼴은 Barlow, Barlow Condensed, Bricolage Grotesque, Geist Mono, Instrument Serif, Silkscreen이다. 모두 SIL Open Font License이며 [Google Fonts](https://github.com/google/fonts)에서 받는다.
- 소리는 전부 `common/synth.py`에서 계산한다. 녹음이나 샘플은 없다.

코드 라이선스는 [LICENSE](../LICENSE)를 따른다.
