// index.html이 부르는 파일 주소에 내용 지문(?v=…)을 붙인다. 내용이 바뀌면 주소도 바뀌어 옛 파일과 섞이지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
export function stamp() {
  const page = path.join(ROOT, 'index.html'), html = fs.readFileSync(page, 'utf8');
  const next = html.replace(/((?:href|src)=")(app\.css|app\.js|data\/index\.js)(?:\?v=\w*)?"/g, (_, attr, file) =>
    `${attr}${file}?v=${createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 10)}"`);
  if (next !== html) fs.writeFileSync(page, next);
  return next.match(/\?v=\w+/g);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.join(import.meta.dirname, 'stamp.mjs')) console.log(stamp().join(' '));
