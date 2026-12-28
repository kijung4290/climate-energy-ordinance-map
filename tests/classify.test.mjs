import test from 'node:test';
import assert from 'node:assert/strict';
import { nameTopics, articleTopics, articleFeatures, discretionary, insertedAt, analyze } from '../tools/classify.mjs';
const art = (label, ...lines) => ({ label, lines });

test('조례 이름으로 주제를 나눈다', () => {
  for (const [n, t] of [
    ['문경시 에너지복지 조례', ['energy']], ['경상남도 에너지 복지 조례', ['energy']],
    ['원주시 저소득층 난방비 지원 조례', ['energy']], ['횡성군 폭염 및 한파 피해예방 조례', ['vulnerable']],
    ['서울특별시 기후위기 취약계층 지원 조례', ['vulnerable']], ['춘천시 기후위기 대응을 위한 탄소중립ㆍ녹색성장 기본 조례', ['climate']],
    ['제주특별자치도 신재생에너지 보급 조례', ['general']], ['가평군 경로당 운영 지원 조례', []],
    ['영월군 기후변화 대응 작물 육성 및 지원에 관한 조례', []], ['기후격차 해소에 관한 기본 조례', ['vulnerable']],
    ['대구광역시 동구 동절기 취약계층 보호 및 지원 조례', ['vulnerable']], ['강원특별자치도 비축무연탄관리기금 설치 및 운용 조례', []], ['보령시 연탄 수송비 지원에 관한 조례', ['energy']],
  ]) assert.deepEqual(nameTopics(n), t, n);
});
test('난방비는 취약계층이 함께 나올 때만 취약계층 에너지 지원으로 본다', () => {
  assert.deepEqual(articleTopics(art('제5조(지원)', '군수는 경로당에 난방비를 지원할 수 있다.')), []);
  assert.deepEqual(articleTopics(art('제5조(지원)', '군수는 저소득 가구에 난방비를 지원할 수 있다.')), ['energy']);
});
test('시설 운영비와 인용한 조례 이름은 세지 않는다', () => {
  assert.deepEqual(articleTopics(art('제23조(비용의 보조)', '저소득 아동 보육을 위하여 냉ㆍ난방비를 보조할 수 있다.'), '울릉군 영유아 보육 조례'), []);
  assert.deepEqual(articleTopics(art('제6조(위원회)', '「부산광역시 에너지 복지 조례」 제7조의 사항을 심의한다.')), []);
});
test('임대주택 공동전기료는 일부로 넣고, 노인시설 운영비와 가로등은 뺀다', () => {
  assert.deepEqual(analyze({ name: '목포시 영구임대아파트 단지 내 공동전기요금 지원 조례', articles: [art('제1조(목적)', '이 조례는'), art('제4조(지원범위)', '매월 부과되는 공동전기요금을 지원한다.')] }).topics, { energy: 'clause' });
  assert.deepEqual(nameTopics('영주시 수급자 거주 공동주택 공동전기요금 지원 조례'), []);
  assert.deepEqual(nameTopics('세종특별자치시 장애인 차량 연료비 지원에 관한 조례'), []);
  assert.deepEqual(nameTopics('목포시 공동주택 보안등 전기요금 지원 조례'), []);
  assert.deepEqual(articleTopics(art('제5조(지원내용)', '저소득 노인을 위하여 지원한다.', '1. 노인복지시설의 운영비 및 냉ㆍ난방비'), '강릉시 노인복지 증진에 관한 조례'), []);
  assert.deepEqual(articleTopics(art('제6조(무더위쉼터 운영)', '취약계층이 쉴 수 있도록 한다.', '1. 전기요금 지원'), '거창군 폭염 조례'), []);
  assert.equal(analyze({ name: '삼척시 재생에너지 이용 가로등 설치 조례', articles: [art('제3조(시장의 책무)', '시장은 에너지복지, 범죄예방 등을 위하여 노력하여야 한다.')] }).topics.energy, undefined);
});
test('단체장이 지원할 수 있다고 정한 문장만 재량 지원으로 본다', () => {
  assert.equal(discretionary([art('제4조(지원)', '① 신청인은 지원금을 신청할 수 있다. 시장은 냉방비를 지원할 수 있다.')]), true);
  assert.equal(discretionary([art('제4조(지원)', '신청인은 지원금을 신청할 수 있다. 시장은 명부를 관리하여야 한다.')]), false);
  assert.equal(discretionary([art('제3조(지원 계획)', '시장은 지원 계획을 수립할 수 있다.')]), false);
});
test('정의·신설일·지원 내용을 읽는다', () => {
  assert.ok(articleFeatures(art('제2조(정의)', '2. “에너지이용 소외계층”이란 다음을 말한다.')).includes('define'));
  assert.equal(insertedAt(art('제26조', '노력해야 한다.(조신설2023.9.13.)')), '2023-09-13');
  assert.ok(articleFeatures(art('제6조', '1. 냉ㆍ난방비 지원 사업')).includes('cost'));
});
test('기본조례 안의 취약계층 조항은 조항으로 표시한다', () => {
  const r = analyze({ name: '거창군 기후위기 대응을 위한 탄소중립ㆍ녹색성장 기본 조례', articles: [art('제1조(목적)', '이 조례는'), art('제26조(기후위기 취약계층 보호)', '군수는 기후위기 취약계층이 건강한 삶을 영위할 수 있도록 노력해야 한다.')] });
  assert.deepEqual(r.topics, { climate: 'own', vulnerable: 'clause' });
  assert.equal(r.key[0].i, 1);
});
test('전기요금 체납은 위기 사유이지 지원 내용이 아니다', () => {
  assert.deepEqual(articleTopics(art('제3조(위기상황으로 인정하는 사유)', '저소득 가구로서 다음 각 호의 경우를 말한다.', '1. 전기요금을 3개월 이상 체납한 경우')), []);
});
test('목적·정의에만 나온 낱말은 조항으로 세지 않는다', () => {
  const r = analyze({ name: '제주특별자치도 에너지 기본 조례', articles: [art('제1조(목적)', '에너지 복지증진에 기여함을 목적으로 한다.')] });
  assert.deepEqual(r.topics, { general: 'own' });
  assert.equal(r.key.length, 0);
});
