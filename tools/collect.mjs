// 1단계: 조례 후보를 모아 .cache/에 저장한다. 이미 받은 일련번호는 다시 받지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import * as law from './law.mjs';
import { analyze } from './classify.mjs';
import { windowStart, baseVersion } from './diff.mjs';
import { population } from './population.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const C = p => path.join(ROOT, '.cache', p);
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v));

export const NAME_QUERIES = ['에너지', '기후', '탄소중립', '녹색성장', '폭염', '한파', '온열', '난방', '연탄', '태양광', '햇빛', '정의로운 전환', '자연재난', '전기요금', '전기료', '월동', '솔라시티', '알이백', 'RE100', '보일러', '혹서', '혹한', '동절기'];
export const ARTICLE_QUERIES = [
  '"기후위기 취약계층"', '"기후위기취약계층"', '"기후변화 취약계층"', '"기후위기에 취약한"', '"폭염 취약계층"', '"한파 취약계층"',
  '"에너지 취약계층"', '"에너지취약계층"', '"에너지 빈곤층"', '"에너지빈곤층"', '"에너지 소외계층"', '"에너지소외계층"', '"에너지이용 소외계층"',
  '"에너지복지"', '"에너지 복지"', '"에너지바우처"', '"에너지이용권"', '"난방비"', '"냉방비"', '"냉난방비"',
  '"연료비"', '"전기요금"', '"전기료"', '"월동"', '"에너지 비용"', '"에너지효율 개선"', '"무더위쉼터"', '"한파쉼터"', '"폭염ㆍ한파"', '"온열질환"', '"기후재난"',
  // 띄어쓰기나 낱말만 다른 표현
  '"기후취약계층"', '"폭염취약계층"', '"한파취약계층"', '"민감대상"', '"전기사용료"', '"냉ㆍ난방비"', '"무더위 쉼터"', '"한파 쉼터"', '"한랭질환"', '"기후보험"', '"에너지효율개선"',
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
const at = new Date().toISOString();
const last = fs.existsSync(path.join(ROOT, 'data/index.js')) ? fs.readFileSync(path.join(ROOT, 'data/index.js'), 'utf8').match(/"at":"([^"]+)"/)?.[1] : '';
const since = windowStart(at, last);
write(C('found.json'), { at, since, list });

// 법령정보센터에서 열리지 않는 조례가 가끔 있다. 몇 건은 건너뛰고 다음 갱신 때 다시 받되, 많으면 장애로 보고 멈춘다.
const MAX_SKIP = 10, skipped = [];
async function download(dir, rows, fn) {
  // 조문이 중간에 끊긴 채 받아 둔 것은 고친 방법으로 한 번 다시 받는다.
  const stale = f => { const d = read(f); return dir === 'body' && !(d.v >= 2) && law.isCut(d.articles ?? []); };
  const todo = rows.filter(r => { const f = C(`${dir}/${r.seq}.json`); return !fs.existsSync(f) || stale(f); });
  console.log(`${dir}: ${rows.length}개 가운데 ${todo.length}개를 새로 받음`);
  await pool(todo, 2, async (r, k) => {
    try { write(C(`${dir}/${r.seq}.json`), await fn(r.seq)); } catch (e) {
      skipped.push(`${dir}/${r.seq}`);
      if (e.stop || skipped.length > MAX_SKIP) throw e;
    }
    if (k % 200 === 199) console.log(`  ${k + 1}/${todo.length}`);
  });
}
await download('body', list, law.body);
// 이력은 주제에 맞는 조례만 받는다.
const relevant = list.filter(r => fs.existsSync(C(`body/${r.seq}.json`)) && analyze(read(C(`body/${r.seq}.json`))));
await download('hist', relevant, law.history);

// 최근 여섯 달 안에 바뀐 조례는 그 전 판도 받아 조문을 비교한다.
const hist = r => read(C(`hist/${r.seq}.json`));
const olds = relevant.filter(r => fs.existsSync(C(`hist/${r.seq}.json`))).filter(r => hist(r).some(h => h.promulgated >= since)).map(r => baseVersion(hist(r), since)).filter(Boolean);
// 현재 판의 조문이 원본에서 비어 있는 조례는 바로 전 판으로 대신한다.
for (const r of relevant) if (fs.existsSync(C(`hist/${r.seq}.json`)) && !read(C(`body/${r.seq}.json`)).articles.length) olds.push(...hist(r).filter(h => h.seq !== r.seq).slice(0, 1));
console.log(`${since} 이후 바뀐 조례의 이전 판`);
await download('body', olds, law.body);

// 인구는 비슷한 지역을 고르는 데만 쓰므로, 받지 못하면 지난번 자료를 그대로 쓴다.
try { const p = await population(); write(C('population.json'), p); console.log(`인구 ${p.month} 기준 ${p.rows.length}줄 새로 받음`); } catch (e) { console.log('인구 자료는 건너뜀:', e.message); }
if (skipped.length) console.log('열리지 않아 건너뜀:', skipped.join(', '));
console.log('수집 끝');
