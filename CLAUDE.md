# 마지막 커튼콜

기획서(`00`~`05` md)와 `data/case.json`이 정본이다. 게임은 Vite + React + TypeScript 웹 게임이고, 규칙은 전부 `case.json`에서 읽는다.

## 구조
- `src/engine.ts`: 판정 로직(조사, 질문, 들이밀기, 지목). 순수 함수만.
- `src/engine.test.ts`: 검증기의 진 엔딩 최단 경로(14번)를 그대로 재생하는 테스트 포함.
- `src/App.tsx`: 화면. 초상화는 임시로 `참고_초기시트/*.svg`를 쓴다. AI 스프라이트가 나오면 `portrait()`만 바꾼다.
- `tools/gate.sh`: case.json 검증기 → typecheck → 테스트 → build.

## 규칙
- 사건 내용을 바꿀 때는 `case.json`을 고치고 `python3 tools/check_case.py`부터 돌린다. 04 문서도 같이 맞춘다.
- 머지 전 `npm run gate` 통과.

SENSITIVE_PATHS: `data/case.json`, `src/engine.ts` (핵심 판정 로직)
