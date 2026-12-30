// 2단계: .cache/의 원자료를 분류해 화면이 읽는 data/*.js로 만든다.
import fs from 'node:fs';
import path from 'node:path';
import { analyze, articleTopics, TOPICS, FEATURES, GIFTS } from './classify.mjs';
import { compare, baseVersion } from './diff.mjs';
import { splitFormer } from './region.mjs';
import { isCut } from './law.mjs';
import { stamp } from './stamp.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const exists = p => fs.existsSync(path.join(ROOT, p));
const found = read('.cache/found.json');
const MERGED = { '(구)광주광역시': '전남광주통합특별시', '(구)전라남도': '전남광주통합특별시' };
const sidos = read('.cache/regions.json').filter(s => !s.name.startsWith('(구)') && !s.name.includes('연합'));
const units = [];
for (const s of sidos) {
  units.push({ id: s.code, sido: s.name, name: '' });
  if (s.name.startsWith('제주')) continue;   // 제주시·서귀포시는 조례를 만들 수 없는 행정시다
  for (const c of s.children) units.push({ id: c.code, sido: s.name, name: c.name });
}
// 인구와 65세 이상 인구 (행정안전부 주민등록 인구통계)
const pop = exists('.cache/population.json') ? read('.cache/population.json') : { month: '', rows: [] };
const people = new Map(pop.rows.map(r => [r.name, r]));
for (const u of units) { const r = people.get((u.sido + ' ' + u.name).trim()); if (r) { u.p = r.people; u.q = r.old; } }
const byName = new Map(units.map(u => [(u.sido + ' ' + u.name).trim(), u]));

// 2026년 7월 행정구역 개편으로 새로 출범한 지자체. 첫 1년의 '제정'은 옛 조례를 다시 만든 것이 섞여 추이에서 뺀다.
const REORG = ['2026-07-01', '2027-06-30'], reborn = u => u.sido === '전남광주통합특별시' || (u.sido === '인천광역시' && ['검단구', '서해구', '영종구', '제물포구'].includes(u.name));
const items = [], details = {}, dropped = { edu: 0, off: 0 }, unmatched = {};
for (const { seq, org: listed } of found.list) {
  if (!fs.existsSync(path.join(ROOT, `.cache/body/${seq}.json`))) { (unmatched['열리지 않음'] ??= []).push(seq); continue; }
  const doc = read(`.cache/body/${seq}.json`);
  const bare = doc.org.match(/^(.*?),\s*([\d-]*)$/);   // 부서 없이 전화번호만 붙은 기관 이름
  if (bare) [, doc.org, doc.tel] = bare;
  // 일부 옛 지자체 조례는 본문에 기관 이름이 없어 목록이나 조례 이름에서 가져온다.
  doc.org ||= listed || (doc.name.match(/^(광주광역시|전라남도)/) ? '(구)' + doc.name.match(/^(광주광역시|전라남도)/)[1] : '');
  if (!doc.name) { (unmatched['본문 없음'] ??= []).push(seq); continue; }
  const area = doc.dept.match(/^(.*?)\)\s*,\s*\(?(0\d+)$/);   // 전화번호가 '055)940-0000'이나 '(033)340-0000' 꼴이면 지역번호가 부서 쪽에 붙어 온다
  if (area) [doc.dept, doc.tel] = [area[1], `${area[2]}-${doc.tel}`];
  if (/교육청|교육감/.test(doc.org)) { dropped.edu++; continue; }
  // 원본에 현재 판 조문이 비어 있으면 바로 전 판의 조문을 대신 쓰고 화면에 밝힌다.
  let stand;
  if (!doc.articles.length && exists(`.cache/hist/${seq}.json`)) {
    stand = read(`.cache/hist/${seq}.json`).find(h => h.seq !== seq && exists(`.cache/body/${h.seq}.json`) && read(`.cache/body/${h.seq}.json`).articles.length);
    if (stand) doc.articles = read(`.cache/body/${stand.seq}.json`).articles;
  }
  const r = analyze(doc);
  if (!r) { dropped.off++; continue; }
  const old = Object.keys(MERGED).find(k => doc.org.startsWith(k));
  const org = old ? doc.org.replace(old, MERGED[old]) : doc.org;
  const unit = byName.get(org);
  const sido = unit?.sido ?? sidos.find(s => org.startsWith(s.name))?.name;
  // 통합·폐지된 지자체의 조례는 현재 지자체 현황에 넣지 않고 '옛 지자체'로만 보여 준다.
  const legacy = !!old || !unit;
  if (!sido) { (unmatched[doc.org] ??= []).push(seq); continue; }
  if (!unit) (unmatched[doc.org] ??= []).push(seq);
  if (!fs.existsSync(path.join(ROOT, `.cache/hist/${seq}.json`))) { (unmatched['이력 없음(npm run update 필요)'] ??= []).push(seq); continue; }
  const hist = read(`.cache/hist/${seq}.json`).filter(h => h.promulgated).sort((a, b) => a.promulgated < b.promulgated ? -1 : 1);
  const first = hist[0];
  const item = {
    s: seq, n: doc.name, u: legacy ? '' : unit.id, o: doc.org, sd: sido, t: r.topics, g: r.gives, f: r.features, b: +r.may,
    p: doc.promulgated, e: doc.enforced, k: doc.kind, c: hist.length,
    y: hist.filter(h => !/제정/.test(h.kind)).map(h => +h.promulgated.slice(0, 4)),
    a: first && /제정/.test(first.kind) ? first.promulgated : '',   // 첫 기록이 제정이 아니면 제정일을 모른다
  };
  if (r.duty) item.j = 1;   // '지원할 수 있다'가 아니라 '지원한다'고 정함
  if (r.extra.length) item.h = r.extra;   // 취약계층 조문 밖에서 찾은 내용 (조례 비교에 쓴다)
  // 조항형은 (조신설 날짜) 표시가 있을 때만 생긴 때를 안다.
  const ins = r.key.map(k => k.inserted).filter(Boolean).sort()[0];
  if (ins) item.i = ins;
  if (legacy) item.l = 1;
  else if (item.a >= REORG[0] && item.a <= REORG[1] && reborn(unit)) item.r = 1;
  // 최근 여섯 달 사이 달라진 점: n=새로 생김, 숫자=고친·새·없앤 조문 수, k=주제와 관련된 조문이 바뀜
  let was;
  if (doc.promulgated >= found.since && !stand) {
    const base = baseVersion(hist, found.since);
    if (!base) item.v = { n: 1 };
    else if (exists(`.cache/body/${base.seq}.json`)) {
      const before = read(`.cache/body/${base.seq}.json`), { changes, names } = compare(before, doc);
      const own = r.topics.energy === 'own' || r.topics.vulnerable === 'own', at = i => r.key.some(k => k.i === i);
      const hot = c => own || (c.i !== undefined && at(c.i)) || (c.label && articleTopics(c, doc.name).some(t => t in r.topics));
      const num = t => changes.filter(c => c.type === t).length;
      item.v = { e: num('edit'), a: num('add'), c: num('cut'), k: +changes.some(hot), m: names };
      was = { p: base.promulgated, s: base.seq, x: changes.map(c => [c.type, c.i ?? -1, c.label ?? '', c.lines ?? [], +hot(c)]) };
    }
  }
  items.push(item);
  details[seq] = {
    ...(was && { w: was }),
    ...(stand && { z: stand.promulgated }), ...(isCut(doc.articles) && { q: 1 }), d: doc.dept, tel: doc.tel, h: hist.map(h => [h.promulgated, h.kind, h.seq]),
    x: doc.articles.map((a, i) => [a.label, a.lines, r.key.find(k => k.i === i)?.topics ?? [], ...(r.key.find(k => k.i === i)?.aid ? [1] : [])]),
  };
}
const former = splitFormer(items, units.filter(reborn));
if (former.length) console.log('개편 전 이름으로 남아 옛 지자체로 돌린 조례:', former.map(i => i.n).join(', '));
items.sort((a, b) => a.p < b.p ? 1 : -1);

// 화면 구조가 바뀌어 자료가 갑자기 줄었으면 덮어쓰지 않는다.
const out = path.join(ROOT, 'data/index.js');
if (fs.existsSync(out) && !process.argv.includes('--force')) {
  const prev = JSON.parse(fs.readFileSync(out, 'utf8').replace(/^window\.\w+=/, '').replace(/;\s*$/, '')).items.length;
  if (items.length < prev * 0.9) throw new Error(`조례가 ${prev}개에서 ${items.length}개로 크게 줄어 저장하지 않았습니다. 확인한 뒤 --force로 다시 실행하세요.`);
}
fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
fs.writeFileSync(out, 'window.ORD=' + JSON.stringify({
  at: found.at, since: found.since, month: pop.month, topics: TOPICS, features: Object.fromEntries(Object.entries(FEATURES).map(([k, v]) => [k, v[0]])), gifts: GIFTS,
  sidos: sidos.map(s => s.name), units, items,
}) + ';\n');

// 조문은 시도별로 나눠 필요할 때만 불러온다. <script>로 읽으므로 파일을 두 번 눌러 열어도 동작한다.
const bySido = {};
for (const it of items) (bySido[it.sd] ??= {})[it.s] = details[it.s];
sidos.forEach((s, i) => fs.writeFileSync(path.join(ROOT, `data/d${i}.js`), `window.ORD_DETAIL=Object.assign(window.ORD_DETAIL||{},${JSON.stringify(bySido[s.name] ?? {})});\n`));

stamp();

const cnt = (t, lv) => items.filter(i => i.t[t] === lv).length;
console.log(`지자체 ${units.length}곳, 조례 ${items.length}개 (제외: 교육청 ${dropped.edu}, 주제 무관 ${dropped.off})`);
for (const t in TOPICS) console.log(`  ${TOPICS[t]}: 전용 ${cnt(t, 'own')}, 지원 조항 ${cnt(t, 'aid')}, 언급만 ${cnt(t, 'word')}`);
const changed = items.filter(i => i.v);
console.log(`${found.since} 이후: 새로 생김 ${changed.filter(i => i.v.n).length}, 개정 ${changed.filter(i => !i.v.n).length} (관련 조문이 바뀐 것 ${changed.filter(i => i.v.k).length})`);
if (units.some(u => !u.p)) console.log('인구를 못 찾은 지자체:', units.filter(u => !u.p).map(u => u.sido + ' ' + u.name).join(', '));
console.log('현재 지자체에 못 맞춘 기관:', Object.fromEntries(Object.entries(unmatched).map(([k, v]) => [k, v.length])));
