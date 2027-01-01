---
name: wonderworks-portrait
description: Wonderworks에서 실시간 3D 인물과 카페 장면을 제작하거나 수정한다. 인물 시안 생성, 같은 각도 렌더 겹치기, 부위별 교정, 말할 때의 표정과 립싱크, 오프라인 카페 파일을 검증할 때 사용한다.
license: GPL-3.0-only
---

# 실시간 인물 제작과 카페 검증

저장소 루트에서 [지원의 제작 기록과 비교 표](../../../projects/jiwon-cafe/MODELING.ko.md)를 읽는다. 다른 인물에도 적용할 [공개 스킬과 비교 도구](https://github.com/hsu3046/wonderworks-skills/tree/main/skills/wonder-realtime-portraits)는 설치된 경우 `$wonder-realtime-portraits`를 사용한다.

1. 현재 작업 폴더와 승인을 받은 버전을 확인한다. 정면과 말하는 표정을 캡처한 뒤 의상과 헤어만 달리한 세 장을 만든다. 시안이 이미 확정됐다면 재생성하지 않는다. 정면은 인상, 양쪽 측면은 깊이와 가림의 기준으로 쓴다.
2. 기준, 수정 전, 수정 후를 동일한 카메라와 표정으로 저장한다. 눈 사이와 귀, 턱을 맞춰 보고 측정 부위는 정렬에서 제외한다. 전체, 반투명 겹침, 움직이는 경계, 고정 영역의 픽셀 차이 순으로 확인한다.
3. 윤곽과 명암을 분리하고 한 번에 원인 하나만 수정한다. 이름을 바꿔 내보낸 뒤 같은 각도, 반대쪽, 중간 각도와 동작에서 다시 캡처한다. 표에 유지·보류·되돌림 근거를 기록한다. 정지 화면만 있으면 움직임은 미검증으로 남긴다.
4. 얼굴 메시와 립싱크 원본은 Insight Engine에서 수정하고 승인된 내보내기의 해시를 확인한다. 카페 전용 빛, 대기 동작, 소리, UI는 `projects/jiwon-cafe/`에서 처리한다. 생성된 HTML을 손으로 고치지 않는다.
5. [공통 조작부](../wonderworks-controls/SKILL.md)와 [로딩·파비콘](../wonderworks-loading/SKILL.md)을 따른다. `npm run build --prefix projects/jiwon-cafe` 후 [실행 안내](../../../projects/jiwon-cafe/README.md)에 따라 오프라인에서 첫 화면, 발화, 정지, 마지막 대사 이후 음악, 모바일 구도를 확인한다. 원본과 오류 장면은 검토용으로만 보관한다.
6. 최종 렌더, 남은 차이, 재현 조건과 실행 경로를 전달한다. 갤러리 등록과 배포는 각각 요청 범위를 확인한다.
