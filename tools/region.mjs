// 행정구역 개편으로 새로 출범한 지자체에 옛 이름으로 남은 조례를 가려낸다.
// '인천광역시동구 영구임대…'처럼 붙여 쓴 이름도 읽는다.
export const namedArea = name => name.match(/^(?:\S+?(?:특별자치시|특별자치도|통합특별시|특별시|광역시|도)\s*)?([가-힣]{1,4}?[시군구])(?=\s)/)?.[1] ?? '';
export const formerArea = (name, unitName) => { const n = unitName && namedArea(name); return n && n !== unitName ? n : ''; };

const RANK = { word: 1, aid: 2, own: 3 };
// 옛 이름의 조례가 다루는 주제를 새 조례가 모두 같은 단계 이상으로 다루면 옛 지자체 조례로 돌린다.
// 새 조례가 아직 없으면 지방자치법 제31조에 따라 옛 조례를 이어 쓸 수 있으므로 지금 지역에 그대로 둔다.
export function splitFormer(items, units) {
  const moved = [];
  for (const u of units) {
    const mine = items.filter(i => i.u === u.id), now = mine.filter(i => !formerArea(i.n, u.name));
    for (const i of mine) {
      const was = formerArea(i.n, u.name);
      if (!was || !Object.entries(i.t).every(([t, l]) => now.some(o => RANK[o.t[t]] >= RANK[l]))) continue;
      moved.push(i); i.o = `(구)${u.sido} ${was}`; i.u = ''; i.l = 1; delete i.r;
    }
  }
  return moved;
}
