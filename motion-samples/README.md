# 모션 그래픽 샘플

코드로 만드는 모션 그래픽이 어디까지 가능한지 시험하는 단편 모음이다. 편마다 장르와 제작 기법이 다르다. 화면 글은 모두 영어이고, 소재는 [AIB](https://www.aib.vote)의 생각에서 가져온다. 같은 질문을 던지고, 여러 답을 비교하고, 직접 고른다.

영상 파일은 저장소에 넣지 않는다. 이 폴더에는 영상을 만드는 코드만 있다.

| 번호 | 작품 | 규격 | 기법 |
| --- | --- | --- | --- |
| 01 | 장르 변주 "Same question. Different answers." | 16.2초, 1920×1080, 60fps | Blender Cycles, Skia, NumPy 합성음 |

## 다시 만들기

macOS, Blender 5.2, FFmpeg, Python 3.14가 필요하다. 내려받은 도구와 중간 파일은 `~/.cache/motion-samples`에 둔다. 위치는 `MOTION_CACHE`로 바꾼다. 첫 명령은 스킬, Python 패키지, 글꼴을 합쳐 약 70MB를 내려받는다.

```bash
./setup.sh
./01-genre-shift/build.sh
```

결과는 `out/`에 생기며 Git에서 제외한다. 이미 만든 3D 프레임은 건너뛰므로 중간에 멈춰도 이어서 만들 수 있다. 장면 코드를 고쳤다면 `~/.cache/motion-samples/work/01/frames`에서 그 장면 폴더를 지운 뒤 다시 실행한다.

## 구성

- `common/`: 글자 윤곽 추출, Blender 장면 도우미, 색 보정, 소리 합성, 인코딩
- `번호-이름/`: 작품 하나. `timeline.py`의 프레임 번호를 그림과 소리가 함께 쓴다.

## 출처

- 글자 배치, 소리 합치기, 검수는 Leonxlnx의 [cinetic](https://github.com/Leonxlnx/cinetic)(MIT)에 들어 있는 Studio 스킬을 쓴다. 정해 둔 커밋을 내려받고 원본은 고치지 않는다. `common/lettering_fix.py`는 skia-python 144의 오류를 우회하고, 스킬의 세리프 글꼴 금지 규칙을 이 모음에서만 푼다.
- 이 모음은 cinetic의 소개 영상을 보고 시작했다. 그 영상의 화면과 소리는 쓰지 않았다.
- 글꼴은 Barlow, Barlow Condensed, Bricolage Grotesque, Geist Mono, Instrument Serif, Silkscreen이다. 모두 SIL Open Font License이며 [Google Fonts](https://github.com/google/fonts)에서 받는다.
- 소리는 전부 `common/synth.py`에서 계산한다. 녹음이나 샘플은 없다.

코드 라이선스는 [LICENSE](../LICENSE)를 따른다.
