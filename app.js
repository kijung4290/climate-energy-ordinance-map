'use strict';
const D = window.ORD, $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dot = d => d ? d.replaceAll('-', '. ').replace(/\. 0/g, '. ') + '.' : '확인 안 됨';
const LEVEL = { own: '전용 조례 있음', clause: '다른 조례에 조항 있음', none: '찾지 못함' };
const AREA = { 서울특별시: 'se', 인천광역시: 'ic', 경기도: 'gg', 강원특별자치도: 'gw', 충청남도: 'cn', 충청북도: 'cb', 경상북도: 'gb', 전북특별자치도: 'jb', 대구광역시: 'dg', 울산광역시: 'us', 전남광주통합특별시: 'jn', 경상남도: 'gn', 부산광역시: 'bs', 제주특별자치도: 'jj' };

if (!D) { $('#main').innerHTML = '<p class="empty">조례 자료(data/index.js)를 불러오지 못했습니다. data 폴더가 index.html과 같은 곳에 있는지 확인해 주세요.</p>'; throw new Error('자료 없음'); }
const unit = new Map(D.units.map(u => [u.id, u])), ord = new Map(D.items.map(i => [i.s, i]));
const full = u => (u.sido + ' ' + u.name).trim();
const byUnit = new Map(D.units.map(u => [u.id, []]));
for (const i of D.items) if (i.u) byUnit.get(i.u).push(i);
const level = (id, t) => { const l = byUnit.get(id).map(i => i.t[t]); return l.includes('own') ? 'own' : l.includes('clause') ? 'clause' : 'none'; };
const short = n => n.length > 2 ? n.slice(0, -1) : n;

let S = {}, picks = [], shown = 50, opener = null;
try { picks = JSON.parse(localStorage.getItem('ord-compare') || '[]').filter(s => ord.has(s)); } catch {}
const F = { q: '', sido: '', lv: '', feat: '', sort: 'new' };

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  return { v: ['map', 'trend', 'list', 'compare'].includes(p.get('v')) ? p.get('v') : 'map', t: D.topics[p.get('t')] ? p.get('t') : 'energy', r: unit.has(p.get('r')) ? p.get('r') : '', o: ord.has(p.get('o')) ? p.get('o') : '' };
}
const link = c => '#' + new URLSearchParams(Object.entries({ ...S, ...c }).filter(([, v]) => v));
const go = c => { location.hash = link(c); };

function toast(m) { const t = $('#toast'); t.hidePopover?.(); t.showPopover?.();   // 상세 창보다 위에 띄운다
  t.textContent = m; t.classList.add('on'); clearTimeout(toast.k); toast.k = setTimeout(() => { t.classList.remove('on'); t.hidePopover?.(); }, 2400); }

const loading = {};
function detail(sido) {
  const i = D.sidos.indexOf(sido);
  return loading[i] ??= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = `data/d${i}.js`;
    s.onload = ok; s.onerror = () => { delete loading[i]; no(new Error('조문 자료를 불러오지 못했습니다.')); };
    document.head.append(s);
  });
}

const row = i => `<li><button class="row" data-ord="${i.s}"><strong>${esc(i.n)}</strong><time>${dot(i.p)}</time>
  <small>${esc(i.o)}${i.l ? ' (통합·개편 전 지자체)' : ''}</small><small>${esc(i.k)}</small></button></li>`;

/* ── 지역별 현황 ── */
function viewMap() {
  const t = S.t, n = { own: 0, clause: 0, none: 0 };
  for (const u of D.units) n[level(u.id, t)]++;
  const all = D.units.length, canClause = t === 'energy' || t === 'vulnerable';
  const block = s => {
    const us = D.units.filter(u => u.sido === s), head = us.find(u => !u.name), kids = us.filter(u => u.name);
    const have = kids.filter(u => level(u.id, t) !== 'none').length, l = level(head.id, t);
    return `<section class="sido" style="grid-area:${AREA[s] || 'auto'}"><h2><button class="${l}" data-region="${head.id}" aria-label="${esc(s)} 본청, ${LEVEL[l]}">${esc(s)}</button>${kids.length ? `<span>${kids.length}곳 중 ${have}곳</span>` : ''}</h2>
      ${kids.length ? `<div class="tiles">${kids.map(u => { const v = level(u.id, t); return `<button class="${v}" data-region="${u.id}" title="${esc(u.name)}: ${LEVEL[v]}" aria-label="${esc(u.name)}, ${LEVEL[v]}">${esc(short(u.name))}</button>`; }).join('')}</div>` : ''}</section>`;
  };
  const mid = ['세종특별자치시', '대전광역시'];
  $('#main').innerHTML = `
    <h2 class="lead">전국 지자체 ${all}곳 가운데 <em>${n.none}곳</em>에서는 ${esc(D.topics[t])} 조례를 찾지 못했습니다</h2>
    <p class="note">${canClause ? `전용 조례가 있는 곳은 ${n.own}곳, 다른 조례 안에 관련 조항만 있는 곳은 ${n.clause}곳입니다.` : `조례가 있는 곳은 ${n.own}곳입니다.`} 지역을 누르면 그 지역의 조례와 참고할 만한 다른 지역 조례가 나옵니다.</p>
    <div class="bar"><div class="legend"><span><i class="own"></i>${canClause ? '전용 조례' : '조례 있음'}</span>${canClause ? '<span><i class="clause"></i>다른 조례에 조항</span>' : ''}<span><i class="none"></i>찾지 못함</span></div>
      <form class="find" id="find"><input type="search" list="names" id="regionQ" placeholder="지역 이름 (예: 원주시)" aria-label="지역 이름"><datalist id="names">${D.units.map(u => `<option value="${esc(full(u))}">`).join('')}</datalist><button class="btn main">보기</button></form></div>
    <div class="map">${D.sidos.filter(s => !mid.includes(s)).map(block).join('')}<div class="stack" style="grid-area:dj">${mid.map(block).join('')}</div></div>`;
  $('#find').onsubmit = e => {
    e.preventDefault();
    const q = $('#regionQ').value.trim().replace(/\s+/g, ' ');
    if (!q) return;
    const hit = D.units.filter(u => full(u) === q || u.name === q), some = hit.length ? hit : D.units.filter(u => full(u).includes(q));
    if (some.length === 1) go({ r: some[0].id, o: '' });
    else toast(some.length ? `‘${q}’에 맞는 지역이 ${some.length}곳입니다. 목록에서 시도까지 골라 주세요.` : `‘${q}’ 지역을 찾지 못했습니다.`);
  };
}

/* ── 변화 추이 ── */
function viewTrend() {
  const t = S.t, own = D.items.filter(i => i.t[t] === 'own' && !i.l), now = +D.at.slice(0, 4);
  const made = {}, amended = {};
  for (const i of own) { if (i.a && !i.r) { const y = +i.a.slice(0, 4); made[y] = (made[y] || 0) + 1; } for (const y of i.y) amended[y] = (amended[y] || 0) + 1; }
  const from = Math.max(Math.min(now - 9, ...Object.keys(made).map(Number)), now - 19), years = Array.from({ length: now - from + 1 }, (_, k) => from + k);
  const top = Math.max(1, ...years.map(y => made[y] || 0)), peak = years.reduce((a, y) => (made[y] || 0) > (made[a] || 0) ? y : a, years[0]);
  const W = 720, H = 270, w = W / years.length, bar = Math.min(26, w - 6), scale = v => v / top * (H - 60);
  const recent = own.slice(0, 12), again = own.filter(i => i.r).length;
  const year = new Date(D.at); year.setFullYear(year.getFullYear() - 1);
  const fresh = own.filter(i => i.a && !i.r && i.a >= year.toISOString().slice(0, 10)).length;
  $('#main').innerHTML = `
    <h2 class="lead">${esc(D.topics[t])} 조례는 <em>${peak}년</em>에 가장 많이 생겼습니다</h2>
    <p class="note">그해에 ${made[peak] || 0}개가 제정됐고, 최근 1년 사이에는 ${fresh}개가 새로 생겼습니다. 지금 시행 중인 전용 조례 ${own.length}개를 기준으로 셉니다.</p>
    <div class="two"><section class="panel"><h2>해마다 새로 생긴 조례 수</h2>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="연도별 제정 조례 수. 같은 숫자를 아래 표에서 볼 수 있습니다.">
      ${years.map((y, k) => { const v = made[y] || 0, h = scale(v), x = k * w + (w - bar) / 2; return `<g><title>${y}년 제정 ${v}개, 개정 ${amended[y] || 0}회</title><rect x="${k * w}" y="0" width="${w}" height="${H}" fill="transparent"/><rect x="${x}" y="${H - 28 - h}" width="${bar}" height="${h}" rx="3" fill="var(--hue)"/>${v ? `<text class="v" x="${k * w + w / 2}" y="${H - 34 - h}" text-anchor="middle">${v}</text>` : ''}<text x="${k * w + w / 2}" y="${H - 8}" text-anchor="middle">${years.length > 14 ? "'" + String(y).slice(2) : y}</text></g>`; }).join('')}
      <line x1="0" x2="${W}" y1="${H - 28}" y2="${H - 28}" stroke="#98a3b8"/></svg>
      <details><summary>제정·개정 횟수 표로 보기</summary><div class="scroll"><table class="cmp" style="min-width:0"><thead><tr><th>연도</th><th>제정</th><th>개정</th></tr></thead><tbody>${[...years].reverse().map(y => `<tr><th>${y}</th><td>${made[y] || 0}개</td><td>${amended[y] || 0}회</td></tr>`).join('')}</tbody></table></div></details>
      <p class="note">이미 폐지된 조례는 들어 있지 않아, 예전 해의 수는 당시 실제보다 적을 수 있습니다.${again ? ` 2026년 7월 이후 전남광주통합특별시와 인천의 새 구에서 제정한 ${again}개는 개편에 따라 다시 만든 조례가 섞여 있어 그래프에서 뺐습니다.` : ''}</p></section>
    <section class="panel"><h2>최근 바뀐 전용 조례</h2><ul class="rows">${recent.map(row).join('')}</ul></section></div>`;
}

/* ── 조례 찾기 ── */
function matches() {
  const q = F.q.trim().split(/\s+/).filter(Boolean);
  const r = D.items.filter(i => i.t[S.t] && (!F.lv || i.t[S.t] === F.lv) && (!F.sido || i.sd === F.sido) && (!F.feat || i.f.includes(F.feat)) && q.every(w => (i.o + ' ' + i.n).includes(w)));
  if (F.sort === 'many') r.sort((a, b) => b.f.length - a.f.length || (a.p < b.p ? 1 : -1));
  if (F.sort === 'org') r.sort((a, b) => a.o.localeCompare(b.o, 'ko'));
  return r;
}
function viewList() {
  const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
  $('#main').innerHTML = `<h2 class="lead">${esc(D.topics[S.t])} 조례 찾기</h2>
    <div class="filters"><input type="search" id="fq" placeholder="지역이나 조례 이름" aria-label="지역이나 조례 이름" value="${esc(F.q)}">
    <select id="fsido" aria-label="시도">${opt({ '': '전국', ...Object.fromEntries(D.sidos.map(s => [s, s])) }, F.sido)}</select>
    <select id="flv" aria-label="조례 형태">${opt({ '': '전용 조례와 조항 모두', own: '전용 조례만', clause: '조항만' }, F.lv)}</select>
    <select id="ffeat" aria-label="담긴 내용">${opt({ '': '담긴 내용 전체', ...D.features }, F.feat)}</select>
    <select id="fsort" aria-label="정렬">${opt({ new: '최근 바뀐 순', many: '담긴 내용이 많은 순', org: '지역 이름순' }, F.sort)}</select></div>
    <div id="result"></div>`;
  const draw = () => {
    const r = matches();
    $('#result').innerHTML = `<div class="count"><span>${r.length}개</span>${r.length ? '<button class="btn" id="csv">엑셀용 파일(CSV) 받기</button>' : ''}</div>` + (r.length
      ? `<ul class="rows panel">${r.slice(0, shown).map(row).join('')}</ul>${r.length > shown ? `<p class="acts"><button class="btn" id="more">50개 더 보기</button></p>` : ''}`
      : '<p class="empty">조건에 맞는 조례가 없습니다. 담긴 내용이나 시도 조건을 넓혀 보세요.</p>');
    if ($('#more')) $('#more').onclick = () => { shown += 50; draw(); };
    if ($('#csv')) $('#csv').onclick = () => csv(r);
  };
  for (const [id, k] of [['fq', 'q'], ['fsido', 'sido'], ['flv', 'lv'], ['ffeat', 'feat'], ['fsort', 'sort']]) $('#' + id).oninput = e => { F[k] = e.target.value; shown = 50; draw(); };
  draw();
}
const original = s => `https://www.law.go.kr/LSW/ordinInfoP.do?ordinSeq=${s}`;
function csv(r) {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['지자체', '조례 이름', '형태', '제정일', '최근 공포일', '구분', '담긴 내용', '원문 주소'], ...r.map(i => [i.o, i.n, LEVEL[i.t[S.t]], i.a, i.p, i.k, i.f.map(f => D.features[f]).join(', '), original(i.s)])];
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
  if (!c.length) { $('#main').innerHTML = `<h2 class="lead">비교할 조례를 담아 주세요</h2><p class="note">조례를 열고 ‘비교에 담기’를 누르면 최대 4개까지 나란히 볼 수 있습니다.</p><p class="acts"><a class="btn main" style="display:inline-flex;align-items:center;text-decoration:none" href="${link({ v: 'list' })}">조례 찾기</a></p>`; return; }
  $('#main').innerHTML = '<p class="empty">조문을 불러오는 중입니다.</p>';
  try { await Promise.all(c.map(i => detail(i.sd))); } catch (e) { $('#main').innerHTML = `<p class="empty">${esc(e.message)} 새로고침해 주세요.</p>`; return; }
  if (S.v !== 'compare') return;
  const tr = (h, f) => `<tr><th scope="row">${h}</th>${c.map(i => `<td>${f(i)}</td>`).join('')}</tr>`;
  $('#main').innerHTML = `<h2 class="lead">조례 ${c.length}개를 나란히 비교합니다</h2><div class="scroll"><table class="cmp"><thead><tr><td></td>${c.map(i => `<th scope="col"><button class="link" data-ord="${i.s}">${esc(i.n)}</button><br><small>${esc(i.o)}</small><br><button class="link" data-drop="${i.s}" aria-label="${esc(i.n)} 비교에서 빼기" style="font-size:14px;font-weight:400">빼기</button></th>`).join('')}</tr></thead><tbody>
    ${tr('제정일', i => dot(i.a))}${tr('최근 공포일', i => `${dot(i.p)} ${esc(i.k)}`)}${tr('‘지원할 수 있다’ 문구', i => i.b ? '<span class="y">있음</span>' : '<span class="n">찾지 못함</span>')}
    ${Object.entries(D.features).map(([k, n]) => tr(esc(n), i => i.f.includes(k) ? '<span class="y">있음</span>' : '<span class="n">찾지 못함</span>')).join('')}
    ${tr('관련 조문', i => { const x = window.ORD_DETAIL[i.s].x.filter(a => a[2].length); return x.length ? x.slice(0, 6).map(a => `<p><b>${esc(a[0])}</b><br>${esc(gist(a[1]))}</p>`).join('') : '<span class="n">조례 전문을 열어 확인해 주세요.</span>'; })}
    </tbody></table></div>`;
}

/* ── 상세 창 ── */
const head = back => `<div class="sh">${back ? `<button class="btn" data-back>← ${esc(back)}</button>` : '<span></span>'}<button class="btn" data-close>닫기</button></div>`;
function examples(u, t) {
  const score = i => i.f.length + (i.sd === u.sido ? 2 : 0);   // 담긴 내용이 많은 조례를 먼저, 같은 시도면 조금 앞에
  return D.items.filter(i => i.t[t] === 'own' && i.u && i.u !== u.id && (!unit.get(i.u).name === !u.name))
    .sort((a, b) => score(b) - score(a))
    .filter((i, k, all) => all.findIndex(x => x.sd === i.sd) === k).slice(0, 3);   // 시도마다 하나씩만
}
function sheetRegion(u) {
  const mine = byUnit.get(u.id), up = u.name ? D.units.find(x => x.sido === u.sido && !x.name) : null;
  const sec = Object.entries(D.topics).map(([t, n]) => {
    const l = level(u.id, t), its = mine.filter(i => i.t[t]), parent = up && l !== 'own' ? byUnit.get(up.id).filter(i => i.t[t] === 'own') : [];
    const ex = l !== 'own' && t !== 'general' ? examples(u, t) : [];
    return `<section class="st" data-topic="${t}"><header><span>${esc(n)}</span><span class="badge ${l}">${LEVEL[l]}</span></header>
      ${its.length ? `<ul class="rows">${its.map(row).join('')}</ul>` : ''}
      ${parent.length ? `<p class="hint">${esc(up.sido)} 조례는 있습니다.</p><ul class="rows">${parent.map(row).join('')}</ul>` : ''}
      ${ex.length ? `<p class="hint">참고할 만한 다른 지역 조례</p><ul class="rows">${ex.map(row).join('')}</ul>` : ''}</section>`;
  }).join('');
  return head() + `<div class="sb"><h2 id="sheetTitle">${esc(full(u))}</h2><div class="acts"><button class="btn main" data-copy="${u.id}">현황 요약 복사</button></div>${sec}</div>`;
}
function summary(u) {
  const L = [`[${full(u)} 기후·에너지 조례 현황] ${D.at.slice(0, 10)} 기준`, ''];
  for (const [t, n] of Object.entries(D.topics)) {
    if (t === 'general') continue;
    L.push(`■ ${n}: ${LEVEL[level(u.id, t)]}`);
    for (const i of byUnit.get(u.id).filter(i => i.t[t])) L.push(`- ${i.n} (${dot(i.p)} ${i.k}) ${original(i.s)}`);
    if (level(u.id, t) !== 'own') for (const i of examples(u, t)) L.push(`- 참고: ${i.o} 「${i.n}」 ${original(i.s)}`);
    L.push('');
  }
  L.push('출처: 법제처 국가법령정보센터. 자동 분류 결과이므로 원문을 확인하고 사용하세요.');
  return L.join('\n');
}
function sheetOrd(i, back) {
  const d = window.ORD_DETAIL[i.s], main = Object.keys(i.t)[0];
  const art = (a, hot) => `<div class="art${hot ? '' : ' plain'}"><b>${esc(a[0])}</b>${a[1].map(l => `<p${/^(\d+|[가-힣])\./.test(l) ? ' class="ho"' : ''}>${esc(l)}</p>`).join('')}</div>`;
  const hot = d.x.filter(a => a[2].length);
  return head(back) + `<div class="sb" data-topic="${i.t[S.t] ? S.t : main}"><h2 id="sheetTitle">${esc(i.n)}</h2>
    <p style="margin-top:8px">${Object.entries(i.t).map(([t, l]) => `<span class="tag">${esc(D.topics[t])}${l === 'clause' ? ' 조항' : ''}</span>`).join('')}</p>
    <dl class="meta"><dt>지자체</dt><dd>${esc(i.o)}${i.l ? ' (통합·개편 전 지자체)' : ''}</dd><dt>담당 부서</dt><dd>${esc(d.d || '확인 안 됨')}${d.tel ? ` <a href="tel:${esc(d.tel)}">${esc(d.tel)}</a>` : ''}</dd>
    <dt>시행일</dt><dd>${dot(i.e)}</dd>${i.b ? '<dt>지원 문구</dt><dd>단체장이 “지원할 수 있다”고 정함 (재량)</dd>' : ''}${i.i ? `<dt>관련 조항 신설</dt><dd>${dot(i.i)}</dd>` : ''}</dl>
    <div class="acts"><a class="btn main" href="${original(i.s)}" target="_blank" rel="noopener">법령정보센터 원문 열기</a><button class="btn" data-pick="${i.s}" aria-pressed="${picks.includes(i.s)}">${picks.includes(i.s) ? '비교에서 빼기' : '비교에 담기'}</button></div>
    ${i.f.length ? `<h3>담긴 내용</h3><p>${i.f.map(f => `<span class="tag">${esc(D.features[f])}</span>`).join('')}</p>` : ''}
    ${hot.length ? `<h3>관련 조문</h3>${hot.map(a => art(a, 1)).join('')}` : ''}
    <details${hot.length ? '' : ' open'}><summary>조례 전문 (${d.x.length}개 조)</summary>${d.x.length ? '' : '<p>조문을 읽지 못했습니다. 법령정보센터 원문을 열어 확인해 주세요.</p>'}${d.x.map(a => art(a, a[2].length)).join('')}</details>
    <h3>제정·개정 이력</h3><ul class="hist">${[...d.h].reverse().map(h => `<li><time>${dot(h[0])}</time><a href="${original(h[2])}" target="_blank" rel="noopener">${esc(h[1])}</a></li>`).join('')}</ul></div>`;
}
async function sheet() {
  const s = $('#sheet');
  if (!S.r && !S.o) { if (s.open) s.close(); return; }
  if (!s.open) { opener = document.activeElement; s.showModal(); }
  if (S.o) {
    const want = S.o, i = ord.get(want);
    s.innerHTML = head() + '<div class="sb"><p id="sheetTitle">조문을 불러오는 중입니다.</p></div>';
    try { await detail(i.sd); } catch (e) { s.innerHTML = head() + `<div class="sb"><p id="sheetTitle">${esc(e.message)} 창을 닫고 다시 열어 주세요.</p></div>`; return; }
    if (S.o !== want) return;
    s.innerHTML = sheetOrd(i, S.r && full(unit.get(S.r)));
  } else s.innerHTML = sheetRegion(unit.get(S.r));
  s.scrollTop = 0;
}

/* ── 공통 ── */
function render() {
  const old = S; S = readHash();
  document.body.dataset.topic = S.t;
  for (const a of document.querySelectorAll('nav a')) { a.dataset.view === S.v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); a.href = '#' + new URLSearchParams({ v: a.dataset.view, t: S.t }); }
  $('#topics').hidden = S.v === 'compare'; $('#topics').style.display = S.v === 'compare' ? 'none' : '';
  if (old.v !== S.v || old.t !== S.t) {
    shown = 50;
    $('#topics').innerHTML = Object.entries(D.topics).map(([t, n]) => `<button data-topic="${t}" aria-pressed="${t === S.t}">${esc(n)}</button>`).join('');
    ({ map: viewMap, trend: viewTrend, list: viewList, compare: viewCompare })[S.v]();
    if (old.v && old.v !== S.v) scrollTo(0, 0);
  }
  sheet();
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.region) go({ r: d.region, o: '' });
  else if (d.ord) go({ o: d.ord });
  else if (d.topic && b.closest('#topics')) go({ t: d.topic });
  else if ('close' in d) $('#sheet').close();
  else if ('back' in d) go({ o: '' });
  else if (d.pick) { toggle(d.pick); const on = picks.includes(d.pick); b.setAttribute('aria-pressed', on); b.textContent = on ? '비교에서 빼기' : '비교에 담기'; if (S.v === 'compare') viewCompare(); }
  else if (d.drop) { toggle(d.drop); viewCompare(); }
  else if (d.copy) { try { await navigator.clipboard.writeText(summary(unit.get(d.copy))); toast('현황 요약을 복사했습니다.'); } catch { toast('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.'); } }
});
$('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#sheet').addEventListener('close', () => { if (S.r || S.o) go({ r: '', o: '' }); opener?.isConnected && opener.focus(); });
$('#foot').innerHTML = `<ul><li>자료: <a href="https://www.law.go.kr" target="_blank" rel="noopener">법제처 국가법령정보센터</a>, ${dot(D.at.slice(0, 10))} 수집. 시행 중인 조례만 담았고 규칙과 교육청 조례는 뺐습니다.</li>
  <li>주제와 담긴 내용은 조례 이름과 조문의 낱말로 자동 분류했습니다. ‘찾지 못함’은 조례가 없다는 확정이 아니니, 인용하기 전에 원문을 확인해 주세요.</li>
  <li>통합·개편 전 지자체 이름으로 남은 조례는 조례 찾기에만 나오고 지역별 집계에서는 뺐습니다.</li></ul>`;
addEventListener('hashchange', render);
count(); render();
