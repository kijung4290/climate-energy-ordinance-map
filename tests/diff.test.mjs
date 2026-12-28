import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, windowStart, baseVersion } from '../tools/diff.mjs';
import { parse } from '../tools/population.mjs';
const doc = (...a) => ({ articles: a.map(([label, ...lines]) => ({ label, lines })) });

test('개정 꼬리표와 띄어쓰기만 다르면 바뀐 것이 아니다', () => {
  const r = compare(doc(['제1조(목적)', '이 조례는 난방비를 지원한다.']), doc(['제1조(목적)', '이 조례는 난방비를  지원한다. <개정 2026. 5. 1.>']));
  assert.deepEqual(r.changes, []);
});
test('조문이 끼어들어 번호가 밀려도 새 조문만 잡는다', () => {
  const r = compare(doc(['제1조(목적)', '가'], ['제2조(지원)', '나'], ['제3조(홍보)', '다']), doc(['제1조(목적)', '가'], ['제2조(실태조사)', '새로'], ['제3조(지원)', '나'], ['제4조(홍보)', '다']));
  assert.deepEqual(r.changes, [{ type: 'add', i: 1 }]);
});
test('고친 조문과 없앤 조문을 나눈다', () => {
  const r = compare(doc(['제1조(지원)', '150세대 미만'], ['제2조(포상)', '표창']), doc(['제1조(지원)', '300세대 미만']));
  assert.deepEqual(r.changes.map(c => c.type), ['edit', 'cut']);
  assert.deepEqual(r.changes[0].lines, ['150세대 미만']);
});
test('행정구역 개편으로 기관 이름만 바뀐 것은 따로 센다', () => {
  const r = compare(doc(['제1조(목적)', '전라남도 도민을 돕는다.']), doc(['제1조(목적)', '전남광주통합특별시 도민을 돕는다.']));
  assert.deepEqual([r.changes.length, r.names], [0, 1]);
});
test('쉬운 말로 다듬기만 한 것은 내용 변화로 세지 않는다', () => {
  const r = compare(doc(['제3조(지원)', '시장은 취약계층을 위하여 냉방비를 지원하여야 한다.']), doc(['제3조(지원)', '시장은 취약계층을 위해 냉방비를 지원해야 한다.']));
  assert.deepEqual([r.changes.length, r.names], [0, 1]);
});
test('비교 기간은 여섯 달이고, 지난 갱신이 더 오래됐으면 그날부터다', () => {
  assert.equal(windowStart('2026-12-28T01:00:00Z', '2026-12-28T00:00:00Z'), '2026-06-28');
  assert.equal(windowStart('2027-07-10T01:00:00Z', '2026-12-28T00:00:00Z'), '2026-12-28');
  assert.equal(baseVersion([{ promulgated: '2026-08-01', seq: 3 }, { promulgated: '2024-01-01', seq: 1 }, { promulgated: '2025-01-01', seq: 2 }], '2026-06-28').seq, 2);
  assert.equal(baseVersion([{ promulgated: '2026-08-01' }], '2026-06-28'), undefined);
});
test('인구 CSV에서 남녀 합계와 65세 이상만 더한다', () => {
  const ages = Array.from({ length: 20 }, (_, i) => `${i * 5}~${i * 5 + 4}세`).concat('100세 이상');
  const head = ['행정구역', '2026년11월_계_총인구수', '2026년11월_계_연령구간인구수', ...ages.map(a => `2026년11월_계_${a}`), '2026년11월_남_총인구수', ...ages.map(a => `2026년11월_남_${a}`)];
  const row = ['강원특별자치도 원주시 (5113000000)', '21,000', '21,000', ...ages.map(() => '1,000'), '9', ...ages.map(() => '9')];
  const r = parse([head, row].map(l => l.map(c => `"${c}"`).join(',')).join('\r\n'));
  assert.deepEqual(r, [{ name: '강원특별자치도 원주시', code: '5113000000', people: 21000, old: 8000 }]);
});
