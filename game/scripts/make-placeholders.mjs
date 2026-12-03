// 참고_초기시트/*.svg 디자인 시트에서 배경과 이름표를 걷어 내고
// 투명 배경의 상반신만 남긴 임시 스프라이트를 src/placeholders/{id}.svg로 만든다.
// AI 그림이 src/art/에 들어오면 그쪽이 우선이고, 이 파일들은 없는 그림을 대신할 뿐이다.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', '..', '참고_초기시트');
const out = join(here, '..', 'src', 'placeholders');
mkdirSync(out, { recursive: true });

for (const file of readdirSync(src).filter((f) => f.endsWith('.svg'))) {
  const id = file.split('_')[0];
  const lines = readFileSync(join(src, file), 'utf8').split('\n');
  const kept = [];
  for (const line of lines) {
    if (line.startsWith('<rect x="0" y="400"')) break; // 아래 이름표부터는 버림
    if (line.startsWith('<rect width="400" height="520"')) continue; // 종이 배경
    if (line.startsWith('<rect x="0" y="0" width="400" height="12"')) continue; // 위 색띠
    if (line.startsWith('<circle cx="200" cy="230" r="150"')) continue; // 후광
    kept.push(line);
  }
  const svg = kept
    .join('\n')
    .replace('viewBox="0 0 400 520"', 'viewBox="40 60 320 340"')
    .replace(/font-family="[^"]*"/, '')
    + '\n</svg>\n';
  writeFileSync(join(out, `${id}.svg`), svg);
  console.log(`placeholders/${id}.svg`);
}
