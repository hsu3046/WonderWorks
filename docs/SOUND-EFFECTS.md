# 효과음 만드는 방법

이 문서는 작품의 효과음을 녹음이나 생성음으로 바꿀 때 쓰는 절차다. 2026년 12월 26일에 소리 열 가지로 해 본 결과와, 그때 실제로 돌린 요청문·명령·코드를 담았다. 가격과 약관은 그날 기준이므로 다시 만들 때 확인한다.

음악은 다루지 않는다. 음악의 출처와 조건은 [SOURCE_NOTICE](../projects/gallery/SOURCE_NOTICE.md#music-and-sound)에 있다.

## 한눈에 보기

1. **재질이 들리는 소리는 녹음이나 생성음으로 바꾼다.** 총, 유리, 금속, 나무, 물, 목소리가 여기에 든다.
2. **CC0 녹음을 먼저 찾는다.** 무료이고, 공개 저장소에 올려도 문제가 없다.
3. **없는 소리만 생성한다.** Mirelo SFX 2.0을 쓰고, 목소리는 Seed Audio 1.5를 쓴다.
4. **속도나 거리에 따라 계속 변하는 소리는 코드로 남긴다.** 바람, 휙 지나가는 소리, 화면 조작음, 음정을 맞추는 종이 그렇다.
5. **마지막 선택은 사람이 귀로 한다.** 측정값은 못 쓸 것을 거르는 데만 쓴다.

지금은 비용 때문에 새로 만들지 않기로 했다. 만들어 둔 소리와 작품에 넣은 상태는 [목록](#만들어-둔-소리)에 있다.

## 청취 시험에서 알게 된 것

같은 소리를 세 가지 방법으로 준비해 크기를 맞추고, 순서를 섞고, 이름을 가린 채 들었다.

| 소리 | 고른 것 | 덧붙인 의견 |
| --- | --- | --- |
| 총소리 | CC0 녹음 | |
| 탄피가 떨어지는 소리 | Mirelo | |
| 유리에 맞는 소리 | Mirelo | |
| 스케이트보드 착지 | Mirelo | |
| 스케이트보드 바퀴 | Mirelo | CC0도 좋음 |
| 레일 그라인드 | Mirelo | |
| 폭포 | Mirelo | |
| 비 | Mirelo | |
| 처마 끝 작은 종 | CC0 녹음 | 큰 종이라면 Mirelo가 가장 나음 |
| 좀비 신음 | Seed Audio | CC0도 좋음 |

- 코드로 합성한 소리는 하나도 뽑히지 않았다. 다만 신음은 원래 소리가 없어서 비교 대상에 합성음이 없었다.
- 한 사람이 들은 결과다. 다른 사람이 들으면 달라질 수 있다.
- 시험에 올린 생성음은 파형과 측정값만 보고 골랐다. 나머지 변형은 아직 아무도 듣지 않았다.

## 소리를 어디에서 구하나

### 공개 저장소에 넣을 수 있는지부터 본다

이 저장소는 공개다. 소리 파일을 올리면 누구나 따로 내려받을 수 있다. 그래서 음질보다 재배포 조건을 먼저 확인한다.

| 출처 | 저장소에 넣기 | 알아 둘 점 |
| --- | --- | --- |
| [BigSoundBank](https://bigsoundbank.com/licenses.html) | 가능 | CC0. 재배포를 명시적으로 허용한다 |
| [Freesound](https://freesound.org/help/faq/)의 CC0 소리 | 가능 | 소리마다 라이선스가 다르다. 각 페이지에서 CC0 표시를 확인한다 |
| [Kenney](https://kenney.nl/assets/interface-sounds) | 가능 | CC0. 화면음과 충돌음 |
| Freesound의 [CC BY](https://creativecommons.org/licenses/by/4.0/legalcode.en) 소리 | 가능 | 만든 사람, 라이선스, 링크, 고친 내용을 적는다 |
| Mirelo SFX, Seed Audio (Higgsfield) | 조건부 | [별도 안내문](#8-출처를-적는다)이 필요하다. 아래의 미확인 사항을 함께 읽는다 |
| Stable Audio 3 | 조건부 | 회사와 계열사의 연매출이 100만 달러 이하이고 등록해야 한다. 확인 전에는 쓰지 않는다 |
| ElevenLabs 효과음 | 불가 | [약관](https://elevenlabs.io/creative-terms)이 효과음을 따로 떨어진 파일로 제공하는 것을 금지한다 |
| Higgsfield 안의 Epidemic Sound | 불가 | 내려받기 한 번이 영상 하나에만 허용된다 |
| Sonniss, BOOM, Pixabay, Mixkit 등 | 불가 | 자르거나 겹쳐도 파일 자체의 재배포는 금지한다 |

실수하기 쉬운 곳이 하나 있다. Higgsfield의 효과음 검색(`search_sound_effects`, `/sfx`)은 Epidemic Sound 녹음을 먼저 찾아 준다. 생성할 때는 `generate_audio`에 Mirelo 모델 이름을 직접 적는다.

**확인하지 못한 것:** [Higgsfield 약관](https://higgsfield.ai/terms-of-use-agreement) 5.2(iv)는 다른 사람이 결과물로 AI를 학습시키도록 허락하지 말라고 한다. [GitHub 약관](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) D.4에는 올린 내용을 GitHub의 AI 기능에 쓰는 허락이 들어 있다. 두 조항이 부딪치는지는 업체의 답을 받지 못했다. CC0 녹음과 코드로 만든 소리에는 이 문제가 없다. 이 문서의 라이선스 판단은 법률 자문이 아니다.

### 소리 종류별 첫 선택

| 소리 | 먼저 쓸 방법 | 재생할 때 |
| --- | --- | --- |
| 총소리 | CC0 녹음 | 울림은 작품의 방 효과로 더한다 |
| 탄피, 유리, 부딪히는 소리 | Mirelo, 변형 4개 | 변형을 번갈아 쓴다 |
| 발소리, 보드 착지 | Mirelo, 변형 4개 | 세기에 따라 크기를 바꾼다 |
| 바퀴, 그라인드 | Mirelo, 이어지는 소리 | 속도에 따라 크기와 재생 속도를 바꾼다 |
| 폭포, 비, 강 | CC0와 Mirelo를 모두 들어 본다 | 이음매 없이 반복한다 |
| 작은 종 | CC0 녹음 | 음악과 음정을 맞춰야 하면 코드로 만든다 |
| 신음, 짧은 외침 | Seed Audio와 CC0 | 두 가지를 섞어 변형으로 쓴다 |
| 바람, 조작음 | 코드로 유지 | [공용 믹서](COLLECTION.md)의 `noise`와 `strike` |

## 만드는 순서

### 1. 소리 목록을 만든다

작품마다 표를 하나 만든다. 칸은 소리 이름, 언제 나는지, 한 번 나는지 이어지는지, 필요한 변형 수, 길이다. 한 번 나는 소리는 변형 3~4개, 이어지는 소리는 1~2개면 된다. 상태에 따라 계속 변하는 소리는 표에서 뺀다.

### 2. CC0 녹음을 찾는다

- BigSoundBank는 검색해서 받는다. 페이지마다 번호와 CC0 표시가 있다.
- Freesound는 검색 주소에 `f=license:"Creative Commons 0"`을 붙인다. 한꺼번에 여러 번 열면 429 오류로 막히므로 5초 이상 간격을 둔다.
- Freesound의 [API는 비영리 목적에만 무료](https://freesound.org/docs/api/terms_of_use.html)다. 웹사이트에서 골라 받는다. 로그인하지 않으면 압축된 미리듣기만 받을 수 있고, 원본은 로그인해야 한다.
- 녹음 장비와 장소를 적어 둔 소리를 고른다. 배경에 말소리, 음악, 차 소리가 없는지 듣는다.
- **받은 날 각 페이지에서 CC0 표시를 직접 확인하고** 주소, 만든 사람, 날짜를 적는다. 검색 결과의 표시만 믿지 않는다.

### 3. 없는 소리만 생성한다

**요청문은 영어로, 사건 하나만 적는다.** 다음 순서로 쓴다.

1. 무엇이 무엇에 닿는가: 주체, 재질, 바닥
2. 어떻게 나는가: 한 번, 이어짐, 세기, 끝나는 모양
3. 어디에서 듣는가: `close microphone, dry`처럼 마이크 거리와 울림
4. 빼고 싶은 것은 `negative_prompt`에 따로 적는다: `music, voice, reverb`

울림은 넣지 않는다. 방의 울림은 작품에서 더해야 장소와 맞는다.

시험에 쓴 요청문은 다음과 같다. 모두 모델은 `mirelo_text_to_sfx_2`, 형식은 `wav`다.

| 소리 | 길이 × 변형 | 요청문 | 뺄 것 |
| --- | --- | --- | --- |
| 총소리 | 2초 × 4 | A single 9mm pistol shot, close microphone, dry, sharp crack with a short low thump | music, voice, reverb, several shots |
| 탄피 | 2초 × 4 | One small brass 9mm bullet casing drops on a hard ceramic tile floor, bounces a few times and settles, close microphone, dry | music, voice, gunshot, reverb |
| 유리 | 3초 × 4 | A bullet breaks a glass window pane: one sharp crack, the pane shatters and small shards fall on a tile floor, close, dry | music, voice, gunshot |
| 보드 착지 | 2초 × 4 | A skateboard lands on smooth concrete after a jump: four urethane wheels and the wooden deck hit at once with one hard clack, then a very short roll, close microphone, outdoors | music, voice, reverb, crowd |
| 바퀴 | 8초 × 2 | A skateboard rolls steadily at medium speed on smooth concrete, urethane wheels, low rumble with fine grain and soft clicks over the slab joints, close microphone | music, voice, engine, wind, crowd |
| 그라인드 | 3초 × 4 | Metal skateboard trucks grind along a steel rail, one continuous scraping metallic grind, close microphone, outdoors | music, voice, crowd, power tool |
| 폭포 | 12초 × 2 | A tall waterfall drops into a pool, heard from about twenty metres away in a green valley, steady, full and deep with light spray | music, voice, birds, static hiss |
| 비 | 12초 × 2 | Steady moderate rain falls on garden leaves and soil, soft and natural, single drops can be heard close by | music, voice, thunder, wind, static hiss |
| 작은 종 | 4초 × 4 | One small bronze Japanese temple wind bell under the eaves is struck once by its clapper, clear and slightly uneven ring, long natural decay | music, melody, voice, several bells |
| 좀비 신음 | 3초 × 4 | One low hoarse zombie groan from an adult man, wet throat, breathy and menacing, close microphone | music, words, speech, reverb, scream |

목소리는 Seed Audio로도 만들었다. 모델은 `seed_audio_1_5`다. 뺄 것을 적는 칸이 없으므로 요청문 앞에 적는다.

> Sound effect only, no words and no music: one low hoarse zombie groan from an adult man, wet throat, breathy and menacing, close microphone, about three seconds

**두 모델의 차이**

| | Mirelo SFX 2.0 | Seed Audio 1.5 |
| --- | --- | --- |
| 모델 이름 | `mirelo_text_to_sfx_2` | `seed_audio_1_5` |
| 길이 | `duration`에 0.1~600초 | 요청문에 적는다. 정확히 지켜지지 않는다 |
| 변형 | `num_variants` 1~4 | `batch_size` 1~4 |
| 받은 파일 | 48kHz, 24비트, 한 채널 | 44.1kHz, 두 채널 |
| 실제 비용 | 1초에 0.475크레딧 | 3.5초짜리 하나에 0.88크레딧 |

**돈을 아끼는 방법**

- 비용은 길이와 변형 수에 비례한다. 2초 × 4개는 3.8, 12초 × 2개는 11.4크레딧이었다. 짧은 소리는 2초면 넉넉하다.
- 만들기 전에 `estimate_audio_cost`로 견적을 받는다. 모델 이름이 정확해야 한다. `seed_audio`는 옛 1.0 모델이라 값이 다르게 나온다.
- 배경음이 비싸다. 12초 하나를 만들어 반복하고, 변화는 작품에서 크기와 음색으로 준다.
- 한 번에 다 만들지 않는다. 소리마다 한 묶음을 듣고, 못 쓸 때만 요청문을 고쳐 다시 만든다.

**겪은 문제**

- 요금제에 따라 한꺼번에 두 요청까지만 받는다. 열한 개를 보냈더니 아홉 개가 거절됐고, 크레딧이 남았는데도 `Out of credits`라고 나왔다. 두 개씩 나눠 보내고, 끝난 뒤 다음을 보낸다. 잔액은 `balance`로 확인한다.
- 같은 `seed`를 넣어도 [같은 소리가 다시 나오지 않는다](https://docs.comfy.org/built-in-nodes/MireloTextToSFX.md). 결과를 받는 즉시 저장한다.
- 첫소리가 나오는 시점이 제각각이다. 보드 착지 네 개는 0.01초, 0.43초, 1.27초, 0.10초에 시작했다. 그대로 쓰면 화면과 어긋나므로 반드시 앞을 자른다.
- 받은 주소에는 서명이 들어 있다. 문서나 커밋에 붙이지 않는다.

### 4. 측정해서 거른다

아래 명령은 ffmpeg 8.0.1에서 확인했다.

```sh
# 첫소리가 나오는 시점. silence_start가 0이면 silence_end가 그 시점이고, 0이 아니면 바로 시작하는 소리다.
ffmpeg -hide_banner -nostats -i in.wav -af "silencedetect=n=-40dB:d=0.005" -f null - 2>&1 | grep -oE "silence_(start|end): [0-9.]+" | head -2

# 가장 큰 0.4초의 크기(LUFS). 짧은 소리는 끝에 무음 1초를 붙여야 값이 나온다.
ffmpeg -hide_banner -nostats -i in.wav -af "apad=pad_dur=1,ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=-" -f null - 2>/dev/null | grep -o "M=.*" | cut -d= -f2 | sort -g | tail -1

# 순간 최고 크기
ffmpeg -hide_banner -nostats -i in.wav -af "ebur128=peak=true" -f null - 2>&1 | grep "Peak:"
```

| 검사 | 기준 |
| --- | --- |
| 자른 뒤 앞쪽 무음 | 5밀리초 미만 |
| 순간 최고 크기 | −1dB 이하 |
| 변형끼리의 크기 차이 | 1.5 LU 이내 |
| 한 번 나는 소리의 끝 | 마지막 50밀리초가 거의 무음 |
| 반복 이음매 | 앞뒤 크기 차이 1dB 이하, 튀는 소리 없음 |

기준은 우리가 정한 값이다. Mirelo로 만든 보드 착지 네 개는 최고 크기가 모두 −1dB였지만 귀에 들리는 크기는 −19.6에서 −25.8 LUFS까지 달랐다. 최고 크기만 맞추면 변형끼리 크기가 다르게 들린다.

### 5. 귀로 고른다

글과 소리가 맞는지 재는 자동 점수는 사람의 평가와 [약하게만 맞는다](https://arxiv.org/html/2506.23553v3). 그래서 이 단계는 건너뛰지 않는다.

1. 후보마다 **작품과 같은 울림**을 입힌다. 울림이 없는 소리와 있는 소리를 비교하면 울림을 고르게 된다. 작품의 소리 코드를 `OfflineAudioContext`에서 돌리면 화면 없이 녹음할 수 있다.
2. 가장 큰 0.4초를 기준으로 크기를 맞춘다. 큰 소리가 좋게 들리기 때문이다.
3. 지금 소리를 후보에 넣는다. 지금 소리가 이기면 바꾸지 않는다.
4. 순서를 섞고 이름을 가린다. 고른 뒤에 무엇이었는지 보여 준다.
5. 메모 칸을 둔다. "둘 다 좋다", "종이 크면 이쪽"처럼 점수로 안 나오는 의견이 실제로 쓸모가 있었다.
6. 휴대폰 스피커와 이어폰으로 각각 듣는다. 가능하면 두세 명이 듣는다.

### 6. 다듬고 변환한다

**한 번 나는 소리**는 첫소리 바로 앞에서 자르고 끝을 서서히 줄인다. `-ss`와 `-t`에 시작과 길이를 넣고, `st`에는 길이에서 0.08을 뺀 값을 넣는다.

```sh
ffmpeg -ss 1.26 -t 0.74 -i in.wav -af "afade=t=in:d=0.001,afade=t=out:st=0.66:d=0.08" -ac 1 -ar 48000 land-1.wav
```

**이어지는 소리**는 앞 2초를 끝에 겹쳐서 이음매를 없앤다. 아래는 1초부터 11초까지의 10초로 8초짜리 반복음을 만든다. 폭포로 재 보니 이음매 앞뒤의 크기 차이가 0.1dB였다.

```sh
ffmpeg -i in.wav -filter_complex "[0]atrim=1:11,asetpts=PTS-STARTPTS,asplit[x][y];[x]atrim=2:10,asetpts=PTS-STARTPTS[body];[y]atrim=0:2,asetpts=PTS-STARTPTS[head];[body][head]acrossfade=d=2:c1=qsin:c2=qsin" -ac 1 -ar 48000 fall-loop.wav
```

**작품에는 AAC(m4a) 하나만 넣는다.** 요즘 브라우저가 모두 재생하고, 배포 설정이 이 확장자를 오래 캐시한다. Opus(WebM)가 더 작지만 예비 파일을 함께 두어야 한다.

```sh
ffmpeg -i land-1.wav -c:a aac -b:a 96k -movflags +faststart land-1.m4a
ffmpeg -i fall-loop.wav -c:a aac -b:a 96k -movflags +faststart fall-loop.m4a
ffmpeg -i land-1.wav -c:a libopus -b:a 64k land-1.webm
```

- 0.74초 소리는 71KB에서 10KB로, 8초 배경음은 768KB에서 약 100KB로 줄었다. Opus로는 6KB와 89KB다.
- Chrome에서 풀었을 때 m4a는 원본과 길이가 같았다.
- **반복음에 MP3를 쓰지 않는다.** WebKit에서 앞뒤로 40밀리초가 늘어나 틈이 생긴다.
- AAC는 WebKit에서 끝이 조금 늘어난다. 그래서 `mixer.loop`에 원래 길이를 함께 넘긴다.
- iPhone 실제 기기에서는 재지 않았다.

다듬은 WAV 원본은 저장소 밖에 보관하고, 저장소에는 변환한 파일만 넣는다. 짧은 소리 40개와 20초 배경음 4개면 작품당 약 1MB다.

### 7. 작품에 넣는다

공용 믹서 `projects/shared/runtime/sound.ts`가 녹음된 효과음을 재생한다. 파일은 작품의 `sounds/` 폴더에 둔다.

```ts
export function compose(mixer: Mixer): Score<Moment> {
  // 이어지는 소리: 주소와 반복할 길이(초)
  const wheels = mixer.loop(new URL('./sounds/wheels.m4a', import.meta.url).href, 6.5);
  // 한 번 나는 소리: 변형을 여러 개 넘기면 같은 것이 연달아 나오지 않는다
  const touchdown = mixer.takes(new URL('./sounds/landing.m4a', import.meta.url).href);
  const roar = mixer.noise({ filter: 'bandpass', hz: 780 });
  return (now, before) => {
    wheels.level(now.rolling ? now.pace * 0.06 : 0);
    wheels.speed(0.84 + now.pace * 0.027);
    // 파일을 받기 전이거나 받지 못했으면 코드로 만든 소리가 대신한다
    roar.level(now.rolling && !wheels.ready ? now.pace * 0.02 : 0);
    if (now.grounded && !before.grounded && !touchdown({ level: 0.6, echo: 0.15 }))
      mixer.burst({ filter: 'lowpass', hz: 1300, to: 130, length: 0.17, level: 0.4 });
  };
}
```

- **파일은 소리를 켤 때 받는다.** 받지 못해도 작품은 계속 돌아가야 하므로, 코드로 만든 소리를 지우지 않고 예비로 둔다.
- **`takes`는 재생할 때마다 속도를 ±3%, 크기를 ±10% 안에서 바꾼다.**
- **바꾸기 전과 후의 크기를 잰다.** 같은 상황을 `OfflineAudioContext`로 녹음해 두 값을 비교한다. 앞의 네 작품은 대부분 차이가 1dB 안이 되도록 맞췄다. Zombie Ward는 총과 유리가 1dB 안이고, 탄피는 짧게 끊겨서 평균은 4dB 작고 가장 큰 순간은 4dB 크다.
- **울림은 하나를 함께 쓴다.** 소리마다 울림으로 보내는 양만 다르게 한다. 울림 계산은 무거우므로 여러 개 만들지 않는다.
- **속도에 따르는 소리**는 반복음의 크기와 재생 속도를 ±10~15% 안에서 바꾸고, 그 위에 지금의 합성음을 작게 겹친다.
- Zombie Ward는 자체 믹서를 쓴다. `sound.ts`의 `recordings`에 파일과 크기를 적으면, 받은 뒤부터 `mixingDesk`가 `foley.ts`의 소리 대신 녹음을 재생한다. 복도 울림과 탄피가 떨어지는 때는 그대로다.

### 8. 출처를 적는다

파일마다 작품의 `SOURCE_NOTICE.md`에 도구나 원본 주소, 만든 사람, 날짜, 고친 내용을 적는다. CC0는 표기 의무가 없지만 함께 적는다.

생성음에는 코드의 GPL을 적용하지 않는다. 다음 문구를 쓴다.

> The sound effects in `sounds/` listed below were generated for this work with Mirelo SFX 2.0 via Higgsfield on a paid plan in <month year>, then cut and levelled by AIB Inc. They are separate recordings subject to the service terms. The code license does not extend to them. They are here to be played inside this work. Do not offer them as standalone files or use them to train AI models.

CC0 녹음에는 다음 문구를 쓴다.

> `shot-1.webm` is cut from [“title”](https://freesound.org/s/000000/) by <name>, released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Checked on <date>.

파일에 든 AI 표시는 지우지 않고, 사람이 녹음한 소리라고 소개하지 않는다.

## 만들어 둔 소리

원본은 이 저장소에 없다. 작업한 컴퓨터의 `local-assets/sfx-test/`에 있고, 이 폴더는 git에서 제외된다. Mirelo 34개와 Seed Audio 2개, CC0 녹음이 있다. 모두 만드는 데 약 68크레딧이 들었다. 자르고 변환한 스크립트는 그 폴더의 `tools/cut.mjs`다.

**작품에 넣은 것:** Seaside Skate의 바퀴·그라인드·착지, Flying Squirrel의 폭포, Through the Seasons의 비, Golden Temple의 처마 종 두 가지, Zombie Ward의 총·탄피·유리·신음 두 가지. 사람이 듣고 고른 소리만 넣었다. 변형이 하나뿐인 소리는 재생할 때 속도와 크기를 조금씩 바꾼다.

| 소리 | 고른 파일 | 쓸 구간 | 아직 듣지 않은 변형 | 쓸 곳 |
| --- | --- | --- | --- | --- |
| 총소리 | [Freesound 402789](https://freesound.org/s/402789/) (acidsnowflake) | 1.262초부터 1.7초 | — | Zombie Ward |
| 탄피 | `takes/m2-2.wav` | 처음부터 1.2초 | m2-0, 1, 3 | Zombie Ward |
| 유리 | `takes/m3-1.wav` | 1.69초부터 1.3초 | m3-0, 2, 3 | Zombie Ward |
| 보드 착지 | `takes/m4-2.wav` | 1.26초부터 0.74초 | m4-0, 1, 3 | Seaside Skate |
| 바퀴 | [Freesound 398883](https://freesound.org/s/398883/) (PHetish) | 8초부터 8초 | — | Seaside Skate |
| 그라인드 | `takes/m6-2.wav` | 0.62초부터 0.88초 | m6-0, 1, 3 | Seaside Skate |
| 폭포 | `takes/m7-0.wav` | 1초부터 10초 | m7-1 | Flying Squirrel |
| 비 | `takes/m8-0.wav` | 1초부터 10초 | m8-1 | Through the Seasons |
| 작은 종 | [BigSoundBank 2703](https://bigsoundbank.com/bronze-bell-1-s2703.html) | 0.035초부터 3.7초 | — | Golden Temple 위층 처마 |
| 큰 종 | `takes/m9-0.wav` | 0.03초부터 3.9초 | m9-1, 2, 3 | Golden Temple 아래층 처마 |
| 좀비 신음 | `takes/s10-1.wav` | 0.08초부터 3.4초 | s10-0 | Zombie Ward |
| 좀비 신음 | [Freesound 196723](https://freesound.org/s/196723/) (PaulMorek) | 처음부터 3.6초 | — | Zombie Ward |

총소리(m1-0~3)와 좀비 신음(m10-0~3)은 Mirelo로도 만들었지만 시험에서 뽑히지 않았다. 바퀴는 Mirelo(m5-0)와 CC0 둘 다 좋다는 의견이었는데, Mirelo 쪽은 크기가 고르지 않아 반복할 수 있는 구간이 짧아서 CC0를 썼다. 그라인드는 고른 구간이 1초도 안 되어, 크기를 고르게 한 뒤 0.24초 조각을 겹쳐 4초로 늘렸다.

Freesound 파일은 미리듣기로 받은 것이므로, 작품에 넣기 전에 로그인해서 원본을 받는 편이 낫다.

## 다시 시작할 때 드는 비용

2026년 12월에 어림한 값이다. 필요한 소리를 작품별로 센 것은 처음 두 줄뿐이다.

| 범위 | 예상 크레딧 |
| --- | --- |
| 이미 만든 소리만 넣기 | 0 (모두 넣음) |
| Zombie Ward, Seaside Skate, Flying Squirrel | 약 80 |
| 위 세 작품과 Through the Seasons, Golden Temple | 약 105 |
| 소리를 코드로 만드는 18개 작품 전부 | 약 300, 오차가 큼 |

돈을 쓰지 않고 넓히려면 CC0 녹음부터 찾는다. 스케이트보드, 큰 폭포, 좀비 목소리는 좋은 CC0 녹음이 적고, 총, 유리, 종, 비, 파도는 많다.
