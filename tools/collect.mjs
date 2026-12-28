// 1단계: 조례 후보를 모아 .cache/에 저장한다. 이미 받은 일련번호는 다시 받지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import * as law from './law.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const C = p => path.join(ROOT, '.cache', p);
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v));

export const NAME_QUERIES = ['에너지', '기후', '탄소중립', '녹색성장', '폭염', '한파', '온열', '난방', '연탄', '태양광', '햇빛', '정의로운 전환', '자연재난'];
export const ARTICLE_QUERIES = [
  '"기후위기 취약계층"', '"기후위기취약계층"', '"기후변화 취약계층"', '"기후위기에 취약한"', '"폭염 취약계층"', '"한파 취약계층"',
  '"에너지 취약계층"', '"에너지취약계층"', '"에너지 빈곤층"', '"에너지빈곤층"', '"에너지 소외계층"', '"에너지소외계층"', '"에너지이용 소외계층"',
  '"에너지복지"', '"에너지 복지"', '"에너지바우처"', '"에너지이용권"', '"난방비"', '"냉방비"', '"냉난방비"',
];

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}

fs.mkdirSync(C('body'), { recursive: true });
fs.mkdirSync(C('hist'), { recursive: true });

console.log('지자체 목록');
write(C('regions.json'), await law.regions());

const found = new Map();
for (const [mode, list] of [['name', NAME_QUERIES], ['article', ARTICLE_QUERIES]]) {
  for (const q of list) {
    const { total, rows } = await law.search(q, mode);
    for (const r of rows) found.set(r.seq, { ...found.get(r.seq), ...r, by: [...(found.get(r.seq)?.by ?? []), `${mode}:${q}`] });
    console.log(mode, q, `총 ${total}건, 조례 ${rows.length}개, 누적 ${found.size}개`);
  }
}
const list = [...found.values()];
write(C('found.json'), { at: new Date().toISOString(), list });

for (const [dir, fn] of [['body', law.body], ['hist', law.history]]) {
  const todo = list.filter(r => !fs.existsSync(C(`${dir}/${r.seq}.json`)));
  console.log(`${dir}: ${list.length}개 가운데 ${todo.length}개를 새로 받음`);
  await pool(todo, 2, async (r, k) => {
    write(C(`${dir}/${r.seq}.json`), await fn(r.seq));
    if (k % 200 === 199) console.log(`  ${k + 1}/${todo.length}`);
  });
}
console.log('수집 끝');
