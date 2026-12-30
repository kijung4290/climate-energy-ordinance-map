'use strict';
const D = window.ORD, $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dot = d => d ? d.replaceAll('-', '. ').replace(/\. 0/g, '. ') + '.' : '확인 안 됨';
const LEVEL = { own: '전용 조례 있음', aid: '지원 조항 있음', word: '언급만 있음', none: '찾지 못함' };
const RANK = ['none', 'word', 'aid', 'own'];
const AREA = { 서울특별시: 'se', 인천광역시: 'ic', 경기도: 'gg', 강원특별자치도: 'gw', 충청남도: 'cn', 충청북도: 'cb', 경상북도: 'gb', 전북특별자치도: 'jb', 대구광역시: 'dg', 울산광역시: 'us', 전남광주통합특별시: 'jn', 경상남도: 'gn', 부산광역시: 'bs', 제주특별자치도: 'jj' };

if (!D) { $('#main').innerHTML = '<p class="empty">조례 자료(data/index.js)를 불러오지 못했습니다. data 폴더가 index.html과 같은 곳에 있는지 확인해 주세요.</p>'; throw new Error('자료 없음'); }
const unit = new Map(D.units.map(u => [u.id, u])), ord = new Map(D.items.map(i => [i.s, i]));
const full = u => (u.sido + ' ' + u.name).trim();
const byUnit = new Map(D.units.map(u => [u.id, []]));
// 공포했지만 아직 시행 전인 조례. 새로 제정한 것은 시행일부터 세고, 개정판은 그때까지 바로 전 판이 시행되므로 그대로 센다.
const TODAY = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);   // 한국 날짜
const soon = i => i.e > TODAY, waiting = i => soon(i) && /제정/.test(i.k);
for (const i of D.items) if (i.u && !waiting(i)) byUnit.get(i.u).push(i);
const level = (id, t) => RANK[Math.max(0, ...byUnit.get(id).map(i => RANK.indexOf(i.t[t] || 'none')))];
const deep = t => t === 'energy' || t === 'vulnerable';   // 지원의 구체성까지 나눠 보는 주제
const GIFT_ICON = { cost: 'budget', shared: 'idea', goods: 'gift', housing: 'home', shelter: 'location', care: 'heart', insurance: 'approve' };
const SIDO = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 전남광주통합특별시: '전남광주', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주' };
const img = (n, cls = '') => `<img src="assets/${n}.svg" alt=""${cls && ` class="${cls}"`}>`;
const wait = '<div class="dots" role="status" aria-label="조문을 불러오는 중입니다"><i></i><i></i><i></i></div>';
const blank = (text, pose = 'park-9') => `<div class="blank">${img(pose)}<p>${text}</p></div>`;
const pct = u => u.p ? (u.q / u.p * 100).toFixed(1) + '%' : '';
const giftsOf = i => [...new Set(Object.values(i.g || {}).flat())];
const short = n => n.length > 2 ? n.slice(0, -1) : n;

let S = {}, picks = [], shown = 50, opener = null, mode = 'ox';
try { if (localStorage.getItem('ord-mode') === 'step') mode = 'step'; } catch {}
try { picks = JSON.parse(localStorage.getItem('ord-compare') || '[]').filter(s => ord.has(s)); } catch {}
const F = { q: '', sido: '', lv: '', feat: '', sort: 'new' };

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  return { v: ['map', 'trend', 'list', 'peers', 'compare'].includes(p.get('v')) ? p.get('v') : 'map', t: D.topics[p.get('t')] ? p.get('t') : 'energy', r: unit.has(p.get('r')) ? p.get('r') : '', o: ord.has(p.get('o')) ? p.get('o') : '', p: unit.has(p.get('p')) ? p.get('p') : '', g: p.get('g') === 'sido' ? 'sido' : '' };
}
const link = c => '#' + new URLSearchParams(Object.entries({ ...S, ...c }).filter(([, v]) => v));
// 화면 상태(S)는 hashchange 뒤에야 바뀌므로, 이동할 때는 지금 주소를 기준으로 삼는다.
const go = c => { location.hash = '#' + new URLSearchParams(Object.entries({ ...readHash(), ...c }).filter(([, v]) => v)); };

function toast(m) { const t = $('#toast'); t.hidePopover?.(); t.showPopover?.();   // 상세 창보다 위에 띄운다
  t.textContent = m; t.classList.add('on'); clearTimeout(toast.k); toast.k = setTimeout(() => { t.classList.remove('on'); t.hidePopover?.(); }, 2400); }

// 분류만 다시 해도 조문 자료가 옛것과 섞이지 않게, 목록 파일에 붙은 내용 지문을 함께 쓴다.
const VER = document.querySelector('script[src*="data/index.js"]')?.src.split('?v=')[1] || D.at;
const loading = {};
function detail(sido) {
  const i = D.sidos.indexOf(sido);
  return loading[i] ??= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = `data/d${i}.js?v=${encodeURIComponent(VER)}`;
    s.onload = ok; s.onerror = () => { delete loading[i]; no(new Error('조문 자료를 불러오지 못했습니다.')); };
    document.head.append(s);
  });
}

const original = s => `https://www.law.go.kr/LSW/ordinInfoP.do?ordinSeq=${s}`;
// 조례를 열지 않고도 법령정보센터 원문으로 바로 간다.
const source = i => `<a class="src" href="${original(i.s)}" target="_blank" rel="noopener" aria-label="${esc(i.n)} 원문 새 창으로 열기">원문 <span aria-hidden="true">↗</span></a>`;
// 표시 셋: 파란 ✓는 지원 근거 있음, 노란 △는 조례에 말만 나옴, 빨간 ✕는 찾지 못함. 색을 가리기 어려워도 모양으로 읽는다.
const yes = l => l === 'own' || l === 'aid';
const state = l => yes(l) ? 'yes' : l === 'word' ? 'mid' : 'no';
const SAY = { yes: '있음', mid: '언급만', no: '찾지 못함' };
// 지원 항목이 조례에 나오지만 가구에 주는 근거는 아닌 경우(쉼터 냉방비, 계획에만 나온 말 등). 공동전기료는 따로 센다.
// 쉼터·안부 확인·기후보험은 기후위기 취약계층 보호 주제의 항목이다.
const GUARD = ['shelter', 'care', 'insurance'];
const mention = (i, g) => (i.t.vulnerable || i.t.energy && !GUARD.includes(g)) && i.f.includes(g) && !(g === 'cost' && giftsOf(i).includes('shared'));
const giftState = (id, g, own = giftMap(id)) => own[g] ? 'yes' : byUnit.get(id).some(i => mention(i, g)) ? 'mid' : 'no';
// 조례에 담긴 내용. 취약계층 조문만 살핀 조례는 조례 전체에서 찾은 것(h)을 더해 본다.
const whole = i => [...i.f, ...(i.h || []).filter(k => D.features[k])];
const tick = '<i class="m" aria-hidden="true"></i>';
const mark = (s, text = SAY[s]) => `<span class="ox ${s}">${tick}${esc(text)}</span>`;
const dotMark = (s, label = SAY[s]) => `<span class="ox only ${s}" role="img" aria-label="${esc(label)}">${tick}</span>`;
const oxKey = `<p class="oxkey">${Object.entries(SAY).map(([s, n]) => `<span><span class="ox only ${s}">${tick}</span>${n}</span>`).join('')}<button class="link" data-help="mark">읽는 방법</button></p>`;
const row = (i, more = '') => `<li><button class="row" data-ord="${i.s}"><strong>${esc(i.n)}</strong><time>${dot(i.p)}</time>
  <small>${esc(i.o)}${i.l ? ' (통합·개편 전 지자체)' : ''}</small><small>${esc(i.k)}${soon(i) ? ` · ${dot(i.e)} 시행` : ''}</small></button>${source(i)}${more}</li>`;
// 목록에서 단계와 지원 항목을 바로 알아보게
const brief = i => deep(S.t) ? `<p class="hint"><span class="badge ${i.t[S.t]}">${LEVEL[i.t[S.t]].replace(' 있음', '')}</span> ${i.g[S.t]?.length ? i.g[S.t].map(g => esc(D.gifts[g])).join(' · ') : ''}</p>` : '';
// 최근 여섯 달 사이 달라진 점을 짧은 꼬리표로
function vtags(i) {
  const v = i.v, n = v.e + v.a + v.c;
  if (v.n) return `<span class="tag new">${i.r ? '개편으로 다시 제정' : '새로 생김'}</span>`;
  return (v.k ? '<span class="tag hot">취약계층 조문 바뀜</span>' : '') + `<span class="tag">${n ? `조문 ${n}개 바뀜` : '조문 내용 그대로'}</span>`;
}
const names = `<datalist id="names">${D.units.map(u => `<option value="${esc(full(u))}">`).join('')}</datalist>`;
function findUnit(text) {
  const q = text.trim().replace(/\s+/g, ' ');
  if (!q) return null;
  const hit = D.units.filter(u => full(u) === q || u.name === q), some = hit.length ? hit : D.units.filter(u => full(u).includes(q));
  if (some.length === 1) return some[0];
  toast(some.length ? `‘${q}’에 맞는 지역이 ${some.length}곳입니다. 목록에서 시도까지 골라 주세요.` : `‘${q}’ 지역을 찾지 못했습니다.`);
  return null;
}

/* ── 지역별 현황 ── */
// 주제마다 쓰는 단계와 이름. 취약계층 주제만 지원의 구체성까지 나눈다.
const steps4 = t => deep(t)
  ? [['own', '전용 조례', '이 주제만 다루는 조례'], ['aid', '지원 조항', t === 'energy' ? '다른 조례나 임대주택 공동전기료' : '다른 조례에 지원 근거가 있음'], ['word', '언급만', '계획·책무에 낱말만 나옴'], ['none', '찾지 못함', '관련 조례를 찾지 못함']]
  : [['own', '조례 있음', '이 주제를 다루는 조례'], ['none', '찾지 못함', '관련 조례를 찾지 못함']];
// 지도는 ✓·△·✕로 먼저 보여 주고, 취약계층 주제는 네 단계로도 볼 수 있다.
const plainMode = t => !deep(t) || mode === 'ox';
const stepsOf = t => plainMode(t)
  ? [['yes', '있음', deep(t) ? '전용 조례나 지원 조항이 있음' : '이 주제를 다루는 조례가 있음'], ...(deep(t) ? [['mid', '언급만', '조례에 말은 나오지만 지원 근거는 없음']] : []), ['no', '찾지 못함', '관련 조례를 찾지 못함']]
  : steps4(t);
const tone = (t, l) => plainMode(t) ? state(l) : l;
// 하나라도 빠졌으면 100%, 하나라도 있으면 0%로 반올림하지 않는다.
const share = (n, all) => n && n < all ? Math.min(99, Math.max(1, Math.round(n / all * 100))) : n ? 100 : 0;
// 한 줄짜리 100% 막대. 합계가 항상 전체와 같다.
const stackBar = (t, count, all, who) => `<div class="track">${stepsOf(t).filter(([k]) => count[k]).map(([k, n]) => `<i class="${k}" style="width:calc(${count[k] / all * 100}% - 2px)" data-tip="${count[k]}곳|${esc(who)} ${n} (${share(count[k], all)}%)"></i>`).join('')}</div>`;
const tally = (us, t) => { const c = { own: 0, aid: 0, word: 0, none: 0 }; for (const u of us) c[level(u.id, t)]++; c.yes = c.own + c.aid; c.mid = c.word; c.no = c.none; return c; };

function viewMap() {
  const t = S.t, n = tally(D.units, t), all = D.units.length, L = stepsOf(t);
  const block = s => {
    const us = D.units.filter(u => u.sido === s), head = us.find(u => !u.name), kids = us.filter(u => u.name);
    const c = tally(kids, t), l = level(head.id, t);
    return `<section class="sido" style="grid-area:${AREA[s] || 'auto'}"><h2><button class="${tone(t, l)}" data-region="${head.id}" data-tip="${esc(s)} 본청|${LEVEL[l]}" aria-label="${esc(s)} 본청, ${LEVEL[l]}">${tick}${esc(s)}</button>${kids.length ? `<span>${kids.length}곳 중 <b>${c.yes}곳</b></span>` : ''}</h2>
      ${kids.length ? `<div class="tiles">${kids.map(u => { const v = level(u.id, t); return `<button class="${tone(t, v)}" data-region="${u.id}" data-tip="${esc(u.name)}|${LEVEL[v]}" aria-label="${esc(u.name)}, ${LEVEL[v]}">${tick}${esc(short(u.name))}</button>`; }).join('')}</div>` : ''}</section>`;
  };
  const mid = ['세종특별자치시', '대전광역시'];
  // 시도별: 지원 근거가 있는 시군구 비율이 높은 순
  const areas = D.sidos.map(s => { const us = D.units.filter(u => u.sido === s && u.name), c = tally(us, t); return { s, all: us.length, c, rate: us.length ? (c.own + c.aid) / us.length : 0, pct: share(c.own + c.aid, us.length || 1) }; }).filter(a => a.all).sort((a, b) => b.rate - a.rate || b.all - a.all);
  // 지원 항목별: 전용 조례와 지원 조항에 그 항목이 적힌 지자체 수
  const gifts = deep(t) ? Object.entries(D.gifts).map(([g, name]) => [g, name, D.units.filter(u => byUnit.get(u.id).some(i => i.g[t]?.includes(g))).length]).filter(([g, , c]) => c || !(t === 'energy' ? GUARD.includes(g) : g === 'shared')).sort((a, b) => b[2] - a[2]) : [];
  const most = Math.max(1, ...gifts.map(g => g[2]));
  const kinds = [['시도', '시도'], ['시', '시'], ['군', '군'], ['구', '자치구']].map(([k, name]) => { const us = D.units.filter(u => kindOf(u) === k), c = tally(us, t); return { name, all: us.length, c, pct: share(c.own + c.aid, us.length) }; });
  const low = [...kinds].sort((a, b) => a.pct - b.pct)[0], gap = Math.max(...kinds.map(k => k.pct)) - low.pct;
  const kindPanel = `<section class="panel"><h2>${gap >= 10 ? `${low.name === '시도' ? '시도 본청' : low.name + ' 지역'}이 ${low.pct}%로 가장 낮습니다` : '시도·시·군·자치구별 비율'}</h2><p class="note">시도 본청, 시, 군, 자치구로 나눠 ${deep(t) ? '지원 근거가' : '조례가'} 있는 비율을 견줍니다.</p><div class="hbs" style="--name:104px">${kinds.map(a => `<div class="hb"><span>${a.name} ${a.all}곳</span>${stackBar(t, a.c, a.all, a.name)}<b>${a.pct}%</b></div>`).join('')}</div></section>`;
  $('#main').innerHTML = `
    <section class="hero"><div><h2 class="lead">전국 지자체 ${all}곳 가운데 <em>${n.none + n.word}곳</em>에서는 ${esc(D.topics[t])} ${deep(t) ? '지원 근거를' : '조례를'} 찾지 못했습니다</h2>
      <p class="note">${deep(t) ? `이 가운데 ${n.word}곳은 조례에 말은 나오지만 지원할 근거가 없어 △로 표시합니다. ` : ''}지역을 누르면 그 지자체의 조례만 모아 보여 줍니다.</p>
      <form class="find" id="find"><input type="search" list="names" id="regionQ" placeholder="지역 이름 (예: 원주시)" aria-label="지역 이름">${names}<button class="btn main">보기</button></form></div>${img('park-11')}</section>
    <section class="clay levels${plainMode(t) ? ' two-way' : ''}" aria-label="전국 지자체 수">
      ${deep(t) ? `<div class="mode" role="group" aria-label="지도 보는 방법"><button data-mode="ox" aria-pressed="${mode === 'ox'}">있고 없음</button><button data-mode="step" aria-pressed="${mode === 'step'}">네 단계로 자세히</button></div>` : ''}<button class="link ask" data-help="mark">읽는 방법</button>
      <div class="seg">${L.filter(([k]) => n[k]).map(([k, name]) => `<i class="${k}" style="flex-grow:${n[k]}" data-tip="${n[k]}곳|${name} (${share(n[k], all)}%)">${n[k] / all > .06 ? share(n[k], all) + '%' : ''}</i>`).join('')}</div>
      <div class="keys" role="group" aria-label="지도에서 한 단계만 보기">${L.map(([k, name, sub]) => `<button data-level="${k}" aria-pressed="false"><i class="${k}">${tick}</i><div><strong>${n[k]}곳</strong><span>${name}</span><small>${sub}</small></div></button>`).join('')}</div>
    </section>
    <div class="map${plainMode(t) ? ' two-way' : ''}">${D.sidos.filter(s => !mid.includes(s)).map(block).join('')}<div class="stack" style="grid-area:dj">${mid.map(block).join('')}</div></div>
    <div class="two even">
      <section class="panel"><h2>${deep(t) ? '지원 근거가 있는 시군구 비율' : '조례가 있는 시군구 비율'}</h2><p class="note">시도마다 시군구를 100%로 놓고 단계를 나눴습니다. 오른쪽 숫자는 ${deep(t) ? '전용 조례와 지원 조항을 더한' : '조례가 있는'} 비율입니다.</p>
        <div class="legend" aria-hidden="true">${L.map(([k, name]) => `<span><i class="${k}"></i>${name}</span>`).join('')}</div>
        <div class="hbs">${areas.map(a => `<div class="hb"><span>${SIDO[a.s] || esc(a.s)}</span>${stackBar(t, a.c, a.all, SIDO[a.s] || a.s)}<b>${a.pct}%</b></div>`).join('')}</div>
        <details><summary>표로 보기</summary><div class="scroll"><table class="cmp" style="min-width:0"><thead><tr><th>시도</th>${steps4(t).map(([, name]) => `<th>${name}</th>`).join('')}</tr></thead><tbody>${areas.map(a => `<tr><th scope="row">${esc(a.s)}</th>${steps4(t).map(([k]) => `<td>${a.c[k]}곳</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></section>
      <div class="col-stack">${deep(t) ? `<section class="panel"><h2>조례에 적힌 지원 항목</h2><p class="note">전용 조례와 지원 조항에 그 항목이 적힌 지자체 수입니다. 한 곳이 여러 항목에 들어갈 수 있습니다.</p>
        <div class="hbs" style="--name:188px">${gifts.map(([g, name, c]) => `<div class="hb" data-tip="${c}곳|${esc(name)} (전국 ${share(c, all)}%)"><span>${img('icon-' + GIFT_ICON[g])}${esc(name)}</span><div class="track">${c ? `<i class="fill" style="width:${c / most * 100}%"></i>` : ''}</div><b>${c}곳</b></div>`).join('')}</div></section>` : `<section class="panel"><h2>최근 공포된 조례</h2><ul class="rows" style="margin-top:8px">${D.items.filter(i => i.t[t] && !i.l).slice(0, 5).map(i => row(i)).join('')}</ul></section>`}${kindPanel}</div>
    </div>`;
  $('#find').onsubmit = e => { e.preventDefault(); const u = findUnit($('#regionQ').value); if (u) go({ r: u.id, o: '' }); };
}

/* ── 변화 추이 ── */
function viewTrend() {
  const t = S.t, own = D.items.filter(i => i.t[t] === 'own' && !i.l && !waiting(i)), now = +D.at.slice(0, 4);
  const made = {}, amended = {};
  for (const i of own) { if (i.a && !i.r) { const y = +i.a.slice(0, 4); made[y] = (made[y] || 0) + 1; } for (const y of i.y) amended[y] = (amended[y] || 0) + 1; }
  const from = Math.max(Math.min(now - 9, ...Object.keys(made).map(Number)), now - 19), years = Array.from({ length: now - from + 1 }, (_, k) => from + k);
  const top = Math.max(1, ...years.map(y => made[y] || 0)), unitStep = [1, 2, 5, 10, 20, 50, 100].find(k => top / k <= 5) || 200, ceil = Math.ceil(top / unitStep) * unitStep, peak = years.reduce((a, y) => (made[y] || 0) > (made[a] || 0) ? y : a, years[0]);
  // 제정일을 아는 조례를 해마다 쌓은 수
  let run = Object.entries(made).filter(([y]) => +y < from).reduce((x, [, v]) => x + v, 0);
  const grown = years.map(y => run += made[y] || 0), W = 720, H = 190, px = k => 8 + k * (W - 60) / (years.length - 1), py = v => H - 30 - v / Math.max(1, run) * (H - 62);
  const line = grown.map((v, k) => px(k).toFixed(1) + ',' + py(v).toFixed(1)).join(' '), changed = D.items.filter(i => i.v && i.t[t] && !waiting(i)).length;
  const again = own.filter(i => i.r).length;
  const year = new Date(D.at); year.setFullYear(year.getFullYear() - 1);
  const fresh = own.filter(i => i.a && !i.r && i.a >= year.toISOString().slice(0, 10)).length;
  $('#main').innerHTML = `
    <h2 class="lead">${esc(D.topics[t])} 조례는 <em>${peak}년</em>에 가장 많이 생겼습니다</h2>
    <div class="stats"><section class="clay stat"><p>지금 시행 중인 ${deep(t) ? '전용 ' : ''}조례</p><strong>${own.length}<small>개</small></strong></section><section class="clay stat"><p>최근 1년 사이 제정</p><strong>${fresh}<small>개</small></strong></section><section class="clay stat"><p>최근 여섯 달 사이 변화</p><strong>${changed}<small>개</small></strong></section></div>
    <div class="two"><div class="col-stack"><section class="panel"><h2>해마다 새로 생긴 조례</h2>
      <div class="cols" role="img" aria-label="연도별 제정 조례 수. 가장 많은 해는 ${peak}년 ${made[peak] || 0}개입니다. 같은 숫자를 아래 표에서 볼 수 있습니다.">
      ${Array.from({ length: Math.round(ceil / unitStep) }, (_, k) => (k + 1) * unitStep).map(v => `<div class="grid" style="bottom:${v / ceil * 88}%"><em>${v}</em></div>`).join('')}
      ${years.map(y => { const v = made[y] || 0; return `<div class="col${y === peak ? ' peak' : ''}" data-tip="${v}개|${y}년 제정 · 개정 ${amended[y] || 0}회">${v && (y === peak || y === now) ? `<b>${v}</b>` : ''}<i style="height:${v / ceil * 88}%"></i></div>`; }).join('')}</div>
      <div class="years${years.length > 12 ? ' many' : ''}" aria-hidden="true">${years.map(y => `<span>${years.length > 12 ? "'" + String(y).slice(2) : `<i>${String(y).slice(0, 2)}</i>${String(y).slice(2)}`}</span>`).join('')}</div>
      <details><summary>제정·개정 횟수 표로 보기</summary><div class="scroll"><table class="cmp" style="min-width:0"><thead><tr><th>연도</th><th>제정</th><th>개정</th><th>쌓인 수</th></tr></thead><tbody>${years.map((y, k) => `<tr><th scope="row">${y}</th><td>${made[y] || 0}개</td><td>${amended[y] || 0}회</td><td>${grown[k]}개</td></tr>`).reverse().join('')}</tbody></table></div></details>
      <p class="note">이미 폐지된 조례는 들어 있지 않아, 예전 해의 수는 당시 실제보다 적을 수 있습니다.${again ? ` 2026년 7월부터 1년 동안 전남광주통합특별시와 인천의 새 구에서 제정한 ${again}개는 개편에 따라 다시 만든 조례가 섞여 있어 그래프에서 뺐습니다.` : ''}</p></section>
    <section class="panel"><h2>조례가 쌓여 온 모습</h2><p class="note">지금 시행 중인 조례를 제정한 해 순서로 더했습니다. 제정일을 모르거나 개편으로 다시 만든 조례는 뺐습니다.</p>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${years[0]}년 ${grown[0]}개에서 ${now}년 ${run}개로 늘었습니다.">
      <line x1="0" x2="${W - 44}" y1="${H - 30}" y2="${H - 30}" stroke="#aab3c2"/>
      <polygon points="${px(0)},${H - 30} ${line} ${px(years.length - 1)},${H - 30}" fill="var(--bar)" opacity=".13"/>
      <polyline points="${line}" fill="none" stroke="var(--bar)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${px(years.length - 1)}" cy="${py(run)}" r="6.5" fill="var(--bar)" stroke="var(--card)" stroke-width="3"/>
      <text class="v" x="${px(years.length - 1)}" y="${py(run) - 15}" text-anchor="middle">${run}개</text>
      ${years.map((y, k) => `${k === 0 || k === years.length - 1 || (k % 5 === 0 && years.length - 1 - k > 2) ? `<text x="${px(k)}" y="${H - 10}" text-anchor="${k ? 'middle' : 'start'}">${y}</text>` : ''}<rect class="hit" x="${px(k) - (W - 60) / (years.length - 1) / 2}" y="0" width="${(W - 60) / (years.length - 1)}" height="${H - 30}" fill="transparent" data-tip="${grown[k]}개|${y}년까지 쌓인 조례"/>`).join('')}</svg></section></div>
    <section class="panel"><h2>최근 여섯 달 사이 달라진 조례</h2><p class="note">${dot(D.since)}부터 ${dot(D.at.slice(0, 10))}까지 공포된 조례입니다. 조례를 누르면 개정 전후 조문을 견줘 볼 수 있습니다.</p>
      <div class="filters"><select id="gkind" aria-label="달라진 내용"><option value="">달라진 조례 모두</option><option value="n">새로 생긴 조례</option>${deep(t) ? '<option value="k">취약계층 조문이 바뀐 조례</option>' : ''}</select>
      <select id="gsido" aria-label="시도"><option value="">전국</option>${D.sidos.map(s => `<option>${esc(s)}</option>`).join('')}</select></div><div id="news"></div></section></div>`;
  let more = 7;
  const draw = () => {
    const kind = $('#gkind').value, sido = $('#gsido').value;
    const r = D.items.filter(i => i.v && i.t[t] && !waiting(i) && (!sido || i.sd === sido) && (!kind || (kind === 'n' ? i.v.n && !i.r : i.v.k)));
    $('#news').innerHTML = r.length ? `<p class="count">${r.length}개</p><ul class="rows">${r.slice(0, more).map(i => row(i, `<p class="hint">${vtags(i)}</p>`)).join('')}</ul>${r.length > more ? '<p class="acts"><button class="btn" id="newsMore">더 보기</button></p>' : ''}` : blank('이 조건에 맞는 변화가 없습니다.<br>시도나 내용 조건을 넓혀 보세요.');
    if ($('#newsMore')) $('#newsMore').onclick = () => { more += 20; draw(); };
  };
  $('#gkind').onchange = $('#gsido').onchange = () => { more = 7; draw(); };
  draw();
}

/* ── 조례 찾기 ── */
function matches() {
  const q = F.q.trim().split(/\s+/).filter(Boolean);
  const r = D.items.filter(i => i.t[S.t] && (!F.lv || !deep(S.t) || i.t[S.t] === F.lv) && (!F.sido || i.sd === F.sido) && (!F.feat || (deep(S.t) ? i.f : whole(i)).includes(F.feat)) && q.every(w => (i.o + ' ' + i.n).includes(w)));
  if (F.sort === 'many') r.sort((a, b) => whole(b).length - whole(a).length || (a.p < b.p ? 1 : -1));
  if (F.sort === 'org') r.sort((a, b) => a.o.localeCompare(b.o, 'ko'));
  return r;
}
function viewList() {
  const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
  $('#main').innerHTML = `<h2 class="lead">${esc(D.topics[S.t])} 조례 찾기</h2>
    <div class="filters"><input type="search" id="fq" placeholder="지역이나 조례 이름" aria-label="지역이나 조례 이름" value="${esc(F.q)}">
    <select id="fsido" aria-label="시도">${opt({ '': '전국', ...Object.fromEntries(D.sidos.map(s => [s, s])) }, F.sido)}</select>
    <select id="flv" aria-label="조례 형태">${opt(deep(S.t) ? { '': '전용·지원 조항·언급 모두', own: '전용 조례', aid: '지원 조항이 있는 조례', word: '언급만 있는 조례' } : { '': '모든 조례' }, F.lv)}</select>
    <select id="ffeat" aria-label="담긴 내용">${opt({ '': '담긴 내용 전체', ...D.features }, F.feat)}</select>
    <select id="fsort" aria-label="정렬">${opt({ new: '최근 바뀐 순', many: '담긴 내용이 많은 순', org: '지역 이름순' }, F.sort)}</select></div>
    <div id="result"></div>`;
  const draw = () => {
    const r = matches();
    $('#result').innerHTML = `<div class="count"><span>${r.length}개</span>${r.length ? '<button class="btn" id="csv">엑셀용 파일(CSV) 받기</button>' : ''}</div>` + (r.length
      ? `<ul class="rows panel">${r.slice(0, shown).map(i => row(i, brief(i))).join('')}</ul>${r.length > shown ? `<p class="acts"><button class="btn" id="more">50개 더 보기</button></p>` : ''}`
      : blank('조건에 맞는 조례가 없습니다.<br>담긴 내용이나 시도 조건을 넓혀 보세요.'));
    if ($('#more')) $('#more').onclick = () => { shown += 50; draw(); };
    if ($('#csv')) $('#csv').onclick = () => csv(r);
  };
  for (const [id, k] of [['fq', 'q'], ['fsido', 'sido'], ['flv', 'lv'], ['ffeat', 'feat'], ['fsort', 'sort']]) $('#' + id).oninput = e => { F[k] = e.target.value; shown = 50; draw(); };
  draw();
}
function csv(r) {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['지자체', '조례 이름', '형태', '제정일', '최근 공포일', '시행일', '구분', '지원 항목', '담긴 내용', '원문 주소'], ...r.map(i => [i.o, i.n, LEVEL[i.t[S.t]], i.a, i.p, i.e, i.k, giftsOf(i).map(g => D.gifts[g]).join(', '), (deep(S.t) ? i.f : whole(i)).map(f => D.features[f]).join(', '), original(i.s)])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map(l => l.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `${D.topics[S.t]}_조례_${D.at.slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ── 비교 ── */
function savePicks() { try { localStorage.setItem('ord-compare', JSON.stringify(picks)); } catch {} count(); }
function count() { const b = $('#cmpCount'); b.hidden = !picks.length; b.textContent = picks.length; }
function toggle(s) {
  if (picks.includes(s)) picks = picks.filter(p => p !== s);
  else if (picks.length >= 4) return toast('비교는 4개까지 담을 수 있습니다. 비교 화면에서 하나를 빼 주세요.');
  else picks.push(s);
  savePicks(); toast(picks.includes(s) ? '비교에 담았습니다.' : '비교에서 뺐습니다.');
}
// 긴 조문에서는 관련 낱말이 든 줄만 뽑아 보여 준다.
function gist(lines) {
  const hit = lines.filter(l => /취약|빈곤|소외|에너지\s*복지|폭염|한파|(냉|난)방/.test(l)), t = (hit.length ? hit : lines).join(' ');
  return (hit.length && hit[0] !== lines[0] ? '… ' : '') + (t.length > 300 ? t.slice(0, 300) + '…' : t);
}
async function viewCompare() {
  const c = picks.map(s => ord.get(s));
  if (!c.length) { $('#main').innerHTML = `<section class="hero"><div><h2 class="lead">비교할 조례를 담아 주세요</h2><p class="note">조례를 열고 ‘비교에 담기’를 누르면 최대 4개까지 나란히 볼 수 있습니다.</p><p class="acts"><a class="btn main" style="display:inline-flex;align-items:center;text-decoration:none" href="${link({ v: 'list' })}">조례 찾기</a></p></div>${img('park-11')}</section>`; return; }
  $('#main').innerHTML = wait;
  try { await Promise.all(c.map(i => detail(i.sd))); } catch (e) { $('#main').innerHTML = `<p class="empty">${esc(e.message)} 새로고침해 주세요.</p>`; return; }
  if (S.v !== 'compare') return;
  const tr = (h, f, cls = '') => `<tr${cls && ` class="${cls}"`}><th scope="row">${h}</th>${c.map(i => `<td>${f(i)}</td>`).join('')}</tr>`;
  // 항목마다 조례 사이에 차이가 나는지 보고, 다른 것부터 늘어놓는다.
  const has = y => y ? 'yes' : 'no', plainKeys = Object.entries(D.features).filter(([k]) => !D.gifts[k]);
  const checks = [['지원 문구 (‘지원할 수 있다’, ‘지원한다’)', i => has(i.b || i.j || i.h?.includes('may'))],
    ...Object.entries(D.gifts).map(([k, n]) => [n, i => giftsOf(i).includes(k) ? 'yes' : mention(i, k) ? 'mid' : 'no']),
    ...plainKeys.map(([k, n]) => [n, i => has(whole(i).includes(k))])].map(([n, f]) => [n, f, new Set(c.map(f))]);
  const only = s => checks.filter(x => x[2].size === 1 && x[2].has(s)), diff = checks.filter(x => x[2].size > 1), same = only('yes'), half = only('mid'), none = only('no');
  const group = (title, list, cls) => list.length ? `<tbody class="${cls}"><tr class="grp"><th scope="rowgroup" colspan="${c.length + 1}">${title} <b>${list.length}개</b></th></tr>${list.map(([n, f]) => tr(esc(n), i => dotMark(f(i)))).join('')}</tbody>` : '';
  const place = i => { const u = unit.get(i.u); return u?.name ? `${esc(u.name)}<small>${esc(SIDO[u.sido])}</small>` : esc(i.o); };
  const top = i => `<th scope="col"><strong>${place(i)}</strong><button class="link" data-ord="${i.s}">${esc(i.n)}</button><button class="link drop" data-drop="${i.s}" aria-label="${esc(i.n)} 비교에서 빼기">빼기</button></th>`;
  $('#main').innerHTML = `<h2 class="lead">${c.length < 2 ? '조례를 하나 더 담으면 차이를 견줄 수 있습니다' : diff.length ? `조례 ${c.length}개를 견주니 <em>${diff.length}가지</em>가 다릅니다` : `조례 ${c.length}개에 담긴 내용이 모두 같습니다`}</h2>
    ${oxKey}<div class="scroll"><table class="cmp oxt" style="--n:${c.length}"><thead><tr><td></td>${c.map(top).join('')}</tr></thead>
    ${c.length > 1 ? group('차이가 나는 항목', diff, 'differ') + group('모두 있는 항목', same, '') + group('모두 언급만 있는 항목', half, '') + group('모두 찾지 못한 항목', none, '') : group('있는 항목', same, '') + group('언급만 있는 항목', half, '') + group('찾지 못한 항목', none, '')}</table></div>
    <h2 class="lead sub">날짜와 조문</h2>
    <div class="scroll"><table class="cmp"><thead><tr><td></td>${c.map(i => `<th scope="col">${esc(i.n)}<br><small>${esc(i.o)}</small><br>${source(i)}</th>`).join('')}</tr></thead><tbody>
    ${tr('제정일', i => dot(i.a))}${tr('최근 공포일', i => `${dot(i.p)} ${esc(i.k)}${soon(i) ? `<br><small>${dot(i.e)} 시행 예정</small>` : ''}`)}
    ${tr('지원 항목', i => giftsOf(i).length ? giftsOf(i).map(g => `<span class="tag">${esc(D.gifts[g])}</span>`).join('') : '<span class="n">찾지 못함</span>')}
    ${tr('관련 조문', i => { const x = window.ORD_DETAIL[i.s].x.filter(a => a[2].length); return x.length ? x.slice(0, 6).map(a => `<p><b>${esc(a[0])}</b><br>${esc(gist(a[1]))}</p>`).join('') : '<span class="n">조례 전문을 열어 확인해 주세요.</span>'; })}
    </tbody></table></div>`;
}

/* ── 비슷한 지역 ── */
const kindOf = u => !u.name ? '시도' : u.name.slice(-1);
function peersOf(u) {
  return D.units.filter(x => x !== u && x.p && kindOf(x) === kindOf(u)).sort((a, b) => Math.abs(Math.log(a.p / u.p)) - Math.abs(Math.log(b.p / u.p))).slice(0, 8);
}
// 그 지역에서 지원 항목별로 근거가 되는 조례 하나
function giftMap(id) {
  const m = {};
  for (const i of byUnit.get(id)) for (const g of giftsOf(i)) m[g] ??= i;
  return m;
}
function viewPeers() {
  let id = S.p;
  if (!id) try { id = localStorage.getItem('ord-home') || ''; } catch {}
  const u = unit.get(id), form = `<form class="find" id="pfind"><input type="search" list="names" id="peerQ" placeholder="지역 이름 (예: 원주시)" aria-label="비교할 지역 이름" value="">${names}<button class="btn main">${u ? '지역 바꾸기' : '비교하기'}</button></form>`;
  const bind = () => { $('#pfind').onsubmit = e => { e.preventDefault(); const x = findUnit($('#peerQ').value); if (x) go({ p: x.id }); }; };
  if (!u || !u.p) { $('#main').innerHTML = `<section class="hero"><div><h2 class="lead">우리 지역에 있고 없는 것을 견줘 보세요</h2><p class="note">지역을 고르면 인구가 가장 비슷한 8곳이나 같은 시도의 다른 시군구와 조례를 견줍니다.</p>${form}</div>${img('park-2')}</section>`; return bind(); }
  try { localStorage.setItem('ord-home', u.id); } catch {}
  const kin = D.units.filter(x => x !== u && x.sido === u.sido && x.name), inside = S.g === 'sido' && kin.length > 0;
  const ps = inside ? kin : peersOf(u), G = Object.entries(D.gifts), me = u.name || u.sido, kind = { 시도: '시도', 시: '시', 군: '군', 구: '자치구' }[kindOf(u)];
  const who = inside ? `${SIDO[u.sido]} ${u.name ? '다른 ' : ''}시군구` : '비슷한 지역', maps = new Map([u, ...ps].map(x => [x.id, giftMap(x.id)]));
  // 견주는 항목: 취약계층 두 주제의 지원 근거와 지원 항목
  const cols = [['energy', '에너지 지원 근거', x => state(level(x.id, 'energy'))], ['vulnerable', '취약계층 보호 근거', x => state(level(x.id, 'vulnerable'))], ...G.map(([g, n]) => [g, n, x => giftState(x.id, g, maps.get(x.id))])]
    .map(([k, n, f]) => ({ k, n, f, mine: f(u), c: ps.filter(x => f(x) === 'yes').length }));
  const lack = cols.filter(x => x.mine !== 'yes' && x.c).sort((a, b) => b.c - a.c), have = cols.filter(x => x.mine === 'yes').sort((a, b) => a.c - b.c), top = lack[0], big = lack.filter(x => x.c * 2 >= ps.length);
  const bar = x => `<li>${dotMark(x.mine)}<span>${esc(x.n)}</span><div class="track"><i class="fill" style="width:${x.c / ps.length * 100}%"></i></div><b>${ps.length}곳 중 ${x.c}곳</b></li>`;
  const cell = (x, { k, n, f, mine }) => {
    const y = f(x), gap = x !== u && y === 'yes' && mine !== 'yes' ? ' class="gap"' : '', name = esc(x.name || x.sido);
    if (k === 'energy' || k === 'vulnerable') return `<td${gap}>${dotMark(y, `${n} ${SAY[y]}`)}<small>${LEVEL[level(x.id, k)].replace(' 있음', '')}</small></td>`;
    const i = maps.get(x.id)[k];
    return `<td${gap}>${i ? `<button class="ox only yes" data-ord="${i.s}" aria-label="${name} ${esc(n)} 있음: ${esc(i.n)} 열기" title="${esc(i.n)}">${tick}</button>` : dotMark(y, `${n} ${SAY[y]}`)}</td>`;
  };
  const line = x => `<tr${x === u ? ' class="me"' : ''}><th scope="row"><button class="link" data-region="${x.id}">${esc(x.name || x.sido)}</button><small>${x.name && !inside ? esc(SIDO[x.sido]) + ' · ' : ''}${x.p ? x.p.toLocaleString() + '명' : ''}</small></th>${cols.map(k => cell(x, k)).join('')}</tr>`;
  $('#main').innerHTML = `<section class="hero"><div><h2 class="lead">${top ? `${esc(who)} ${ps.length}곳 가운데 <em>${top.c}곳</em>에 있는 <span class="nb">‘${esc(top.n)}’</span>, ${esc(me)}${top.mine === 'mid' ? '에는 언급만 있습니다' : '에서는 찾지 못했습니다'}` : `${esc(who)}에 있는 항목이 ${esc(me)}에도 모두 있습니다`}</h2>
    <p class="note">${inside ? `${esc(u.sido)}의 ${u.name ? '다른 ' : ''}시군구 ${ps.length}곳과 견줬습니다.` : `인구가 가장 비슷한 ${kind} ${ps.length}곳과 견줬습니다.`} ${big.length > 1 ? `절반 넘는 곳에 있지만 근거를 찾지 못한 항목이 ${big.length}개입니다.` : ''}</p>${form}
    ${kin.length ? `<div class="mode" role="group" aria-label="견줄 지역"><a href="${link({ g: '' })}"${inside ? '' : ' aria-current="true"'}>인구 비슷한 ${kind} 8곳</a><a href="${link({ g: 'sido' })}"${inside ? ' aria-current="true"' : ''}>${esc(SIDO[u.sido])} ${u.name ? '다른 ' : ''}시군구 ${kin.length}곳</a></div>` : ''}</div>${img(lack.length ? 'park-11' : 'park-12')}</section>
    <div class="two even gaps"><section class="panel"><h2>다른 곳에 있지만 ${esc(me)}에서 근거를 찾지 못한 것 <b>${lack.length}개</b></h2>${lack.length ? `<ul class="vs">${lack.map(bar).join('')}</ul>` : '<p class="note">없습니다.</p>'}</section>
      <section class="panel"><h2>${esc(me)}에 있는 것 <b>${have.length}개</b></h2>${have.length ? `<ul class="vs">${have.map(bar).join('')}</ul><p class="note">막대가 짧을수록 다른 곳에 드문 항목입니다.</p>` : '<p class="note">찾지 못했습니다.</p>'}</section></div>
    <h2 class="lead sub">지역별로 있고 없음</h2>${oxKey}
    <div class="scroll"><table class="cmp peers"><thead><tr><th scope="col">지역</th>${cols.map(x => `<th scope="col">${esc(x.n)}</th>`).join('')}</tr></thead><tbody>${[u, ...ps].map(line).join('')}</tbody><tfoot><tr><th scope="row">있는 곳 (${ps.length}곳 중)</th>${cols.map(x => `<td class="num">${x.c}곳<div class="meter"><i style="width:${x.c / ps.length * 100}%"></i></div></td>`).join('')}</tr></tfoot></table></div>
    <p class="note">노란 칸은 ${esc(me)}에서 근거를 찾지 못했지만 그 지역에는 있는 항목입니다. ✓를 누르면 근거 조례가 열립니다. 인구: 행정안전부 주민등록 인구통계, ${esc(D.month.replace('-', '년 '))}월. 지원 항목은 전용 조례와 지원 조항에 적힌 것만 셌고, 계획이나 책무에 낱말만 나온 것은 뺐습니다.</p>`;
  bind();
}

/* ── 개정 전후 비교 ── */
const plain = x => x.replace(/<[^>]*(개정|신설|삭제|이동)[^>]*>/g, '').replace(/[ㆍ‧∙•･·]/g, '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/[\s.,]/g, '');
// 두 목록에서 같은 것·지운 것·더한 것을 순서대로 늘어놓는다 (최장 공통 부분열)
function steps(a, b, key) {
  const x = a.map(key), y = b.map(key), n = x.length, m = y.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) out.push(['=', b[j++], i++]);
    else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) out.push(['-', a[i++]]);
    else out.push(['+', b[j++]]);
  }
  return out;
}
function words(a, b) {
  const cut = t => t.match(/\S+\s*/g) || [], x = cut(a), y = cut(b), whole = `<p><del>${esc(a)}</del></p><p><ins>${esc(b)}</ins></p>`;
  if (x.length * y.length > 3e5) return whole;
  const st = steps(x, y, plain), same = st.filter(p => p[0] === '=').length;
  if (same < Math.max(x.length, y.length) * .3) return whole;   // 거의 새로 쓴 줄은 통째로 견준다
  let html = '', run = '', op = '=';
  const flush = () => { if (run) html += op === '=' ? esc(run) : op === '-' ? `<del>${esc(run)}</del>` : `<ins>${esc(run)}</ins>`; run = ''; };
  for (const [o, w] of st) { if (o !== op) { flush(); op = o; } run += w; }
  flush();
  return `<p>${html}</p>`;
}
function diffLines(a, b) {
  // 조문 끝의 <개정 2026. 5. 15.> 꼬리표는 달라진 글로 보이지 않게 먼저 뗀다.
  [a, b] = [a, b].map(x => x.map(l => l.replace(/\s*<[^>]*(개정|신설|삭제|이동)[^>]*>/g, '')));
  const out = []; let del = [], ins = [], gap = false;
  const flush = () => { for (let k = 0; k < Math.max(del.length, ins.length); k++) out.push(del[k] !== undefined && ins[k] !== undefined ? words(del[k], ins[k]) : del[k] !== undefined ? `<p><del>${esc(del[k])}</del></p>` : `<p><ins>${esc(ins[k])}</ins></p>`); if (del.length || ins.length) gap = false; del = []; ins = []; };
  for (const [o, l] of steps(a, b, plain)) { if (o === '=') { flush(); if (!gap) { out.push('<p class="skip-line">…</p>'); gap = true; } } else (o === '-' ? del : ins).push(l); }
  flush();
  return out.join('');
}
function changes(i, d) {
  const v = i.v; if (!v) return '';
  const h = '<h3>최근 여섯 달 사이 달라진 점</h3>';
  if (v.n) return h + `<p>${dot(i.a || i.p)}에 새로 생긴 조례입니다.${i.r ? ' 행정구역 개편에 따라 옛 조례를 다시 만든 것일 수 있습니다.' : ''}</p>`;
  const list = d.w.x, from = `<p class="note">${dot(d.w.p)} 판과 견줬습니다.`;
  if (!list.length) return h + from + ` ${v.m ? '기관 이름이나 표현만 다듬었고 조문 내용은 그대로입니다.' : '조문 내용은 그대로입니다. 부칙이나 별표가 바뀌었을 수 있습니다.'}</p>`;
  const one = ([type, k, label, lines]) => { const now = d.x[k]; return `<div class="art plain diff"><b>${esc(now ? now[0] : label)} <span class="tag">${{ edit: '고침', add: '새 조문', cut: '없앰' }[type]}</span></b>${type === 'edit' ? (label !== now[0] ? `<p class="skip-line">이전 제목: ${esc(label)}</p>` : '') + (diffLines(lines, now[1]).replace(/^(<p class="skip-line">…<\/p>)$/, '') || '<p class="skip-line">제목이나 번호만 바뀌었습니다.</p>') : type === 'add' ? now[1].map(l => `<p><ins>${esc(l)}</ins></p>`).join('') : lines.map(l => `<p><del>${esc(l)}</del></p>`).join('')}</div>`; };
  const sorted = [...list].sort((a, b) => b[4] - a[4]);
  return h + from + ' <del>지운 글</del>과 <ins>새 글</ins>을 표시합니다.</p>' + sorted.slice(0, 5).map(one).join('') + (sorted.length > 5 ? `<details><summary>달라진 조문 ${sorted.length - 5}개 더 보기</summary>${sorted.slice(5).map(one).join('')}</details>` : '');
}

/* ── 상세 창 ── */
const head = back => `<div class="sh">${back ? `<button class="btn" data-back>← ${esc(back)}</button>` : '<span></span>'}<button class="btn" data-close>닫기</button></div>`;
function sheetRegion(u) {
  const mine = byUnit.get(u.id), det = window.ORD_DETAIL || {};
  // 다른 조례에 든 조항이면 어느 조문인지, 무엇을 주는지 함께 보여 준다. 조문 자료는 늦게 도착할 수 있다.
  const where = (i, t) => {
    const l = i.t[t], x = det[i.s]?.x, out = [];
    if (deep(t) && l !== 'word') out.push(i.g[t]?.length ? `지원 항목: ${i.g[t].map(g => esc(D.gifts[g])).join(', ')}` : '냉난방비·물품 같은 지원 항목은 찾지 못했습니다.');
    if (x && l === 'aid') out.push('지원 조문: ' + x.filter(a => a[2].includes(t) && a[3]).map(a => esc(a[0])).join(', '));
    if (x && l === 'word') out.push('언급된 조문: ' + x.filter(a => a[2].includes(t)).map(a => esc(a[0])).join(', '));
    if (i.v) out.push(vtags(i));
    return out.map(o => `<p class="hint">${o}</p>`).join('');
  };
  const sec = Object.entries(D.topics).map(([t, n]) => {
    const l = level(u.id, t), its = mine.filter(i => i.t[t]).sort((a, b) => RANK.indexOf(b.t[t]) - RANK.indexOf(a.t[t]));
    return `<section class="st" data-topic="${t}"><header><span>${esc(n)}</span><span class="badge ${l}">${LEVEL[l]}</span></header>
      ${its.length ? `<ul class="rows">${its.map(i => row(i, where(i, t))).join('')}</ul>` : ''}</section>`;
  }).join('');
  const later = D.items.filter(i => i.u === u.id && waiting(i)), next = later.length ? `<section class="st"><header><span>시행 예정 조례</span></header><p class="note">시행일부터 위 현황에 들어갑니다.</p><ul class="rows">${later.map(i => row(i)).join('')}</ul></section>` : '';
  const has = giftMap(u.id), kids = D.units.some(x => x.sido === u.sido && x.name && x !== u);
  const four = `<ul class="four">${Object.entries(D.topics).map(([t, n]) => { const l = level(u.id, t); return `<li class="${state(l)}">${tick}<span>${esc(n)}</span><small>${deep(t) ? LEVEL[l].replace(' 있음', '') : yes(l) ? '조례 있음' : LEVEL[l]}</small></li>`; }).join('')}</ul>`;
  const shelf = `<h3>지원 항목 한눈에</h3><ul class="shelf" style="margin-top:0">${Object.entries(D.gifts).map(([g, n]) => { const s = giftState(u.id, g, has); return `<li class="${s === 'yes' ? '' : 'off'}">${img('icon-' + GIFT_ICON[g])}${esc(n)}${mark(s)}</li>`; }).join('')}</ul><h3>주제별 조례</h3>`;
  return head() + `<div class="sb"><h2 id="sheetTitle" class="place">${img('icon-location')}${esc(full(u))}</h2><p class="note">이 지자체의 조례 ${mine.length}개입니다.${u.p ? ` 인구 ${u.p.toLocaleString()}명, 65세 이상 ${pct(u)}.` : ''}</p>${four}<div class="acts"><button class="btn main" data-print="${u.id}">A4 한 장 인쇄</button><button class="btn" data-copy="${u.id}">현황 요약 복사</button><a class="btn" href="${link({ v: 'peers', p: u.id, g: '', r: '', o: '' })}">비슷한 지역과 비교</a>${kids ? `<a class="btn" href="${link({ v: 'peers', p: u.id, g: 'sido', r: '', o: '' })}">${esc(SIDO[u.sido])} 안에서 비교</a>` : ''}</div>${shelf}${sec}${next}</div>`;
}
function summary(u) {
  const L = [`[${full(u)} 기후·에너지 조례 현황] ${D.at.slice(0, 10)} 기준`, ''];
  for (const [t, n] of Object.entries(D.topics)) {
    L.push(`■ ${n}: ${LEVEL[level(u.id, t)]}`);
    for (const i of byUnit.get(u.id).filter(i => i.t[t])) L.push(`- ${i.n} (${dot(i.p)} ${i.k}${deep(t) ? ', ' + LEVEL[i.t[t]] : ''})${i.g?.[t]?.length ? ' 지원 항목: ' + i.g[t].map(g => D.gifts[g]).join(', ') : ''} ${original(i.s)}`);
    L.push('');
  }
  L.push('출처: 법제처 국가법령정보센터. 자동 분류 결과이므로 원문을 확인하고 사용하세요.');
  return L.join('\n');
}
// 시행 예정인 판이면 지금은 무엇이 시행되는지 알려 준다.
function coming(i, d) {
  if (!soon(i)) return '';
  const old = d.h.filter(h => h[2] !== i.s && h[0] <= i.p).at(-1);
  return `<p class="note">${waiting(i) ? `${dot(i.e)}부터 시행되는 새 조례입니다. 지역별 현황에는 그날부터 셉니다.` : `${dot(i.e)}부터 시행되는 개정판입니다. 그때까지는 바로 전 판이 시행됩니다.${old ? ` <a href="${original(old[2])}" target="_blank" rel="noopener">${dot(old[0])} 판 원문</a>` : ''}`}</p>`;
}
function sheetOrd(i, back) {
  const d = window.ORD_DETAIL[i.s], main = Object.keys(i.t)[0];
  const art = (a, hot) => `<div class="art${hot ? '' : ' plain'}"><b>${esc(a[0])}${a[3] ? ' <span class="tag hot">지원 조문</span>' : ''}</b>${a[1].map(l => `<p${/^(\d+|[가-힣])\./.test(l) ? ' class="ho"' : ''}>${esc(l)}</p>`).join('')}</div>`;
  const hot = d.x.filter(a => a[2].length).sort((a, b) => (b[3] || 0) - (a[3] || 0)), etc = Object.keys(i.t).some(deep) ? i.f.filter(f => !(f in D.gifts)) : whole(i);
  return head(back) + `<div class="sb" data-topic="${i.t[S.t] ? S.t : main}"><h2 id="sheetTitle">${esc(i.n)}</h2>
    <p style="margin-top:8px">${Object.entries(i.t).map(([t, l]) => `<span class="tag">${esc(D.topics[t])}${l === 'aid' ? ': 지원 조항' : l === 'word' ? ': 언급만' : ''}</span>`).join('')}</p>
    <dl class="meta"><dt>지자체</dt><dd>${esc(i.o)}${i.l ? ' (통합·개편 전 지자체)' : ''}</dd><dt>담당 부서</dt><dd>${esc(d.d || '확인 안 됨')}${d.tel ? ` <a href="tel:${esc(d.tel)}">${esc(d.tel)}</a>` : ''}</dd>
    <dt>시행일</dt><dd>${dot(i.e)}${soon(i) ? ' (시행 전)' : ''}</dd>${i.j ? '<dt>지원 문구</dt><dd>“지원한다”고 정함</dd>' : i.b ? '<dt>지원 문구</dt><dd>단체장이 “지원할 수 있다”고 정함 (재량)</dd>' : ''}${i.i ? `<dt>관련 조항 신설</dt><dd>${dot(i.i)}</dd>` : ''}</dl>
    <div class="acts"><a class="btn main" href="${original(i.s)}" target="_blank" rel="noopener">법령정보센터 원문 열기</a><button class="btn" data-pick="${i.s}" aria-pressed="${picks.includes(i.s)}">${picks.includes(i.s) ? '비교에서 빼기' : '비교에 담기'}</button></div>
    ${coming(i, d)}
    ${d.z ? `<p class="note">법령정보센터에 지금 판의 조문이 비어 있어 ${dot(d.z)} 판의 조문을 보여 줍니다.</p>` : ''}
    ${d.q ? '<p class="note">받은 조문 가운데 문장이 중간에서 끊긴 곳이 있습니다. 전체 내용은 법령정보센터 원문에서 확인해 주세요.</p>' : ''}
    ${giftsOf(i).length ? `<h3>지원 항목</h3><p>${giftsOf(i).map(g => `<span class="tag">${esc(D.gifts[g])}</span>`).join('')}</p>` : ''}
    ${changes(i, d)}
    ${etc.length ? `<h3>${giftsOf(i).length ? '그 밖에 담긴 내용' : '담긴 내용'}</h3><p>${etc.map(f => `<span class="tag">${esc(D.features[f])}</span>`).join('')}</p>` : ''}
    ${hot.length ? `<h3>관련 조문</h3>${hot.map(a => art(a, 1)).join('')}` : ''}
    <details${hot.length ? '' : ' open'}><summary>조례 전문 (${d.x.length}개 조)</summary>${d.x.length ? '' : '<p>조문을 읽지 못했습니다. 법령정보센터 원문을 열어 확인해 주세요.</p>'}${d.x.map(a => art(a, a[2].length)).join('')}</details>
    <h3>제정·개정 이력</h3><ul class="hist">${[...d.h].reverse().map(h => `<li><time>${dot(h[0])}</time><a href="${original(h[2])}" target="_blank" rel="noopener">${esc(h[1])}</a></li>`).join('')}</ul>${i.a ? '' : '<p class="note">제정 때의 기록은 확인하지 못했습니다. 원문의 연혁에서 볼 수 있습니다.</p>'}</div>`;
}
async function sheet() {
  const s = $('#sheet');
  if (!S.r && !S.o) { if (s.open) s.close(); return; }
  if (!s.open) { opener = document.activeElement; s.showModal(); }
  if (S.o) {
    const want = S.o, i = ord.get(want);
    s.innerHTML = head() + '<div class="sb"><h2 id="sheetTitle">' + esc(i.n) + '</h2>' + wait + '</div>';
    try { await detail(i.sd); } catch (e) { s.innerHTML = head() + `<div class="sb"><p id="sheetTitle">${esc(e.message)} 창을 닫고 다시 열어 주세요.</p></div>`; return; }
    if (S.o !== want) return;
    s.innerHTML = sheetOrd(i, S.r && full(unit.get(S.r)));
  } else {
    const want = S.r, u = unit.get(want);
    s.innerHTML = sheetRegion(u);
    detail(u.sido).then(() => { if (S.r === want && !S.o && s.open) { const y = s.scrollTop; s.innerHTML = sheetRegion(u); s.scrollTop = y; } }, () => {});
  }
  s.scrollTop = 0;
}

/* ── 도움말: 해석 방법 ── */
const HELP = [
  ['mark', '표시 읽기', () => `<dl class="hdl">
    <dt>${mark('yes')}</dt><dd>조례에 지원할 근거가 있습니다. 이 주제만 다루는 <b>전용 조례</b>가 있거나, 다른 조례 안에 돈·물품·서비스를 줄 수 있는 <b>지원 조항</b>이 있습니다.</dd>
    <dt>${mark('mid')}</dt><dd>관련 조례는 있지만 계획·책무·위원회 업무 같은 곳에 <b>말만 나옵니다</b>. 이 조문만으로 지원을 약속했다고 보기는 어렵습니다.</dd>
    <dt>${mark('no')}</dt><dd>관련 조문을 <b>찾지 못했습니다</b>. 조례가 없다고 확정한 것은 아닙니다.</dd></dl>
    <p class="note">예: 탄소중립 기본 조례에 “기후위기에 따른 취약계층의 재해 예방에 관한 사항을 계획에 포함한다”고만 적혀 있으면 △입니다. “폭염 취약계층에게 냉방용품을 지원할 수 있다”고 적혀 있으면 ✓입니다.</p>`],
  ['care', '해석할 때 주의할 점', () => `<ul class="hul">
    <li><b>✓는 ‘지원하고 있다’는 뜻이 아닙니다.</b> 조례에 근거가 있다는 뜻입니다. “지원할 수 있다”는 단체장의 재량입니다. “지원한다”고 정한 조례도 대개 예산의 범위에서 지원합니다. 담당 부서에 확인해 주세요.</li>
    <li><b>✕는 ‘지원이 없다’는 뜻이 아닙니다.</b> 조례 없이 국비·도비 사업이나 자체 지침으로 지원하는 곳도 있고, 시도 조례가 시군구 주민에게 적용되기도 합니다.</li>
    <li><b>✓가 많다고 더 잘하는 곳은 아닙니다.</b> 조례에 적힌 항목의 종류만 셌고, 금액이나 대상 규모는 견주지 않습니다.</li>
    <li><b>낱말로 자동 분류한 결과입니다.</b> 흔하지 않은 표현은 놓칠 수 있고, 별표는 읽지 않습니다. 보고서나 제안서에 쓰기 전에 ‘원문 ↗’으로 조문을 확인해 주세요.</li>
    <li><b>${dot(D.at.slice(0, 10))}에 모은 자료입니다.</b> 그 뒤에 바뀐 조례는 반영되지 않았습니다. 규칙, 교육청 조례, 폐지된 조례는 담지 않았습니다.</li>
    <li><b>공포했지만 시행 전인 조례가 있습니다.</b> 새 조례는 시행일부터 세고, 개정판은 ‘시행 예정’으로 적습니다.</li></ul>`],
  ['step', '네 단계로 자세히 보기', () => `<p>지도의 ‘네 단계로 자세히’를 누르면 ✓를 둘로 나눕니다.</p><dl class="hdl two-col">
    <dt>전용 조례</dt><dd>이름부터 그 주제를 다루는 조례. 예: 폭염ㆍ한파 피해 예방 조례, 에너지 복지 조례</dd>
    <dt>지원 조항</dt><dd>다른 조례에 든 지원 근거. 예: 저소득층 지원 조례의 난방비, 에너지 기본 조례의 에너지 빈곤층 지원 사업</dd>
    <dt>언급만</dt><dd>△와 같습니다.</dd><dt>찾지 못함</dt><dd>✕와 같습니다.</dd></dl>`],
  ['topic', '네 주제', () => `<dl class="hdl two-col">
    <dt>취약계층 에너지 지원</dt><dd>저소득층의 난방비·냉방비, 에너지 복지, 연탄, 임대주택 공동전기료</dd>
    <dt>기후위기 취약계층 보호</dt><dd>폭염·한파 피해 예방, 쉼터, 안부 확인, 기후격차 해소, 기후보험</dd>
    <dt>기후위기 대응·탄소중립</dt><dd>탄소중립 기본 조례, 기후대응기금처럼 온실가스를 줄이고 적응하는 조례</dd>
    <dt>에너지 일반·전환</dt><dd>에너지 기본 조례, 태양광·신재생에너지 조례</dd></dl>
    <p class="note">뒤의 두 주제는 조례가 있는지만 보므로 △가 없습니다.</p>`],
  ['gift', '지원 항목을 세는 기준', () => `<dl class="hdl two-col">
    <dt>냉난방비·에너지 비용</dt><dd>취약계층 <b>가구</b>에 주는 비용만 ✓입니다. 무더위쉼터에 주는 냉방비만 있으면 △입니다. 경로당 같은 시설의 냉난방비는 뺍니다.</dd>
    <dt>임대주택 공동전기료</dt><dd>영구임대아파트 등의 복도·승강기·보안등 요금. 가구의 냉난방비와 따로 셉니다.</dd>
    <dt>냉난방 기기·물품</dt><dd>선풍기, 에어컨, 보일러, 방한용품 등</dd>
    <dt>주거환경·단열 개선</dt><dd>단열, 창호, 집수리, 지붕녹화·지붕채색, 주거 안정 지원. 거리에 두는 저감시설은 뺍니다.</dd>
    <dt>쉼터·저감시설</dt><dd>무더위·한파쉼터, 대피시설, 그늘막 등</dd>
    <dt>안부 확인·건강관리</dt><dd>재난도우미, 방문 건강관리, 돌봄, 온열·한랭질환 지원</dd>
    <dt>기후보험</dt><dd>온열질환 등 기후로 생긴 건강 피해를 보장하는 보험</dd></dl>`],
  ['view', '화면별로 보는 방법', () => `<dl class="hdl two-col">
    <dt>지역별 현황</dt><dd>한 칸이 지자체 하나입니다. 위의 ✓·△·✕ 숫자를 누르면 그 지역만 또렷하게 남습니다. 지역을 누르면 조례와 원문이 나옵니다.</dd>
    <dt>변화 추이</dt><dd>막대는 그해에 <b>새로 제정된</b> 조례 수입니다. 폐지된 조례는 빠져 있어 옛 수치는 실제보다 적을 수 있습니다.</dd>
    <dt>지역 비교</dt><dd>표의 <b>노란 칸</b>은 우리 지역에서 근거를 찾지 못했지만 그 지역에는 있는 항목입니다. 조례를 고칠 때 참고할 곳입니다. 막대가 길수록 많은 지역에 있습니다.</dd>
    <dt>조례 비교</dt><dd>담은 조례끼리 <b>차이가 나는 항목</b>을 맨 위에 모읍니다. 조례를 열어 ‘비교에 담기’를 누르면 4개까지 담깁니다.</dd></dl>`],
];
function openHelp(id) {
  const h = $('#help');
  if (!h.innerHTML) h.innerHTML = `<div class="sh"><strong id="helpTitle">도움말: 해석 방법</strong><button class="btn" data-help-close>닫기</button></div><div class="sb"><nav class="hnav" aria-label="도움말 목차">${HELP.map(([k, n]) => `<button data-help="${k}">${n}</button>`).join('')}</nav>${HELP.map(([k, n, f]) => `<section class="hsec" id="help-${k}" tabindex="-1"><h3>${n}</h3>${f()}</section>`).join('')}</div>`;
  const first = !h.open;
  if (first) { h.showModal(); h.scrollTop = 0; }
  if (!first || id !== 'mark') { const s = $('#help-' + id); s.scrollIntoView({ block: 'start' }); s.focus({ preventScroll: true }); }
}
$('#help').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

/* ── A4 한 장 인쇄 ── */
function report(u) {
  const mine = byUnit.get(u.id), det = window.ORD_DETAIL, short = (t, n) => t.length > n ? t.slice(0, n) + '…' : t;
  const rows = Object.entries(D.topics).map(([t, n]) => {
    const l = level(u.id, t), its = mine.filter(i => i.t[t]).sort((a, b) => RANK.indexOf(b.t[t]) - RANK.indexOf(a.t[t])), top = its.slice(0, t === 'general' ? 1 : 3);
    return `<tr><th scope="row">${esc(n)}</th><td><b>${l === 'own' && !deep(t) ? '조례 있음' : LEVEL[l]}</b></td><td>${top.map(i => `<p>${esc(short(i.n, 46))} <small>(${dot(i.p)} ${esc(i.k)}${deep(t) && i.t[t] !== 'own' ? ', ' + LEVEL[i.t[t]].replace(' 있음', '') : ''})</small></p>`).join('') || '–'}${its.length > top.length ? `<p><small>외 ${its.length - top.length}개</small></p>` : ''}</td></tr>`;
  }).join('');
  // 조례가 적으면 자리가 남으므로 조문을 길게 싣는다. A4 한 장을 넘지 않는 분량이다.
  const size = mine.length <= 4 ? 320 : mine.length <= 7 ? 140 : 0;
  const g = giftMap(u.id), rel = mine.filter(i => i.t.energy || i.t.vulnerable), has = k => rel.some(i => i.f.includes(k)) ? 'yes' : 'no';
  const checks = [...Object.entries(D.gifts).map(([k, n]) => [n, giftState(u.id, k, g)]), ['취약계층 정의', has('define')], ['실태조사', has('survey')], ['민간 위탁·협력', has('partner')]];
  // 실제로 지원하는 조문을 전용 조례부터 세 개까지
  const quotes = rel.sort((a, b) => Math.max(...['energy', 'vulnerable'].map(t => RANK.indexOf(b.t[t]))) - Math.max(...['energy', 'vulnerable'].map(t => RANK.indexOf(a.t[t]))))
    .flatMap(i => det[i.s].x.filter(a => a[2].length && !/정의|목적|계획|책무|위원회/.test(a[0]) && (a[3] || /지원|보호|사업/.test(a[0]))).slice(0, 2).map(a => [i, a])).slice(0, mine.length <= 4 ? 4 : 3);
  const depts = [...new Map(rel.concat(mine).map(i => [det[i.s].d, det[i.s].tel])).entries()].filter(([d]) => d).slice(0, 4);
  const news = mine.filter(i => i.v).slice(0, 3);
  return `<h1>${esc(full(u))} 기후·에너지 조례 현황</h1><p class="psub">${dot(D.at.slice(0, 10))} 기준${u.p ? ` · 인구 ${u.p.toLocaleString()}명 · 65세 이상 ${pct(u)}` : ''}</p>
    <table><thead><tr><th>주제</th><th>현황</th><th>조례</th></tr></thead><tbody>${rows}</tbody></table>
    <h2>취약계층 지원 근거</h2><ul class="pcheck">${checks.map(([n, s]) => `<li class="${s === 'yes' ? 'on' : ''}"><b>${SAY[s]}</b> ${esc(n)}</li>`).join('')}</ul>
    ${quotes.length ? `<h2>주요 조문</h2>${quotes.map(([i, a]) => `<p class="pq"><b>${esc(short(i.n, 40))} ${esc(short(a[0], 40))}</b> ${esc(size ? short(a[1].join(' '), size) : short(gist(a[1]), 120))}</p>`).join('')}` : ''}
    ${news.length ? `<h2>최근 여섯 달 사이 달라진 조례</h2>${news.map(i => `<p>${dot(i.p)} ${esc(short(i.n, 50))} (${esc(i.k)}${i.v.n ? '' : i.v.e + i.v.a + i.v.c ? `, 조문 ${i.v.e + i.v.a + i.v.c}개 바뀜` : ', 조문 내용 그대로'})</p>`).join('')}` : ''}
    ${depts.length ? `<h2>담당 부서</h2><p>${depts.map(([d, tel]) => `${esc(d)}${tel ? ' ' + esc(tel) : ''}`).join(' · ')}</p>` : ''}
    <p class="pfoot">자료: 법제처 국가법령정보센터${u.p ? ', 행정안전부 주민등록 인구통계' : ''}. 조례 이름과 조문의 낱말로 자동 분류한 결과입니다. ‘찾지 못함’은 조례가 없다는 확정이 아니니 원문을 확인하고 쓰세요.<br>kijung4290.github.io/climate-energy-ordinance-map</p>`;
}
async function printRegion(u) {
  try { await detail(u.sido); } catch (e) { return toast(e.message); }
  $('#print').innerHTML = report(u);
  const title = document.title;
  document.title = `${full(u)} 기후·에너지 조례 현황`;   // PDF로 저장할 때 파일 이름이 된다
  document.body.classList.add('printing');
  await document.fonts?.ready;
  const done = () => { document.body.classList.remove('printing'); document.title = title; removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  print();
}

/* ── 공통 ── */
function render() {
  const old = S; S = readHash();
  document.body.dataset.topic = S.t;
  for (const a of document.querySelectorAll('nav a')) { a.dataset.view === S.v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); a.href = '#' + new URLSearchParams({ v: a.dataset.view, t: S.t }); }
  $('#topics').hidden = S.v === 'compare' || S.v === 'peers';
  if (old.v !== S.v || old.t !== S.t || (S.v === 'peers' && (old.p !== S.p || old.g !== S.g))) {
    shown = 50;
    $('#topics').innerHTML = Object.entries(D.topics).map(([t, n]) => `<button data-topic="${t}" aria-pressed="${t === S.t}">${esc(n)}</button>`).join('');
    const tp = $('#topics'), pressed = tp.querySelector('[aria-pressed=true]'); tp.scrollLeft = pressed.offsetLeft - tp.offsetLeft - 16;
    ({ map: viewMap, trend: viewTrend, list: viewList, peers: viewPeers, compare: viewCompare })[S.v]();
    if (old.v && old.v !== S.v) scrollTo(0, 0);
  }
  sheet();
}
// 막대와 칸 위에 뜨는 말풍선. 같은 값은 화면의 글이나 표에도 있다.
const tip = $('#tip');
function showTip(el, x, y) {
  const [value, label] = el.dataset.tip.split('|'), b = document.createElement('b');
  b.textContent = value; tip.replaceChildren(b, label || ''); tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
  tip.style.top = (y - h - 16 < 8 ? y + 22 : y - h - 16) + 'px';
}
document.addEventListener('pointermove', e => { const el = e.target.closest?.('[data-tip]'); el ? showTip(el, e.clientX, e.clientY) : tip.hidden = true; });
document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-tip]'); if (el && el.matches(':focus-visible')) { const q = el.getBoundingClientRect(); showTip(el, q.left + q.width / 2, q.top); } else tip.hidden = true; });
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.region || d.ord) tip.hidden = true;
  if (d.help) openHelp(d.help);
  else if ('helpClose' in d) $('#help').close();
  else if (d.mode) { mode = d.mode; try { localStorage.setItem('ord-mode', mode); } catch {} const y = scrollY; viewMap(); scrollTo(0, y); $(`[data-mode=${mode}]`).focus(); }
  else if (d.level) {
    // 단계 단추: 지도에서 그 단계만 또렷하게
    const m = $('.map'), on = m.dataset.hl !== d.level;
    if (on) m.dataset.hl = d.level; else delete m.dataset.hl;
    for (const k of document.querySelectorAll('.keys button')) k.setAttribute('aria-pressed', on && k === b);
  }
  else if (d.region) go({ r: d.region, o: '' });
  else if (d.ord) go({ o: d.ord });
  else if (d.topic && b.closest('#topics')) go({ t: d.topic });
  else if ('close' in d) $('#sheet').close();
  else if ('back' in d) go({ o: '' });
  else if (d.pick) { toggle(d.pick); const on = picks.includes(d.pick); b.setAttribute('aria-pressed', on); b.textContent = on ? '비교에서 빼기' : '비교에 담기'; if (S.v === 'compare') viewCompare(); }
  else if (d.drop) { toggle(d.drop); viewCompare(); }
  else if (d.print) printRegion(unit.get(d.print));
  else if (d.copy) { try { await navigator.clipboard.writeText(summary(unit.get(d.copy))); toast('현황 요약을 복사했습니다.'); } catch { toast('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.'); } }
});
$('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#sheet').addEventListener('close', () => { const h = readHash(); if (h.r || h.o) go({ r: '', o: '' }); opener?.isConnected && opener.focus(); });
$('#foot').innerHTML = `<ul><li>자료: <a href="https://www.law.go.kr" target="_blank" rel="noopener">법제처 국가법령정보센터</a>, ${dot(D.at.slice(0, 10))} 수집. 해마다 6월과 12월에 갱신합니다. 폐지된 조례, 규칙, 교육청 조례는 뺐고, 새 조례는 시행일부터 셉니다.</li>
  <li>주제와 담긴 내용은 조례 이름과 조문의 낱말로 자동 분류했습니다. ‘지원 조항’은 돈·물품·서비스를 줄 근거가 되는 조문, ‘언급만’은 계획·책무 등에 말만 나온 조문입니다. ‘찾지 못함’은 조례가 없다는 확정이 아니니, 인용하기 전에 원문을 확인해 주세요.</li>
  <li>표시의 뜻과 해석할 때 주의할 점은 <button class="link" data-help="mark">도움말</button>에 있습니다.</li>
  <li>통합·개편 전 지자체 이름으로 남은 조례는 조례 찾기에만 나오고 지역별 집계에서는 뺐습니다.</li></ul>`;
addEventListener('hashchange', render);
count(); render();
