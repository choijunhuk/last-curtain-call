# 마지막 커튼콜

기획서(`00`~`05` md)와 `data/case.json`이 정본이다. 게임은 Vite + React + TypeScript 웹 게임이고, 규칙은 전부 `case.json`에서 읽는다.

## 구조
- `src/engine.ts`: 판정 로직(조사, 질문, 들이밀기, 지목). 순수 함수만.
- `src/engine.test.ts`: 검증기의 진 엔딩 최단 경로(14번)를 그대로 재생하는 테스트 포함.
- `src/App.tsx`: 미연시 흐름(제목 → 도입 → 조사 → 07:00 → 지목 → 엔딩), 대화창과 명령 메뉴, 수첩, 저장.
- `src/script.ts`: 엔진 결과(Outcome)와 도입, 엔딩을 한 줄씩 흐를 대사(Line)로 바꾼다.
- `src/Scene.tsx`: 무대. 직접 그린 SVG 배경(원경, 중경, 근경 패럴랙스), 핫스팟 좌표(`HOTSPOT`), 인물, 막 전환, 핀 조명, 도면.
- 그림 교체: `src/art/`에 05 가이드 이름(`bg_study.png`, `char_cha_tell.png`, `ev_E4.png` 등)으로 넣으면 SVG 대신 쓴다. 그림이 바뀌면 `HOTSPOT` 좌표를 맞춘다. 인물 그림이 없으면 `참고_초기시트/*.svg`에서 상반신을 잘라 쓴다.
- `tools/gate.sh`: case.json 검증기 → typecheck → 테스트 → build.

## 규칙
- 사건 내용을 바꿀 때는 `case.json`을 고치고 `python3 tools/check_case.py`부터 돌린다. 04 문서도 같이 맞춘다.
- 머지 전 `npm run gate` 통과.

SENSITIVE_PATHS: `data/case.json`, `src/engine.ts` (핵심 판정 로직)
