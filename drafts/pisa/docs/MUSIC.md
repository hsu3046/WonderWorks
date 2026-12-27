# 광장에서 듣는 네 곡

첫 버튼이나 시점 단축키, 스페이스바를 누르면 무작위로 뽑은 한 곡이 시작되고 효과음도 함께 준비됩니다. 페이지를 열거나 장면을 드래그하는 동안은 조용합니다. **B** 또는 **더보기 → 배경음악** 스위치로 음악만 끄고 켭니다. **배경음악** 글자를 누르면 곡과 음량을 고를 수 있습니다. 듣던 곡을 다시 누르면 일시 정지하고 한 번 더 누르면 이어서 듣습니다. **M**은 효과음만 바꿉니다.

네 곡을 중복 없이 무작위로 재생합니다. 다음 바퀴는 직전 바퀴의 첫 곡과 마지막 곡을 피해 시작합니다. 직접 고른 곡도 이번 바퀴에서 들은 곡으로 처리합니다. 실험을 다시 시작해도 음악은 이어집니다. 브라우저가 탭 저장소를 허용하면 마지막으로 재생한 곡의 파일명만 기억해 새로고침 직후 같은 곡을 피합니다.

## 선곡

G90의 입장 음악 두 곡에 이탈리아 바로크 소나타와 바흐의 전주곡을 더했습니다. 피렌체를 연상시키는 광장의 고요함과 걷는 리듬을 기준으로 골랐습니다.

| 곡과 녹음 출처 | 연주·제공 | 선택 이유 |
| --- | --- | --- |
| [바흐 · 골드베르크 변주곡 아리아 BWV 988](https://commons.wikimedia.org/wiki/File:Goldberg_Variations_01_Aria.ogg) | Kimiko Ishizaka | G90에서 쓰던 녹음입니다. 선율 사이의 여백에 집게 소리와 금속구의 첫 충돌이 들립니다. |
| [쇼팽 · 녹턴 내림마장조 Op. 9 No. 2](https://commons.wikimedia.org/wiki/File:Chopin.Nocturne.Es-Dur.opus.9.2.ogg) | Membeth | G90에서 사용한 낭만주의 피아노곡입니다. 긴 선율이 느린 산책이나 아침 햇살과 잘 어울립니다. |
| [도메니코 스카를라티 · 소나타 바단조 K. 466](https://commons.wikimedia.org/wiki/File:Domenico.Scarlatti.Sonata.f.minor.Kirkpatrick.466.ogg) | Membeth | 이탈리아 바로크 작품입니다. 디지털 하프시코드의 또렷한 어택과 여린 울림을 회랑을 따라 걷는 장면에 맞췄습니다. |
| [바흐 · 평균율 클라비어곡집 1권 전주곡 1번 BWV 846](https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier,_Book_1_-_01_Prelude_No._1_in_C_major,_BWV_846.ogg) | Kimiko Ishizaka | 고르게 이어지는 분산화음이 느린 깃털 관찰에 어울립니다. 첫 곡과 같은 피아니스트로 이어집니다. |

## 파일과 재생 품질

원곡의 보호 기간과 해당 녹음의 이용 표시를 따로 확인했습니다. 2026년 12월 27일 기준 위 네 녹음은 각각 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)으로 표시됩니다. 브라우저에서 열 때 외부 서비스와 통신하지 않습니다.

| 파일 | 길이 | 스테레오 샘플레이트 | 평균 비트레이트 | 통합 음량 | 최대 샘플 |
| --- | --- | --- | --- | --- | --- |
| [bach-aria.mp3](../public/music/bach-aria.mp3) | 299.55초 | 44.1 kHz | 171 kbps | −21.0 LUFS | −3.0 dBFS |
| [chopin-nocturne.mp3](../public/music/chopin-nocturne.mp3) | 239.52초 | 44.1 kHz | 131 kbps | −21.0 LUFS | −3.3 dBFS |
| [scarlatti-sonata.mp3](../public/music/scarlatti-sonata.mp3) | 194.66초 | 44.1 kHz | 210 kbps | −21.0 LUFS | −6.5 dBFS |
| [bach-prelude.mp3](../public/music/bach-prelude.mp3) | 161.91초 | 48 kHz | 201 kbps | −21.0 LUFS | −4.7 dBFS |

G90의 MP3 두 개는 그대로 복사해 바이트 단위로 대조했습니다. 스카를라티와 바흐 전주곡은 원본 Ogg를 읽어 앞뒤 여백과 끝의 잔향을 정리하고 각각 −0.5 dB, +10.1 dB만큼 일괄 조정했습니다. 두 곡은 스테레오 MP3 VBR 품질 1로 변환했고, 전주곡은 96 kHz에서 48 kHz로 내렸습니다.

한 번에 한 곡을 재생합니다. 실험 시간과 음악 재생 시간은 독립적입니다. 탭을 감추면 음악을 멈추고 돌아오면 같은 위치에서 이어집니다. 공기 중에서는 물체를 놓을 때와 큰 충돌 때 효과음이 잘 들리도록 음악을 잠시 낮춥니다. 진공에서는 음악의 크기를 유지하고 바닥 진동만 짧은 저음으로 들려줍니다. 30초 녹화 영상은 바흐의 아리아에 맞추고 효과음은 같은 기준으로 편집했습니다. 3D를 지원하지 않는 브라우저의 대체 영상은 음소거로 시작합니다.
