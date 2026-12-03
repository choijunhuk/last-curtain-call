// dist-single/의 빌드 결과를 파일 하나로 묶는다.
//  - curtain-call-demo.html : Artifact용. doctype/html/head/body 없이 내용만 (게시할 때 틀을 씌워 준다)
//  - standalone.html        : 내 컴퓨터에서 더블클릭으로 여는 완전한 HTML
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist-single');
const html = readFileSync(join(dist, 'index.html'), 'utf8');

const js = [...html.matchAll(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g)].map((m) => m[1]);
const css = [...html.matchAll(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g)].map((m) => m[1]);
if (js.length !== 1) throw new Error(`스크립트를 하나 찾아야 하는데 ${js.length}개: index.html 형식이 바뀌었는지 확인`);

const read = (f) => readFileSync(join(dist, f), 'utf8');
const script = read(js[0]).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const style = css.map(read).join('\n').replace(/<\/style/gi, '<\\/style');
const fonts = html.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]+>/)?.[0] ?? '';

const plan = `/* VOICE occasion: 겨울밤 추리극, 조용하고 무겁게
   IDEA 막이 내려진 소극장 무대와 탐정의 종이 수첩
   PICTURE 휘장 아래 조명 받는 용의자, 그 위에 증거 카드와 카메라 영상
   COLOUR 밤 #120c14, 벨벳 #5a1a38, 금 #c9a24a, 종이 #efe6d2
   TYPE Gowun Batang 대사와 제목 + Noto Sans KR 화면 글자
   LAYOUT 노트북: 무대 왼쪽 크게, 행동 패널 오른쪽 / 휴대폰: 무대 위, 패널 아래 */`;

const body = `<div id="root"></div>
<script type="module">
${script}
</script>`;

const content = `<title>마지막 커튼콜 데모</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${fonts}
<style>
${plan}
${style}
</style>
${body}
`;
writeFileSync(join(dist, 'curtain-call-demo.html'), content);

const standalone = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${content.replace(body, '')}</head>
<body>
${body}
</body>
</html>
`;
writeFileSync(join(dist, 'standalone.html'), standalone);
const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(0)} KB`;
console.log(`dist-single/curtain-call-demo.html ${kb(content)}`);
console.log(`dist-single/standalone.html ${kb(standalone)}`);
