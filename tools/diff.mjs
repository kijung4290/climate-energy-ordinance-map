// 같은 조례의 두 판을 조문끼리 맞춰 무엇이 달라졌는지 찾는다.
import { norm } from './classify.mjs';

const no = label => label.match(/^제\d+조(의\d+)?/)?.[0] ?? '';
const title = label => norm(label).replace(/^제\d+조(의\d+)?/, '').replace(/[\s()·]/g, '');
// 개정 꼬리표·띄어쓰기·따옴표 모양만 다른 것은 같은 글로 본다.
export const plain = s => norm(s)
  .replace(/<[^>]*(개정|신설|삭제|이동)[^>]*>|[[(]\s*(전문|본조|제목|종전|조|항|호)?\s*(개정|신설|이동|삭제)[^\])]*\d[^\])]*[\])]/g, '')
  .replace(/[“”„"]/g, '"').replace(/[‘’']/g, "'").replace(/[\s.,·]/g, '');
// 2026년 7월 행정구역 개편으로 기관 이름만 바뀐 것은 내용 변화로 보지 않는다.
// '하여야 한다→해야 한다'처럼 쉬운 말로 다듬은 것도 내용 변화로 보지 않는다.
const renamed = s => s.replace(/하여야/g, '해야').replace(/(위|의|관|대|통|인|정|향)하여/g, '$1해').replace(/되어/g, '돼').replace(/에관한|에관해/g, '').replace(/제1항에따른/g, '').replace(/전남광주통합특별시|광주광역시|전라남도/g, '○').replace(/서해구|영종구|제물포구|검단구|(?<=인천광역시)(중구|동구|서구)/g, '□').replace(/통합특별시장|광역시장|도지사/g, '△');

export function compare(before, after) {
  const key = a => plain(a.label + a.lines.join(''));
  const left = before.articles.map((a, i) => ({ a, i })), out = [], pair = new Map();
  const take = f => { const k = left.findIndex(f); return k < 0 ? null : left.splice(k, 1)[0]; };
  const unique = (list, t) => t && list.filter(a => title(a.label) === t).length === 1;
  after.articles.forEach((a, i) => { const t = title(a.label); if (unique(after.articles, t) && unique(before.articles, t)) { const m = take(x => title(x.a.label) === t); if (m) pair.set(i, m.a); } });
  after.articles.forEach((a, i) => { if (!pair.has(i)) { const m = take(x => no(x.a.label) && no(x.a.label) === no(a.label)); if (m) pair.set(i, m.a); } });
  let names = 0;
  after.articles.forEach((a, i) => {
    const b = pair.get(i);
    if (!b) return out.push({ type: 'add', i });
    // 번호만 밀린 조문은 바뀐 것으로 세지 않는다.
    const x = plain(b.label.replace(no(b.label), '') + b.lines.join('')), y = plain(a.label.replace(no(a.label), '') + a.lines.join(''));
    if (x === y) return;
    if (renamed(x) === renamed(y)) return void names++;
    out.push({ type: 'edit', i, label: b.label, lines: b.lines });
  });
  for (const { a } of left) out.push({ type: 'cut', label: a.label, lines: a.lines });
  return { changes: out, names };
}

// 수집일에서 여섯 달 전. 지난 갱신이 그보다 오래됐으면 지난 갱신일부터 본다.
export function windowStart(at, last) {
  const d = new Date(at); d.setMonth(d.getMonth() - 6);
  const s = d.toISOString().slice(0, 10);
  return last && last.slice(0, 10) < s ? last.slice(0, 10) : s;
}
// 기간이 시작되기 직전에 있던 판. 없으면 기간 안에 처음 생긴 조례다.
export const baseVersion = (hist, since) => hist.filter(h => h.promulgated && h.promulgated < since).sort((a, b) => a.promulgated < b.promulgated ? -1 : 1).at(-1);
