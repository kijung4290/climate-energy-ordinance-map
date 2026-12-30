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
  assert.deepEqual(analyze({ name: '목포시 영구임대아파트 단지 내 공동전기요금 지원 조례', articles: [art('제1조(목적)', '이 조례는'), art('제4조(지원범위)', '매월 부과되는 공동전기요금을 지원한다.')] }).gives, { energy: ['shared'] });
  assert.deepEqual(nameTopics('영주시 수급자 거주 공동주택 공동전기요금 지원 조례'), []);
  assert.deepEqual(nameTopics('세종특별자치시 장애인 차량 연료비 지원에 관한 조례'), []);
  assert.deepEqual(nameTopics('목포시 공동주택 보안등 전기요금 지원 조례'), []);
  assert.deepEqual(articleTopics(art('제5조(지원내용)', '저소득 노인을 위하여 지원한다.', '1. 노인복지시설의 운영비 및 냉ㆍ난방비'), '강릉시 노인복지 증진에 관한 조례'), []);
  assert.deepEqual(articleTopics(art('제6조(무더위쉼터 운영)', '취약계층이 쉴 수 있도록 한다.', '1. 전기요금 지원'), '거창군 폭염 조례'), []);
  assert.equal(analyze({ name: '삼척시 재생에너지 이용 가로등 설치 조례', articles: [art('제3조(시장의 책무)', '시장은 에너지복지, 범죄예방 등을 위하여 노력하여야 한다.')] }).topics.energy, undefined);
});
test('임대주택 단지의 보안등 요금은 공동전기료로 세고, 거리의 보안등은 뺀다', () => {
  const of = (name, ...articles) => analyze({ name, articles: [art('제1조(목적)', '저소득 주민의 복지증진을 목적으로 한다.'), ...articles] });
  const scope = art('제4조(지원범위)', '구청장은 보안등 전기요금 전액을 지원한다.');
  for (const n of ['대전광역시 대덕구 영구임대아파트 단지 내 보안등 전기요금 지원에 관한 조례', '부산광역시 영도구 영구임대주택단지안의 가로등ㆍ보안등 전기요금 특별지원 조례', '군산시 공공임대주택단지내 보안등 전기요금 지원 조례'])
    { const r = of(n, scope); assert.deepEqual([r.topics, r.gives], [{ energy: 'aid' }, { energy: ['shared'] }], n); }
  assert.deepEqual(of('부산광역시 해운대구 영구임대주택 단지 내 가로등 전기요금 특별지원 조례', art('제3조(지원 범위)', '구비지원 범위는 가로등의 전기요금 전액을 부담하는 것으로 한다.')).gives, { energy: ['shared'] });
  assert.equal(of('목포시 공동주택 보안등 전기요금 지원 조례', scope), null);
  assert.equal(of('원주시 가로등 및 보안등 설치 조례', art('제3조(지원범위)', '시장은 보안등 전기요금을 부담한다.')), null);
});
test('보일러 가동 전기요금은 기기 지원이 아니고, 위안부는 안부 확인이 아니다', () => {
  const r = analyze({ name: '영천시 영구임대아파트단지 내 공동전기료 지원 조례', articles: [art('제2조(지원대상)', '시장은 다음 각 호의 공동전기료를 지원할 수 있다.', '1. 난방 및 급탕공급을 위한 보일러 가동에 소요되는 전기료', '2. 등록한 일본군 위안부 피해자')] });
  assert.deepEqual(r.gives, { energy: ['shared'] });
  assert.deepEqual(r.features, ['cost']);
  assert.ok(articleFeatures(art('제5조(지원)', '저소득 가구에 보일러를 교체해 주고 안부를 확인한다.')).join() === 'goods,care');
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
  assert.deepEqual(r.topics, { climate: 'own', vulnerable: 'word' });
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
test('실제로 주는 조항(aid)과 언급만 있는 조항(word)을 나눈다', () => {
  const of = (label, ...lines) => analyze({ name: '○○시 에너지 기본 조례', articles: [art(label, ...lines)] });
  const aid = of('제19조(행ㆍ재정지원 등)', '시장은 다음 각 호의 사업에 예산의 범위에서 지원할 수 있다.', '1. 에너지 빈곤층에 대한 에너지 복지 사업', '2. 냉ㆍ난방비 지원');
  assert.equal(aid.topics.energy, 'aid'); assert.deepEqual(aid.gives.energy, ['cost']);
  assert.equal(of('제5조(지역에너지 계획)', '① 시장은 계획을 수립ㆍ시행하여야 한다.', '1. 에너지 빈곤층 지원에 관한 사항').topics.energy, 'word');
  assert.equal(of('제3조(시장의 책무)', '시장은 에너지 빈곤층을 지원하여야 한다.').topics.energy, 'word');
  assert.equal(of('제8조(실태조사)', '시장은 에너지 취약계층 실태조사를 실시할 수 있다.').topics.energy, 'word');
  assert.equal(of('제9조(취약계층)', '시장은 에너지 취약계층을 지원하도록 노력하여야 한다.').topics.energy, 'word');
  assert.equal(of('제10조(기금의 용도)', '기금은 다음 각 호의 용도에 사용한다.', '1. 저소득층 에너지복지 사업').topics.energy, 'aid');
});
test('한 조문 안에서도 항마다 따로 본다', () => {
  const r = analyze({ name: '○○시 탄소중립 기본 조례', articles: [art('제20조(기후위기 취약계층 실태조사 및 지원)', '① 시장은 기후위기 취약계층 실태조사를 실시할 수 있다. ② 시장은 기후위기 취약계층에게 냉방용품을 지원할 수 있다.')] });
  assert.equal(r.topics.vulnerable, 'aid'); assert.deepEqual(r.gives.vulnerable, ['goods']);
});
test('쉼터 냉난방비와 저감시설 쿨루프는 가구 지원 항목으로 세지 않는다', () => {
  const g = (...lines) => analyze({ name: '○○시 폭염 피해 예방 조례', articles: [art('제6조(폭염 피해 예방 사업)', ...lines)] }).gives.vulnerable;
  assert.deepEqual(g('시장은 무더위쉼터의 냉난방비를 지원할 수 있다.'), ['shelter']);
  assert.deepEqual(g('시장은 다음 각 호의 폭염저감시설을 설치할 수 있다.', '1. 쿨루프 등 열 차단 시설'), ['shelter']);
  assert.deepEqual(g('시장은 폭염 취약계층에게 다음 각 호의 사항을 지원할 수 있다.', '1. 냉방기 전기요금', '2. 지붕 차열 도장'), ['cost', 'housing']);
});
test('저소득층·취약계층에게 에너지를 지원한다고 풀어 쓴 항목도 지원 조항으로 본다', () => {
  const of = (label, ...lines) => analyze({ name: '○○시 에너지 기본 조례', articles: [art(label, ...lines)] }).topics.energy;
  const lead = '① 시장은 에너지 시책 추진에 소요되는 비용의 전부 또는 일부를 예산의 범위에서 지원할 수 있다.';
  for (const item of ['1. 사회복지시설 및 저소득층 에너지 지원 사업', '2. 취약계층에 대한 에너지 지원 사업', '2. 취약계층 등 전력효율향상사업 (LED 조명기구 개선 등)', '2. 저소득층 등 취약 계층의 가스 안전시설 사업', '4. 저소득층에 대한 에너지 충전사업'])
    assert.equal(of('제18조(재정지원 등)', lead, item), 'aid', item);
  assert.equal(of('제18조(재정지원 등)', lead, '1. 신·재생에너지 보급 사업'), undefined);
  assert.equal(of('제7조(사용료 감면)', '다음 각 호의 사람에게는 에너지 전시관 관람료를 감면한다.', '1. 수급자 및 차상위계층'), undefined);
  assert.equal(of('제5조(지역에너지 계획)', '시장은 계획을 수립하여야 한다.', '1. 저소득층 에너지 지원에 관한 사항'), 'word');
});
test('저소득·취약계층 조례의 폭염·한파 지원은 기후위기 취약계층 보호 조항으로도 본다', () => {
  const r = analyze({ name: '○○시 저소득 위기가구 생활안정지원 조례', articles: [art('제3조(지원내용)', '저소득 위기가구 지원내용은 다음 각 호와 같다.', '1. 폭염 및 월동대책 지원 물품')] });
  assert.equal(r.topics.vulnerable, 'aid'); assert.deepEqual(r.gives.vulnerable, ['goods']);
  assert.equal(analyze({ name: '○○군 기후위기 대응을 위한 탄소중립 기본 조례', articles: [art('제22조(물 관리)', '군수는 가뭄, 폭염 등 자연재해에 대응하는 시책을 추진한다.')] }).topics.vulnerable, undefined);
});
test('괄호 풀이나 생략된 주어가 있어도 지원할 수 있다는 문구를 찾는다', () => {
  assert.equal(discretionary([art('제3조(지원사업)', '① 완주군수(이하 “군수”라 한다)는 다음 각 호의 비용을 예산의 범위에서 지원할 수 있다.')]), true);
  assert.equal(discretionary([art('제4조(지원 내용)', '지원대상자에게는 다음 각 호의 비용을 지원할 수 있다.')]), true);
  assert.equal(discretionary([art('제5조(신청)', '관리주체는 지원금을 신청할 수 있다.')]), false);
});
test('지붕녹화·주거 안정은 주거 항목으로, 대피시설은 쉼터로 센다', () => {
  const g = (...lines) => analyze({ name: '○○시 폭염 피해 예방 조례', articles: [art('제6조(폭염취약계층 지원)', '시장은 폭염취약계층에게 다음 각 호의 사항을 지원할 수 있다.', ...lines)] }).gives.vulnerable;
  assert.deepEqual(g('1. 지붕녹화, 지붕채색 등 건축물 녹화시설'), ['housing']);
  assert.deepEqual(g('1. 취약계층의 주거 안정 및 주거 수준 향상 지원에 관한 사항'), ['housing']);
  assert.deepEqual(g('1. 폭염ㆍ한파 대피시설의 설치ㆍ운영'), ['shelter']);
  assert.deepEqual(g('1. 그늘막, 시원지붕 등 폭염저감시설 설치'), ['shelter']);
});
test('기후보험과 공동전기료 지원대상 조문을 지원 근거로 센다', () => {
  const c = analyze({ name: '○○구 탄소중립ㆍ녹색성장 기본 조례', articles: [art('제32조의2(구민기후보험)', '구청장은 모든 구민을 피보험자로 하는 기후보험 가입에 필요한 재정적 지원을 할 수 있다.')] });
  assert.equal(c.topics.vulnerable, 'aid'); assert.ok(c.gives.vulnerable.includes('insurance'));
  const s = analyze({ name: '강릉시 영구임대아파트 공동전기료 지원조례', articles: [art('제2조(지원대상)', '시장은 관내 영구임대아파트 단지', '1. 영구임대아파트의 공동전기료')] });
  assert.deepEqual([s.topics.energy, s.gives.energy], ['aid', ['shared']]);
});
test('줄임말 풀이가 붙은 취약계층 정의를 찾는다', () => {
  assert.ok(articleFeatures(art('제2조(정의)', '5. “폭염ㆍ한파 취약계층”(이하 “취약계층”이라 한다) 이란 다음 사람을 말한다.')).includes('define'));
  assert.ok(articleFeatures(art('제2조(정의)', '3. “민감대상”이란 「재난 및 안전관리 기본법」에 따른 안전취약계층을 말한다.')).includes('define'));
});
