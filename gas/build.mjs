// gas/src/main.ts → gas/dist/Code.js (+ appsscript.json)
// Apps Script는 모듈을 모르므로 하나의 파일로 묶고, 진입점 함수를 최상위에 다시 선언합니다.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';

// 편집기는 첫 번째 함수를 기본으로 선택하므로 setup을 맨 앞에 둡니다.
const ENTRY_POINTS = ['setup', 'purgeOld', 'onBookingEdit', 'doGet', 'doPost'];
const here = new URL('.', import.meta.url).pathname;

mkdirSync(`${here}dist`, { recursive: true });
await build({
  entryPoints: [`${here}src/main.ts`],
  outfile: `${here}dist/Code.js`,
  bundle: true,
  format: 'iife',
  globalName: 'Booking',
  target: 'es2020',
  charset: 'utf8',
  banner: { js: '// 자동 생성 파일입니다. gas/src/main.ts를 고친 뒤 npm run gas:build 하세요.' },
  footer: {
    js: ENTRY_POINTS.map((n) => `function ${n}(e) { return Booking.${n}(e); }`).join('\n'),
  },
});
copyFileSync(`${here}appsscript.json`, `${here}dist/appsscript.json`);
console.log('built gas/dist/Code.js');
