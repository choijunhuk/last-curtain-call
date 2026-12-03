# 마지막 커튼콜 — 플레이 데모

브라우저에서 처음부터 끝까지 플레이할 수 있는 데모다. 사건 내용은 저장소 루트의 `data/case.json` 하나만 읽는다. 그림은 아직 임시다.

## 실행
Node 20 이상이 필요하다.

```bash
cd game
npm install
npm run dev        # http://localhost:5173
```

| 명령 | 하는 일 |
|---|---|
| `npm test` | 규칙 엔진 테스트 (최단 풀이 14번, 반전 잠금, 힌트, 시간 초과, 엔딩) |
| `npm run typecheck` | 타입 검사 |
| `npm run build` | `dist/`에 일반 웹 빌드 |
| `npm run build:single` | `dist-single/`에 파일 하나짜리 HTML. `standalone.html`은 더블클릭으로 열린다. `curtain-call-demo.html`은 Artifact 게시용(문서 틀 없이 내용만) |
| `npm run placeholders` | `참고_초기시트/*.svg`에서 임시 실루엣을 다시 뽑는다 |

## AI 그림 넣는 법
코드는 고칠 필요 없다. `src/art/`에 `05_AI_이미지_가이드.md`의 파일 이름대로 넣고 다시 빌드하면 된다. png, jpg, webp, svg 모두 된다.

| 종류 | 파일 이름 | 없으면 |
|---|---|---|
| 인물 | `char_{id}_{neutral,tell,pressed,broken}.png` (id: han, baek, gu, no, ma, cha, gi) | 그 인물의 neutral → 임시 실루엣 |
| 배경 | 아래 표 | CSS로 그린 장소 배경 |
| 증거 | `ev_E{번호}.png` | 종이 카드에 이름과 글씨만 |

| 게임 속 장소 | 배경 파일 |
|---|---|
| 서재 | `bg_study` |
| 소극장 | `bg_theater_seats` |
| 분장실 | `bg_dressing` |
| 주방과 바 | `bg_kitchen_bar` |
| 노은채의 방 | `bg_room_no` |
| 한서진의 방 | `bg_room_han` |
| 로비, 그리고 사람과 대화할 때 | `bg_lobby` |

증거 그림 위의 글씨(쪽지, 장부, '엄마' 등)는 게임이 따로 얹는다. 05 가이드대로 그림에는 글씨를 넣지 않는다. E7 카메라 영상은 그림 없이 연출로 처리한다.

## 구조
| 파일 | 내용 |
|---|---|
| `src/engine.ts` | 규칙. 화면을 모르는 순수 함수. 조사, 질문, 들이밀기, 시간, 지목 판정 |
| `src/data.ts` | case.json에 타입을 붙이고 이름표 같은 작은 도우미를 둔다 |
| `src/assets.ts` | `src/art/`에서 그림을 찾고, 없으면 임시 그림으로 |
| `src/App.tsx` | 화면 전환(타이틀 → 도입 → 플레이 → 지목 → 엔딩), 대사 넘기기, 저장 |
| `src/components/` | 무대, 행동 패널, 수첩, 반전 카드, 카메라 영상, 지목, 엔딩 |
| `test/engine.test.ts` | 엔진 테스트 |

진행은 브라우저 localStorage에 저장된다. 막혀 있으면 저장 없이 돈다.

## 데모에 아직 없는 것
- 진짜 그림, 컷신(`cg_*`), 효과음과 음악
- 1996년 회상 장면, 엔딩별 컷신
- 만찬장, 2층 복도, 비밀 통로 배경 (지금 판에서는 장소로 쓰지 않는다)
