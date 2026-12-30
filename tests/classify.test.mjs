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
    ['대구광역시 동구 동절기 취약계층 보호 및 지원 조례', ['vulnerable']], ['강원특별자치도 비축무연탄관리기금 설치 및 운용 조례', []], ['보령시 연탄 수송비 지원에 관한 조례', []], ['여주시 영유아 다자녀 가정 난방비 지원 조례', []], ['삼척시 연탄보일러 설치 보조금 지원 조례', ['energy']],
    ['성남시 환경에너지시설 관리 및 운영 조례', []], ['구리시 태양광등 친환경에너지 시설 보급 촉진에 관한 조례', ['general']], ['대구광역시 솔라시티 조례', ['general']], ['경기도 경기알이백(RE100) 지원 조례', ['general']],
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

const law = (name, ...articles) => analyze({ name, articles });
test('이름이나 다른 조문에 대상이 적힌 조례도 놓치지 않는다', () => {
  const life = law('하남시 저소득주민의 생활안정지원에 관한 조례', art('제6조(지원항목)', '지원대상자에 대한 지원은 다음 각 호 중 필요한 항목으로 한다.', '5. 난방비', '6. 전기요금'));
  assert.deepEqual([life.topics, life.gives], [{ energy: 'aid' }, { energy: ['cost'] }]);
  assert.deepEqual(law('안양시 공동주택 관리 조례', art('제5조(지원대상)', '시장은 다음 각 호의 비용을 지원할 수 있다.', '1. 단지 안 도로 보수', '2. 영구임대아파트의 공동전기료')).gives, { energy: ['shared'] });
  const storm = law('울산광역시 북구 자연재난 피해 예방 및 대응 조례', art('제5조(추진사업)', '구청장은 다음 각 호의 사업을 추진할 수 있다.', '1. 폭염ㆍ한파 등 자연재난 저감시설 설치 및 쉼터 관리'), art('제6조(취약계층 보호)', '구청장은 취약계층을 보호하기 위하여 다음 각 호의 사업을 추진할 수 있다.', '1. 안부 확인'));
  assert.deepEqual([storm.topics, storm.gives], [{ vulnerable: 'aid' }, { vulnerable: ['shelter', 'care'] }]);
  assert.equal(law('○○시 자연재난 복구 조례', art('제5조(지원)', '시장은 풍수해 취약계층을 지원할 수 있다.')), null);
  assert.equal(law('충청남도 폭염ㆍ한파 피해 예방에 관한 조례', art('제9조(민감대상 지원)', '도지사는 폭염ㆍ한파 민감대상에게 다음 각 호의 사업을 지원할 수 있다.', '2. 동ㆍ하절기 전기요금 지원 사업')).topics.energy, 'aid');
  assert.equal(law('금천구 탄소중립 기본 조례', art('제32조(녹색생활 운동 지원 및 교육ㆍ홍보)', '구청장은 다음 각 호의 사항을 지원할 수 있다.', '3. 취약계층에 대한 에너지비용 지원사업')).topics.energy, 'aid');
});
test('시설 비용과 주민 모두를 위한 사업은 취약계층 지원 근거가 아니다', () => {
  assert.equal(law('진도군 노인복지증진을 위한 지원에 관한 조례', art('제6조(지원내용)', '군수는 다음 각 호의 비용을 지원할 수 있다.', '1. 노인복지시설', '가.운영비, 냉·난방비', '라.노인교실 냉·난방비, 견학비', '4. 저소득 노인에 대한 명절 선물')), null);
  assert.equal(law('부산광역시 해운대구 노인복지 기본 조례', art('제12조(취약계층노인 등에 대한 지원)', '구청장은 취약계층 노인을 위하여 다음 각 호를 추진할 수 있다.', '3. 그룹홈 등 노인공동생활시설 운영비 및 냉.난방 연료비')), null);
  assert.equal(law('담양군 폭염 피해 예방 및 지원에 관한 조례', art('제7조(사업추진 및 지원)', '군수는 다음 각 호의 사업을 추진할 수 있다.', '1. 취약계층의 보호', '가.선풍기 제공', '2. 무더위쉼터의 지정 및 운영', '나.냉방장비 수선 및 전기요금')).topics.energy, undefined);
  assert.deepEqual(law('부천시 폭염ㆍ한파 피해 예방 및 지원 조례', art('제6조(예방 및 대응 사업)', '시장은 다음 각 호의 사업을 시행할 수 있다.', '3. 다음 각 목에 대한 냉·난방비 지원 사업', '가.경로당', '나.노인 또는 장애인 가구')).gives.energy, ['cost']);
  assert.equal(law('정선군 액화석유가스(LPG) 공급사업 지원 조례', art('제6조(사업추진 및 지원)', '군수는 군민의 효율적 에너지복지 증진을 위하여 공급사업을 추진할 수 있다.')).topics.energy, 'word');
  assert.equal(law('당진시 천연가스생산기지 주변지역 지원사업 특별회계 설치 및 운영에 관한 조례', art('제4조(지원사업의 종류)', '시장은 다음 각 호의 사업을 지원할 수 있다.', '4. 에너지비용 보조사업', '7. 취약계층지원 활동')), null);
  assert.equal(law('경기도 코리아경기도 주식회사 설립 및 운영 조례', art('제7조(사업)', '주식회사는 다음 각 호의 사업을 수행한다.', '2. 에너지복지 향상을 위한 사업')).topics.energy, 'word');
});
test('에너지 취약지역은 지역이지만, 취약계층을 대상으로 적은 조문은 지원 근거로 본다', () => {
  const r = law('서울특별시 종로구 에너지취약지역 도시가스 공급사업 지원에 관한 조례', art('제2조(정의)', '“에너지취약지역”이란 도시가스를 공급받지 못하는 지역을 말한다.'), art('제6조(지원범위)', '구청장은 에너지취약지역 주택 중 다음 각 호에 대해 지원할 수 있다.', '1. 「국민기초생활 보장법」에 따른 수급권자'));
  assert.deepEqual(r.topics, { general: 'own', energy: 'aid' });
  assert.equal(law('안성시 에너지 기본 조례', art('제16조(에너지 빈곤층 및 취약지역 등에 대한 지원 등)', '시장은 에너지 복지 실현을 위한 지원방안을 마련하여야 한다.', '시장은 보급 사업 지원 시 에너지 취약지역을 우선적으로 고려하여야 한다.')).topics.energy, 'word');
});
test('지원 항목을 주제에 맞게 나누고 엉뚱한 낱말에 붙이지 않는다', () => {
  const r = law('○○구 폭염ㆍ한파 피해 예방 조례', art('제7조(취약계층 지원)', '구청장은 취약계층에게 다음 각 호를 지원할 수 있다.', '1. 냉ㆍ난방비', '2. 무더위쉼터 운영', '3. 방문 건강관리'));
  assert.deepEqual(r.gives, { energy: ['cost'], vulnerable: ['cost', 'shelter', 'care'] });
  assert.deepEqual(law('부산광역시 탄소중립 기본조례', art('제27조의2(기후보험의 지원)', '시장은 시민의 건강피해에 대해 기후보험 가입을 지원할 수 있다.')).gives, { vulnerable: ['insurance'] });
  assert.deepEqual(law('삼척시 연탄보일러 설치 보조금 지원 조례', art('제3조(지원대상)', '시장은 연탄보일러 신규설치 가구를 예산의 범위에서 지원할 수 있다.')).gives, { energy: ['goods'] });
  assert.deepEqual(law('울산광역시 에너지 기본 조례', art('제26조의2(에너지복지 사업)', '시장은 에너지이용 소외계층을 위하여 다음 각 호의 사업을 추진할 수 있다.', '1. 냉방ㆍ난방 전기사용료 일부지원')).gives, { energy: ['cost'] });
  assert.deepEqual(law('서대문구 탄소중립 기본 조례', art('제21조(기금의 용도)', '기금은 다음 각 호의 용도에 사용한다.', '1. 건물에너지 효율화 사업', '3. 저소득층에 대한 에너지복지 증진 사업')).gives, { energy: [] });
  assert.deepEqual(law('서울특별시 탄소중립 기본 조례', art('제16조의2(주택 에너지성능 개선)', '시장은 다음 각 호의 어느 하나에 해당하는 시민에게 에너지성능 개선사업에 필요한 지원을 할 수 있다.', '1. 기후위기 취약계층', '2. 오래된 주택에 거주하는 시민')).gives, { vulnerable: ['housing'] });
  assert.deepEqual(law('안동시 저소득주민 주거안정사업 운영 관리 조례', art('제12조(회수자금의 용도)', '저소득주민 주거안정사업의 공동전기요금 지원에 사용하여야 한다.')).gives, { energy: ['shared'] });
  assert.ok(!law('부산광역시 에너지 복지 조례', art('제2조(정의)', '“에너지 빈곤층”이란 연료비 부담으로 소외되는 가구를 말한다.')).features.includes('cost'));
});
test('재량 없이 지원한다고 정한 문장을 따로 표시한다', () => {
  const of = l => law('대구광역시 동구 영구임대아파트 단지내 보안등 전기요금 지원 조례', art('제3조(지원범위)', l));
  assert.deepEqual([of('보안등 전기요금 전액을 구비로 부담한다.').duty, of('보안등 전기요금을 지원할 수 있다.').duty], [true, false]);
});
