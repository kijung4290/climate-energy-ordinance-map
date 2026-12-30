// 조례를 주제별로 나누고 조문에서 지원 내용을 찾는 규칙. 규칙을 바꾸면 tests/classify.test.mjs도 함께 고친다.

export const TOPICS = {
  energy: '취약계층 에너지 지원',
  vulnerable: '기후위기 취약계층 보호',
  climate: '기후위기 대응·탄소중립',
  general: '에너지 일반·전환',
};

// 정규식 비교 전에 가운뎃점 표기를 하나로 맞춘다.
export const norm = s => s.replace(/[ㆍ‧∙•･·]/g, '·').replace(/\s+/g, ' ');

const POOR = /저소득|취약\s*계층|취약\s*가구|소외\s*계층|빈곤층|수급자|수급권자|차상위|홀로\s*사는|독거|한부모|민감\s*(대상|계층)/;
// '에너지 취약지역'은 도시가스가 안 들어오는 곳처럼 지역을 가리키므로 취약계층으로 보지 않는다.
const ENERGY_POOR = /에너지\s*(이용\s*)?(취약(?!\s*지역)|빈곤|소외)|에너지\s*복지|에너지\s*바우처|에너지\s*이용권/;
// '군민의 효율적 에너지복지 증진'처럼 주민 모두를 위한 사업의 머리말은 취약계층 지원 근거로 보지 않는다.
const FOR_ALL = /(군민|시민|구민|도민|주민)의\s*([가-힣]+적\s*)?에너지\s*복지/g;
// 지원 항목(gives)과 담긴 내용(features)이 어긋나지 않게 같은 낱말을 쓴다. 연탄보일러는 연탄값이 아니라 기기다.
const NEEDY = /취약|소외|빈곤|저소득|수급|차상위|한부모|민감/;
const HEAT_COST = /(냉|난)방\s*비|난방\s*연료|난방유|연료비|전기\s*(요금|료|사용료)|(?<!무)연탄(?!\s*보일러)|바우처|에너지\s*이용권|에너지\s*(비용|요금)[^.]{0,6}(지원|보조|부담|완화|경감)/;
// 목적·정의·원칙에 낱말만 나온 것은 조항이 있다고 보지 않는다.
const PREAMBLE = /\((목적|정의|용어의?\s*정의|기본\s*(원칙|이념|방향)|다른\s*(조례|법령)[^)]*|적용\s*범위)\)/;
// '저소득층 에너지 지원 사업', '취약계층 등 전력효율향상사업'처럼 '에너지 취약계층'이라는 말 없이 대상과 지원을 함께 적은 항목
const ENERGY_AID = /(저소득\s*(층|가구|주민)|취약\s*(계층|가구)|차상위(계층)?|빈곤층|소외\s*계층)[^.]{0,14}(에너지|전력|가스)\s*[^.]{0,8}(지원|보급|개선|향상|충전|안전\s*시설)/;
const CLIMATE_POOR = /기후\s*(위기|변화|재난)?[^.]{0,14}취약\s*(계층|집단|가구|주민|한\s*계층)|(폭염|한파)[^.]{0,20}취약\s*(계층|집단|가구|주민)|취약\s*계층[^.]{0,20}(폭염|한파)/;

// 저소득·취약계층을 돕는 조례는 대상이 이름에 있어, 조문에는 '폭염 대비 물품'처럼 대상 없이 적힌다.
const HEAT_WAVE = /폭염|한파/;

export function nameTopics(rawName) {
  const n = norm(rawName);
  const t = [];
  if (ENERGY_POOR.test(n) || (/(냉|난)방비|연료비|(?<!무)연탄/.test(n) && !/차량|자동차|택시|다자녀|영유아|수송/.test(n)) || (POOR.test(n) && /에너지|난방|연료|전기\s*요금/.test(n) && !/공동\s*전기|임대|보안등/.test(n))) t.push('energy');
  if (/폭염|한파|온열|혹서|혹한/.test(n) || /기후.*(취약|격차|불평등|약자|정의)/.test(n) || /(동절기|하절기|겨울철|여름철).*취약/.test(n)) t.push('vulnerable');
  if (/기후|탄소\s*중립|녹색\s*성장|정의로운\s*전환/.test(n) && !t.includes('vulnerable') && !/작물|총회/.test(n)) t.push('climate');
  // '환경에너지시설'은 쓰레기 소각장이다. 대구 솔라시티 조례와 알이백(RE100) 조례는 이름에 '에너지'가 없다.
  if (!t.length && /에너지|태양광|햇빛|솔라\s*시티|알이백|RE100/.test(n) && !/(?<!친)환경\s*에너지\s*(사업소|시설)/.test(n)) t.push('general');
  return t;
}

// 임대주택 공동전기료(복도·보안등) 조례는 저소득층을 돕지만 가구의 냉난방을 돕는 조례는 아니어서 '일부'로만 센다.
const SHARED_POWER = /(임대|저소득|수급).*전기\s*(요금|료)/;
// 난방비는 저소득·취약계층 가구를 돕는 조문만 센다. 어린이집·경로당 같은 시설 운영비는 뺀다.
const FACILITY = /보육|어린이|아동|경로당|회관|공동\s*(주거|생활)|노인\s*여가|시설\s*(설치|운영|관리)/;
// '노인복지시설 운영비 및 냉난방비'처럼 시설에 주는 돈은 뺀다. 같은 줄에 취약계층이 있으면 센다.
// 긴급복지지원 조례의 '전기요금 체납'은 위기 사유일 뿐 지원 내용이 아니다.
// 한 줄에 '1. 노인복지시설 가. 운영비, 냉난방비 나. …'처럼 여러 항목이 붙어 오므로 항목마다 따로 본다.
const MOK = '[가나다라마바사아자차카타파하]';   // [가-하]로 쓰면 '냉.난방'의 '냉'까지 목 번호로 읽는다
const parts = l => l.split(new RegExp(`(?=(?:^|\\s)(?:\\d+|${MOK})\\s*\\.\\s*(?=[^\\d\\s]))`));
const PLACE = /운영|시설|경로당|회관|부식비|(?<!전기)사용료|공과금/;
const householdCost = l => parts(l).some(p => HEAT_COST.test(p) && !/체납|미납|단전|쉼터/.test(p) && (POOR.test(p) || !PLACE.test(p)));
// 목(가. 나.)은 딸린 호와 함께 읽는다. '1. 노인복지시설 가. 냉난방비'는 시설 지원이고, '3. 다음 각 목에 대한 냉난방비 나. 노인 가구'는 가구 지원이다.
const NEEDY_HOME = /(노인|장애인|저소득|취약|수급)[^.]{0,12}(가구|세대|가정)/;
function costLines(lines) {
  const isMok = new RegExp(`^\\s*${MOK}\\s*\\.`), out = [];
  let parent = '';
  lines.forEach((l, i) => {
    if (/^\s*\d+\s*\./.test(l)) parent = l; else if (!isMok.test(l)) parent = '';
    if (isMok.test(l)) { if (householdCost(l) && (POOR.test(l) || !/쉼터|시설|경로당|회관/.test(parent))) out.push(l); return; }
    let kids = i + 1; while (kids < lines.length && isMok.test(lines[kids])) kids++;
    if (householdCost(l) || HEAT_COST.test(l) && /각\s*목/.test(l) && lines.slice(i + 1, kids).some(k => NEEDY_HOME.test(k))) out.push(l);
  });
  return out;
}
const homes = lines => lines.some((l, i) => HEAT_COST.test(l) && /각\s*목/.test(l) && lines.slice(i + 1).some(k => NEEDY_HOME.test(k)));
// 별도 조례 없이 공동주택 관리 조례에 '영구임대아파트의 공동전기료'를 넣은 곳도 있다.
const RENTAL_POWER = /임대\s*(아파트|주택)[^.]{0,14}전기\s*(요금|료)/;
// 조례 전체를 봐야 아는 것. storm: 폭염·한파를 다루는 자연재난·이상기후 조례, home: 취약계층을 앞세운 보일러·에너지 취약지역 조례
const context = doc => ({
  storm: /자연\s*재난|이상\s*기후/.test(doc.name) && doc.articles.some(a => HEAT_WAVE.test(a.lines.join(' '))),
  home: /보일러|에너지\s*취약\s*지역/.test(doc.name),
});
export function articleTopics(article, name = '', ctx = {}) {
  // 「○○시 에너지 복지 조례」처럼 다른 법규 이름을 인용한 부분은 지우고 본다.
  const s = norm(article.label + ' ' + article.lines.join(' ')).replace(/「[^」]*」/g, '').replace(ctx.strict ? FOR_ALL : /$^/, ''), lines = article.lines.map(norm), n = norm(name);
  const t = [];
  if (ENERGY_POOR.test(s) || article.lines.some(l => parts(norm(l).replace(/「[^」]*」/g, '')).some(p => ENERGY_AID.test(p))) 
    || (POOR.test(s) || POOR.test(n) || homes(lines)) && !FACILITY.test(n) && !/(주변|인접)\s*지역/.test(n) && !/쉼터/.test(article.label) && costLines(lines).length
    || ctx.home && (POOR.test(s) || /보일러[^.]*지원/.test(s))) t.push('energy');
  if (!t.length && RENTAL_POWER.test(s) && !/준용|감독|청구|신청|준수|변경/.test(article.label)) t.push('energy');
  if (!t.length && SHARED_POWER.test(n) && /전기\s*(요금|료)/.test(s) && /지원\s*(대상|내용|범위|사항|기준|할\s*수|한다|하여야)/.test(s) && !/준용|감독|청구|신청|준수|변경/.test(article.label)) t.push('energy');
  // 기후보험은 모든 주민을 대상으로 해도 폭염·한파 피해를 돕는 조항으로 본다.
  if (CLIMATE_POOR.test(s) || /기후\s*보험/.test(s) || POOR.test(n) && !FACILITY.test(n) && HEAT_WAVE.test(s) || ctx.storm && /취약\s*계층|쉼터/.test(s)) t.push('vulnerable');
  return t;
}

// '보일러 가동에 드는 전기요금'은 요금 지원이지 기기 지원이 아니다.
export const FEATURES = {
  define: ['취약계층 정의', null],
  survey: ['실태조사', /실태\s*조사/],
  plan: ['계획 수립', /(계획|대책)[^.]{0,30}(수립|세워)/],
  cost: ['냉난방비·에너지 비용', new RegExp(HEAT_COST.source + '|에너지\\s*(비용|요금)')],
  goods: ['냉난방 기기·물품', /(냉방|난방|냉·난방|냉난방|방한|폭염|한파)[^.]{0,8}(기기|기구|용품|물품|장비)|선풍기|에어컨|보일러(?!\s*(가동|운전|운영))|(물품|용품)[^.]{0,8}(지원|지급|보급)|(폭염|한파|월동)[^.]{0,8}지원\s*물품|난방\s*시설[^.]{0,4}설치\s*지원/],
  housing: ['주거환경·단열 개선', /에너지\s*(시설\s*)?효율|에너지\s*성능\s*개선|단열|집수리|주택\s*개량|그린\s*리모델링|쿨\s*루프|차열|주거\s*(환경\s*개선|안정(?!\s*(사업|기금))|수준|개선|수리)|창호|(시원\s*)?지붕\s*(녹화|채색|도장)|시원\s*지붕|건축물[^.]{0,8}(녹화|온도를\s*낮추)/],
  shelter: ['쉼터·저감시설', /쉼터|(저감|경감)\s*시설|그늘막|대피소|대피\s*시설/],
  care: ['안부 확인·건강관리', /(?<!위)안부|방문\s*건강|건강\s*관리|돌봄|재난\s*도우미|건강\s*피해|온열\s*질환|한랭\s*질환/],
  insurance: ['기후보험', /기후\s*보험|(온열|한랭)\s*질환[^.]{0,30}보험/],
  fund: ['기금', /기금/],
  partner: ['민간 위탁·협력', /위탁|복지관|사회복지\s*(시설|법인)|민간\s*단체|협력\s*체계|(기관|법인|단체)(\s*등)?에[^.]{0,30}(경비|비용)|기관[^.]{0,14}(와|과)의?\s*협력/],
};

export function articleFeatures(article) {
  const s = norm(article.label + ' ' + article.lines.join(' '));
  const out = Object.entries(FEATURES).filter(([, [, re]]) => re?.test(s)).map(([k]) => k);
  if (/정의/.test(article.label) && article.lines.some(l => /["“'‘][^"”'’]*(취약(?!\s*지역)|소외|빈곤)[^"”'’]*["”'’]\s*(\([^)]*\)\s*)?(이)?란|(이)?란\s[^.]{0,80}취약\s*계층을\s*말한다/.test(norm(l)))) out.unshift('define');
  return out;
}

// 단체장이 '지원할 수 있다'고 정한 문장(재량)이 있는지만 본다.
// '하여야 한다'는 명부 관리·홍보 같은 다른 의무와 규칙만으로 가를 수 없어 판정하지 않는다.
const HEAD = /(시장|군수|구청장|도지사|시·도지사)(은|는|이|가)\s/;
const GIVE = /지원|제공|보급|지급|쉼터[^.]{0,20}(설치|지정|운영)|사업을[^.]{0,20}(추진|시행|실시)/;
// '지원대상자에게는 …지원할 수 있다'처럼 단체장을 다시 적지 않은 문장도 지원 문구다. 신청인·관리주체가 할 수 있는 일은 뺀다.
const GRANT = /(지원|지급|보급|보조|제공)할\s*수\s*있/, OTHER = /(신청인|신청자|관리\s*주체|수탁자|수탁기관|위원회|센터)(은|는|이|가)\s/;
// '군수(이하 “군수”라 한다)는'에서 괄호를 걷어 낸다.
const bare = l => norm(l).replace(/\(\s*이하[^)]*\)/g, '');
export const discretionary = articles => articles.some(a => !PREAMBLE.test(norm(a.label)) && !/계획|위원회|위탁|홍보|교육/.test(a.label)
  && a.lines.some(l => bare(l).split(/(?<=다)\./).some(s => HEAD.test(s) && GIVE.test(s) && /수\s*있(다|으며|고)/.test(s) || GRANT.test(s) && !OTHER.test(s))));

// '전기요금 전액을 지원한다', '구비로 부담한다'처럼 재량 없이 정한 문장. 지원 조문에서만, 신청·납부 같은 절차 조문을 빼고 본다.
const PLEDGE = /(을|를|은|는|에게|에)\s[^.]*?(지원|부담|지급|보급|제공)(한다|하는\s*것으로\s*한다|하여야\s*한다|해야\s*한다)/;
export const pledged = articles => articles.some(a => !/신청|절차|환수|방법|시기|준용|계획|위원회|청구|납부/.test(a.label)
  && a.lines.some(l => bare(l).split(/(?<=다)\./).some(s => PLEDGE.test(s) && !/노력|수립/.test(s))));

// 조문 끝의 (조신설 2023.9.13.)·[본조신설 2023. 9. 13.] 표시에서 신설 날짜를 읽는다.
export function insertedAt(article) {
  const m = article.lines.join(' ').match(/(?:본\s*조|조)\s*신설\s*[:]?\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
}

// 조문을 항(①②…) 단위로 묶는다. 호(1. 2.)와 목(가. 나.)은 앞의 항에 딸린 것으로 본다.
export function clauses(article) {
  const out = [];
  for (const l of article.lines.map(l => norm(l).replace(/「[^」]*」/g, '').replace(/<[^>]*>/g, ''))) {
    const item = new RegExp(`^\\s*(\\d+|${MOK})\\s*\\.`).test(l);
    // 한 줄에 여러 항이 붙어 온 경우도 나눈다.
    for (const [k, p] of l.split(/(?=[①-⑳])/).entries()) if (p.trim()) { if (item && !k && out.length) out.at(-1).items.push(p); else out.push({ lead: p, items: [] }); }
  }
  return out;
}
// 책무·계획·센터 업무처럼 지원을 약속하지 않는 조문
const TALK = /책무|계획|대책|백서|위원회|협의회|협의체|센터|재단|공사|회사|교육|홍보|포상|평가|보고|지표|성과|검토\s*사항|협력\s*강화|사후\s*관리|참여형|특성화\s*마을|소득\s*마을|정의로운\s*전환|\(기능\)/;
const PAY = /지원|보조|지급|보급|제공|추진|시행|실시|설치|지정|사용|용도|세출|운영/;
// 실제로 돈·물품·서비스를 줄 근거가 되는 항인지 본다. '노력하여야 한다'와 '계획에 포함한다'는 아니다.
const pays = c => {
  const lead = c.lead;
  if (/(위원회|센터|공사|재단|회사)(는|은)\s/.test(lead) || /실태\s*조사[^.]{0,30}(실시|하여야|해야|할\s*수)/.test(lead) && !/지원할\s*수/.test(lead)) return false;
  if (!PAY.test(lead) && !(c.items.length && /사업|각\s*호/.test(lead))) return false;
  if (/우선(적으로)?\s*고려/.test(lead) && !/지원할\s*수/.test(lead)) return false;
  if (/노력\s*(하여야|해야|한다|하고)/.test(lead) && !/지원할\s*수|지원하여야|지원해야/.test(lead)) return false;
  return !/(계획|대책|시책|방안|목표)(에는|에|을|를|은|는|이|의)?[^.]{0,30}(수립|포함|마련|강구|반영|세워)/.test(lead) && !/(심의|자문|조사)(·[가-힣]+)?(하기|한다|할)/.test(lead);
};
// '녹색생활 운동 지원 및 교육ㆍ홍보'처럼 지원과 교육을 함께 다루는 조문은 막지 않는다.
const topicOf = label => label.replace(/제\d+조(의\d+)?/, '').replace(/지원/.test(label) ? /교육|홍보|포상/g : /$^/, '');
export const aids = article => (TALK.test(topicOf(article.label)) && !/지원\s*사업|(취약|소외|빈곤)[가-힣]*\s*(등에\s*대한\s*)?(지원|보호)/.test(article.label) ? [] : clauses(article).filter(pays));

// 무엇을 주는지: 냉난방비, 물품처럼 조문에 적힌 지원 항목
export const GIFTS = { cost: '냉난방비·에너지 비용', shared: '임대주택 공동전기료', goods: '냉난방 기기·물품', housing: '주거환경·단열 개선', shelter: '쉼터·저감시설', care: '안부 확인·건강관리', insurance: '기후보험' };
// 임대주택 복도등·보안등 요금(공동전기료)은 가구의 냉난방비와 섞지 않는다.
const COMMON_POWER = /공동\s*전기\s*(요금|료)/g;
const gifts = (cs, shared) => Object.keys(GIFTS).filter(k => cs.some(c => {
  const t = c.lead + ' ' + c.items.join(' ');
  if (k === 'shared') return shared || new RegExp(COMMON_POWER).test(t) || RENTAL_POWER.test(t);
  // 쉼터 운영에 드는 냉난방비와 거리에 두는 쿨루프·저감시설은 가구 지원으로 세지 않는다.
  if (k === 'cost') return !shared && !/쉼터|복지시설|경로당/.test(c.lead) && costLines([c.lead, ...c.items].map(l => l.replace(COMMON_POWER, ''))).length > 0;
  // 여러 사업을 늘어놓은 항에서는 취약계층을 적은 호만 본다. '1. 건물 효율화 사업 3. 저소득층 에너지복지'의 1호는 모두를 위한 것이다.
  if (k === 'housing') return !/(저감|경감)\s*시설|쉼터/.test(c.lead) && (c.only ?? [c.lead, ...c.items]).some(l => FEATURES.housing[1].test(l) && !/(저감|경감)\s*시설/.test(l));
  // 기후보험 조항의 '시민의 건강피해'는 안부 확인이나 건강관리가 아니다.
  if (k === 'care') return FEATURES.care[1].test(t.replace(/건강\s*피해/g, ''));
  return FEATURES[k][1].test(t);
}));

// 쉼터·안부 확인·기후보험은 폭염·한파에서 지키는 일이라 '에너지 지원' 항목으로 세지 않는다.
const fits = (topic, gift) => topic !== 'energy' || !['shelter', 'care', 'insurance'].includes(gift);

export function analyze(doc) {
  const dedicated = nameTopics(doc.name), ctx = context(doc);
  const hits = doc.articles.map(a => ({ a, topics: /\(목적\)/.test(a.label) ? [] : articleTopics(a, doc.name, ctx) }));
  const topics = {}, gives = {};
  for (const t of dedicated) topics[t] = 'own';
  // 에너지·기후와 무관한 조례의 책무 조문에 '에너지 복지 증진'이라고만 적힌 것은 선언으로 보고 뺀다.
  const related = /에너지|기후|탄소|녹색|폭염|한파|재난/.test(doc.name);
  // 거리의 가로등·보안등 조례는 빼되, 임대주택 단지의 보안등 요금을 돕는 조례는 공동전기료로 센다.
  const shared = SHARED_POWER.test(norm(doc.name));
  const declared = h => !related && (/책무/.test(h.a.label) || /행정기구|기금\s*관리/.test(doc.name)) || /가로등|보안등|조명/.test(doc.name) && !shared;
  for (const h of hits) if (!declared(h) && !PREAMBLE.test(norm(h.a.label))) for (const t of h.topics) {
    if (topics[t] === 'own') continue;
    // 그 주제를 말하는 항 가운데 실제로 주는 항이 있으면 'aid', 낱말만 나오면 'word'
    // 공동전기료 지원 조례의 '지원대상' 조문은 '지원내용은 …전기요금으로 한다'고만 적거나 원문이 잘려 저장된 것이 있어, '지원할 수 있다'가 없어도 지원 근거로 본다.
    const base = shared && t === 'energy' && !aids(h.a).length && /지원\s*(대상|내용|범위)/.test(h.a.label) ? clauses(h.a) : aids(h.a);
    const about = (lines, label = h.a.label) => articleTopics({ label, lines }, doc.name, { ...ctx, strict: 1 }).includes(t);
    const given = base.filter(c => shared || about([c.lead, ...c.items]));
    h.aid = given.length > 0;
    if (h.aid) gives[t] = [...new Set([...(gives[t] ?? []), ...gifts(given.map(c => /해당하는\s*(시민|구민|군민|도민|주민|사람|자|가구|세대)/.test(c.lead) || NEEDY.test(doc.name + h.a.label + c.lead) || about([c.lead]) ? c : { ...c, only: c.items.filter(l => about([l], '')) }), shared).filter(k => fits(t, k))])];
    topics[t] = h.aid || topics[t] === 'aid' ? 'aid' : 'word';
  }
  for (const t of dedicated) if (t === 'energy' || t === 'vulnerable') gives[t] = gifts(doc.articles.filter(a => !PREAMBLE.test(norm(a.label))).flatMap(aids), shared).filter(k => fits(t, k));
  for (const h of hits) h.topics = h.topics.filter(t => topics[t]);
  if (!Object.keys(topics).length) return null;
  // 취약계층 전용 조례면 조문 전체를, 아니면 관련 조문만 살핀다.
  const whole = dedicated.includes('energy') || dedicated.includes('vulnerable');
  const scope = whole ? doc.articles : hits.filter(h => h.topics.length).map(h => h.a);
  // 취약계층 조문만 살핀 조례도, 조례 전체로 보면 계획·실태조사·기금 같은 조문이 있을 수 있다. 조례 비교에서 '찾지 못함'으로 잘못 보이지 않게 따로 적는다.
  // 지원 항목은 목적·정의에 나온 말로 적지 않는다. '연료비 부담으로 소외된 가구'라는 정의가 연료비 지원은 아니다.
  const seen = k => scope.some(a => !(k in GIFTS && PREAMBLE.test(norm(a.label))) && articleFeatures(a).includes(k)), rest = doc.articles.filter(a => !/\(목적\)/.test(a.label));
  const extra = whole ? [] : ['define', 'survey', 'plan', 'fund', 'partner'].filter(k => !seen(k) && rest.some(a => articleFeatures(a).includes(k)));
  if (!whole && !discretionary(scope) && discretionary(rest)) extra.push('may');
  return {
    // 공동전기료 조례의 '주거 안정을 위해 공급하는 임대아파트' 같은 설명은 지원 항목으로 적지 않는다.
    topics, gives, extra, features: Object.keys(FEATURES).filter(k => seen(k) && !(shared && k !== 'cost' && k in GIFTS && !gives.energy?.includes(k))),
    may: discretionary(scope), duty: pledged(hits.filter(h => h.aid).map(h => h.a)), key: hits.map((h, i) => ({ i, topics: h.topics, aid: !!h.aid, inserted: insertedAt(h.a) })).filter(h => h.topics.length),
  };
}
