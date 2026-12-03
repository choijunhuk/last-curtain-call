#!/bin/sh
# 머지 전 게이트. 하나라도 실패하면 멈춘다.
set -e
cd "$(dirname "$0")/.."

# 'a && echo' 꼴은 a가 실패해도 set -e가 멈추지 않는다. 명령마다 한 줄씩 둔다.
python3 tools/check_case.py > /dev/null
echo "✅ case.json 논리 검증"
npx tsc --noEmit
echo "✅ typecheck"
npx vitest run --dir src --reporter=dot > /dev/null
echo "✅ 엔진 테스트"
npx vite build > /dev/null
echo "✅ build"
echo "게이트 통과"
