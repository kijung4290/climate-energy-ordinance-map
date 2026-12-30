import test from 'node:test';
import assert from 'node:assert/strict';
import { namedArea, formerArea, splitFormer } from '../tools/region.mjs';
import { text } from '../tools/law.mjs';

test('조례 이름에서 시군구를 읽는다', () => {
  for (const [n, a] of [['인천광역시 동구 에너지 기본 조례', '동구'], ['인천광역시동구 영구임대공동주택단지 공동전기요금 지원 조례', '동구'], ['광주광역시 광산구 에너지 기본 조례', '광산구'], ['완도군 에너지 기본 조례', '완도군'], ['강원특별자치도 에너지 기본 조례', ''], ['나주빛가람에너지재단 설립 및 운영에 관한 조례', '']]) assert.equal(namedArea(n), a, n);
  assert.equal(formerArea('인천광역시 중구 에너지 기본 조례', '영종구'), '중구');
  assert.equal(formerArea('광주광역시 광산구 에너지 기본 조례', '광산구'), '');
});
test('새 구에 같은 주제의 새 조례가 생긴 옛 조례만 옛 지자체로 돌린다', () => {
  const unit = { id: '1', sido: '인천광역시', name: '제물포구' }, o = '인천광역시 제물포구';
  const items = [
    { u: '1', o, n: '인천광역시 제물포구 에너지 기본 조례', t: { general: 'own' } },
    { u: '1', o, n: '인천광역시 동구 에너지 기본 조례', t: { general: 'own' } },
    { u: '1', o, n: '인천광역시 동구 폭염 피해 예방 및 지원 조례', t: { vulnerable: 'own' } },   // 이어받은 새 조례가 없다
    { u: '2', o: '인천광역시 미추홀구', n: '인천광역시 남구 에너지 기본 조례', t: { general: 'own' } },   // 이번 개편과 무관한 곳
  ];
  assert.deepEqual(splitFormer(items, [unit]).map(i => i.n), ['인천광역시 동구 에너지 기본 조례']);
  assert.deepEqual([items[1].u, items[1].l, items[1].o], ['', 1, '(구)인천광역시 동구']);
  assert.deepEqual([items[2].u, items[2].l, items[3].u], ['1', undefined, '2']);
});
test('두 번 바뀌어 온 가운뎃점을 되돌린다', () => {
  assert.equal(text('신&amp;#8231;재생에너지'), '신‧재생에너지');
  assert.equal(text('설치&amp;#xFF65;운영'), '설치･운영');
  assert.equal(text('A&amp;B &lt;개정&gt;'), 'A&B <개정>');
});
