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
for (const i of D.items) if (i.u) byUnit.get(i.u).push(i);
const level = (id, t) => RANK[Math.max(0, ...byUnit.get(id).map(i => RANK.indexOf(i.t[t] || 'none')))];
const deep = t => t === 'energy' || t === 'vulnerable';   // 지원의 구체성까지 나눠 보는 주제
const pct = u => u.p ? (u.q / u.p * 100).toFixed(1) + '%' : '';
const giftsOf = i => [...new Set(Object.values(i.g || {}).flat())];
const short = n => n.length > 2 ? n.slice(0, -1) : n;

let S = {}, picks = [], shown = 50, opener = null;
try { picks = JSON.parse(localStorage.getItem('ord-compare') || '[]').filter(s => ord.has(s)); } catch {}
const F = { q: '', sido: '', lv: '', feat: '', sort: 'new' };

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  return { v: ['map', 'trend', 'list', 'peers', 'compare'].includes(p.get('v')) ? p.get('v') : 'map', t: D.topics[p.get('t')] ? p.get('t') : 'energy', r: unit.has(p.get('r')) ? p.get('r') : '', o: ord.has(p.get('o')) ? p.get('o') : '', p: unit.has(p.get('p')) ? p.get('p') : '' };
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

const row = (i, more = '') => `<li><button class="row" data-ord="${i.s}"><strong>${esc(i.n)}</strong><time>${dot(i.p)}</time>
  <small>${esc(i.o)}${i.l ? ' (통합·개편 전 지자체)' : ''}</small><small>${esc(i.k)}</small></button>${more}</li>`;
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
function viewMap() {
  const t = S.t, n = { own: 0, aid: 0, word: 0, none: 0 };
  for (const u of D.units) n[level(u.id, t)]++;
  const all = D.units.length;
  const block = s => {
    const us = D.units.filter(u => u.sido === s), head = us.find(u => !u.name), kids = us.filter(u => u.name);
    const have = kids.filter(u => ['own', 'aid'].includes(level(u.id, t))).length, l = level(head.id, t);
    return `<section class="sido" style="grid-area:${AREA[s] || 'auto'}"><h2><button class="${l}" data-region="${head.id}" aria-label="${esc(s)} 본청, ${LEVEL[l]}">${esc(s)}</button>${kids.length ? `<span>${kids.length}곳 중 ${have}곳</span>` : ''}</h2>
      ${kids.length ? `<div class="tiles">${kids.map(u => { const v = level(u.id, t); return `<button class="${v}" data-region="${u.id}" title="${esc(u.name)}: ${LEVEL[v]}" aria-label="${esc(u.name)}, ${LEVEL[v]}">${esc(short(u.name))}</button>`; }).join('')}</div>` : ''}</section>`;
  };
  const mid = ['세종특별자치시', '대전광역시'];
  $('#main').innerHTML = `
    <h2 class="lead">전국 지자체 ${all}곳 가운데 <em>${n.none + n.word}곳</em>에서는 ${esc(D.topics[t])} ${deep(t) ? '근거를' : '조례를'} 찾지 못했습니다</h2>
    <p class="note">${deep(t) ? `이 가운데 ${n.word}곳은 계획이나 책무에 낱말만 나옵니다. 전용 조례는 ${n.own}곳, 다른 조례의 지원 조항은 ${n.aid}곳에 있습니다.` : `조례가 있는 곳은 ${n.own}곳입니다.`} 지역을 누르면 그 지자체의 조례만 모아 보여 줍니다.</p>
    <div class="bar"><div class="legend"><span><i class="own"></i>${deep(t) ? '전용 조례' : '조례 있음'}</span>${deep(t) ? `<span><i class="aid"></i>지원 조항 (다른 조례${t === 'energy' ? ', 임대주택 공동전기료' : ''})</span><span><i class="word"></i>언급만 (계획·책무 등)</span>` : ''}<span><i class="none"></i>찾지 못함</span></div>
      <form class="find" id="find"><input type="search" list="names" id="regionQ" placeholder="지역 이름 (예: 원주시)" aria-label="지역 이름">${names}<button class="btn main">보기</button></form></div>
    <div class="map">${D.sidos.filter(s => !mid.includes(s)).map(block).join('')}<div class="stack" style="grid-area:dj">${mid.map(block).join('')}</div></div>`;
  $('#find').onsubmit = e => { e.preventDefault(); const u = findUnit($('#regionQ').value); if (u) go({ r: u.id, o: '' }); };
}

/* ── 변화 추이 ── */
function viewTrend() {
  const t = S.t, own = D.items.filter(i => i.t[t] === 'own' && !i.l), now = +D.at.slice(0, 4);
  const made = {}, amended = {};
  for (const i of own) { if (i.a && !i.r) { const y = +i.a.slice(0, 4); made[y] = (made[y] || 0) + 1; } for (const y of i.y) amended[y] = (amended[y] || 0) + 1; }
  const from = Math.max(Math.min(now - 9, ...Object.keys(made).map(Number)), now - 19), years = Array.from({ length: now - from + 1 }, (_, k) => from + k);
  const top = Math.max(1, ...years.map(y => made[y] || 0)), peak = years.reduce((a, y) => (made[y] || 0) > (made[a] || 0) ? y : a, years[0]);
  const W = 720, H = 270, w = W / years.length, bar = Math.min(26, w - 6), scale = v => v / top * (H - 60);
  const again = own.filter(i => i.r).length;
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
      <p class="note">이미 폐지된 조례는 들어 있지 않아, 예전 해의 수는 당시 실제보다 적을 수 있습니다.${again ? ` 2026년 7월부터 1년 동안 전남광주통합특별시와 인천의 새 구에서 제정한 ${again}개는 개편에 따라 다시 만든 조례가 섞여 있어 그래프에서 뺐습니다.` : ''}</p></section>
    <section class="panel"><h2>최근 여섯 달 사이 달라진 조례</h2><p class="note">${dot(D.since)}부터 ${dot(D.at.slice(0, 10))}까지입니다. 조례를 누르면 개정 전후 조문을 견줘 볼 수 있습니다.</p>
      <div class="filters"><select id="gkind" aria-label="달라진 내용"><option value="">달라진 조례 모두</option><option value="n">새로 생긴 조례</option>${deep(t) ? '<option value="k">취약계층 조문이 바뀐 조례</option>' : ''}</select>
      <select id="gsido" aria-label="시도"><option value="">전국</option>${D.sidos.map(s => `<option>${esc(s)}</option>`).join('')}</select></div><div id="news"></div></section></div>`;
  let more = 12;
  const draw = () => {
    const kind = $('#gkind').value, sido = $('#gsido').value;
    const r = D.items.filter(i => i.v && i.t[t] && (!sido || i.sd === sido) && (!kind || (kind === 'n' ? i.v.n && !i.r : i.v.k)));
    $('#news').innerHTML = r.length ? `<p class="count">${r.length}개</p><ul class="rows">${r.slice(0, more).map(i => row(i, `<p class="hint">${vtags(i)}</p>`)).join('')}</ul>${r.length > more ? '<p class="acts"><button class="btn" id="newsMore">더 보기</button></p>' : ''}` : '<p class="empty">이 조건에 맞는 변화가 없습니다.</p>';
    if ($('#newsMore')) $('#newsMore').onclick = () => { more += 24; draw(); };
  };
  $('#gkind').onchange = $('#gsido').onchange = () => { more = 12; draw(); };
  draw();
}

/* ── 조례 찾기 ── */
function matches() {
  const q = F.q.trim().split(/\s+/).filter(Boolean);
  const r = D.items.filter(i => i.t[S.t] && (!F.lv || !deep(S.t) || i.t[S.t] === F.lv) && (!F.sido || i.sd === F.sido) && (!F.feat || i.f.includes(F.feat)) && q.every(w => (i.o + ' ' + i.n).includes(w)));
  if (F.sort === 'many') r.sort((a, b) => b.f.length - a.f.length || (a.p < b.p ? 1 : -1));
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
  const lines = [['지자체', '조례 이름', '형태', '제정일', '최근 공포일', '구분', '지원 항목', '담긴 내용', '원문 주소'], ...r.map(i => [i.o, i.n, LEVEL[i.t[S.t]], i.a, i.p, i.k, giftsOf(i).map(g => D.gifts[g]).join(', '), i.f.map(f => D.features[f]).join(', '), original(i.s)])];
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
    ${tr('지원 항목', i => giftsOf(i).length ? giftsOf(i).map(g => `<span class="tag">${esc(D.gifts[g])}</span>`).join('') : '<span class="n">찾지 못함</span>')}
    ${Object.entries(D.features).map(([k, n]) => tr(esc(n), i => i.f.includes(k) ? '<span class="y">있음</span>' : '<span class="n">찾지 못함</span>')).join('')}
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
  if (!u || !u.p) { $('#main').innerHTML = `<h2 class="lead">인구가 비슷한 지역과 견줘 보세요</h2><p class="note">지역을 고르면 인구가 가장 비슷한 같은 단위의 지자체 8곳과 조례를 견줍니다.</p><div class="bar">${form}</div>`; return bind(); }
  try { localStorage.setItem('ord-home', u.id); } catch {}
  const ps = peersOf(u), home = giftMap(u.id), maps = new Map([[u.id, home], ...ps.map(x => [x.id, giftMap(x.id)])]), G = Object.entries(D.gifts);
  const me = u.name || u.sido, kind = { 시도: '시도', 시: '시', 군: '군', 구: '자치구' }[kindOf(u)];
  const gaps = G.map(([g, n]) => [n, ps.filter(x => maps.get(x.id)[g]).length, g]).filter(([, c, g]) => !home[g] && c * 2 >= ps.length).sort((a, b) => b[1] - a[1]);
  const lv = (x, t) => { const l = level(x.id, t); return `<span class="badge ${l}">${LEVEL[l].replace(' 있음', '')}</span>`; };
  const line = x => `<tr${x === u ? ' class="me"' : ''}><th scope="row"><button class="link" data-region="${x.id}">${esc(x.name || x.sido)}</button>${x.name ? `<small>${esc(x.sido)}</small>` : ''}</th><td class="num">${x.p.toLocaleString()}명</td><td class="num">${pct(x)}</td><td data-topic="energy">${lv(x, 'energy')}</td><td data-topic="vulnerable">${lv(x, 'vulnerable')}</td>
    ${G.map(([g, n]) => { const i = maps.get(x.id)[g]; return `<td class="dot">${i ? `<button data-ord="${i.s}" aria-label="${esc(x.name || x.sido)} ${esc(n)}: ${esc(i.n)} 열기" title="${esc(i.n)}">있음</button>` : '<span class="n">–</span>'}</td>`; }).join('')}</tr>`;
  $('#main').innerHTML = `<h2 class="lead">${gaps.length ? `비슷한 지역 ${ps.length}곳 가운데 <em>${gaps[0][1]}곳</em>에 있는 ‘${esc(gaps[0][0])}’ 지원 근거를 ${esc(me)}에서는 찾지 못했습니다` : `${esc(me)}, 인구가 비슷한 ${kind} ${ps.length}곳과 견주면`}</h2>
    <p class="note">${gaps.length > 1 ? `절반 넘는 곳에 있지만 ${esc(me)}에서 찾지 못한 항목이 더 있습니다: ${gaps.slice(1).map(([n, c]) => `${esc(n)}(${c}곳)`).join(', ')}. ` : gaps.length ? '' : '비슷한 지역 절반 이상에 있는 지원 항목은 모두 찾았습니다. '}인구가 가장 비슷한 ${kind} ${ps.length}곳을 골랐습니다. ‘있음’을 누르면 근거 조례가 열립니다.</p>
    <div class="bar">${form}</div>
    <div class="scroll"><table class="cmp peers"><thead><tr><th scope="col">지역</th><th scope="col">인구</th><th scope="col">65세 이상</th><th scope="col">에너지 지원</th><th scope="col">기후 취약계층 보호</th>${G.map(([, n]) => `<th scope="col">${esc(n)}</th>`).join('')}</tr></thead><tbody>${[u, ...ps].map(line).join('')}</tbody></table></div>
    <p class="note">인구: 행정안전부 주민등록 인구통계, ${esc(D.month.replace('-', '년 '))}월. 지원 항목은 전용 조례와 지원 조항에 적힌 것만 셌고, 계획이나 책무에 낱말만 나온 것은 뺐습니다.</p>`;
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
  return head() + `<div class="sb"><h2 id="sheetTitle">${esc(full(u))}</h2><p class="note">이 지자체의 조례 ${mine.length}개입니다.${u.p ? ` 인구 ${u.p.toLocaleString()}명, 65세 이상 ${pct(u)}.` : ''}</p><div class="acts"><button class="btn main" data-print="${u.id}">A4 한 장 인쇄</button><button class="btn" data-copy="${u.id}">현황 요약 복사</button><a class="btn" href="${link({ v: 'peers', p: u.id, r: '', o: '' })}">비슷한 지역과 비교</a></div>${sec}</div>`;
}
function summary(u) {
  const L = [`[${full(u)} 기후·에너지 조례 현황] ${D.at.slice(0, 10)} 기준`, ''];
  for (const [t, n] of Object.entries(D.topics)) {
    if (t === 'general') continue;
    L.push(`■ ${n}: ${LEVEL[level(u.id, t)]}`);
    for (const i of byUnit.get(u.id).filter(i => i.t[t])) L.push(`- ${i.n} (${dot(i.p)} ${i.k}${deep(t) ? ', ' + LEVEL[i.t[t]] : ''})${i.g?.[t]?.length ? ' 지원 항목: ' + i.g[t].map(g => D.gifts[g]).join(', ') : ''} ${original(i.s)}`);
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
    <p style="margin-top:8px">${Object.entries(i.t).map(([t, l]) => `<span class="tag">${esc(D.topics[t])}${l === 'aid' ? ': 지원 조항' : l === 'word' ? ': 언급만' : ''}</span>`).join('')}</p>
    <dl class="meta"><dt>지자체</dt><dd>${esc(i.o)}${i.l ? ' (통합·개편 전 지자체)' : ''}</dd><dt>담당 부서</dt><dd>${esc(d.d || '확인 안 됨')}${d.tel ? ` <a href="tel:${esc(d.tel)}">${esc(d.tel)}</a>` : ''}</dd>
    <dt>시행일</dt><dd>${dot(i.e)}</dd>${i.b ? '<dt>지원 문구</dt><dd>단체장이 “지원할 수 있다”고 정함 (재량)</dd>' : ''}${i.i ? `<dt>관련 조항 신설</dt><dd>${dot(i.i)}</dd>` : ''}</dl>
    <div class="acts"><a class="btn main" href="${original(i.s)}" target="_blank" rel="noopener">법령정보센터 원문 열기</a><button class="btn" data-pick="${i.s}" aria-pressed="${picks.includes(i.s)}">${picks.includes(i.s) ? '비교에서 빼기' : '비교에 담기'}</button></div>
    ${d.z ? `<p class="note">법령정보센터에 지금 판의 조문이 비어 있어 ${dot(d.z)} 판의 조문을 보여 줍니다.</p>` : ''}
    ${giftsOf(i).length ? `<h3>지원 항목</h3><p>${giftsOf(i).map(g => `<span class="tag">${esc(D.gifts[g])}</span>`).join('')}</p>` : ''}
    ${changes(i, d)}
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
  } else {
    const want = S.r, u = unit.get(want);
    s.innerHTML = sheetRegion(u);
    detail(u.sido).then(() => { if (S.r === want && !S.o && s.open) { const y = s.scrollTop; s.innerHTML = sheetRegion(u); s.scrollTop = y; } }, () => {});
  }
  s.scrollTop = 0;
}

/* ── A4 한 장 인쇄 ── */
function report(u) {
  const mine = byUnit.get(u.id), det = window.ORD_DETAIL, short = (t, n) => t.length > n ? t.slice(0, n) + '…' : t;
  const rows = Object.entries(D.topics).map(([t, n]) => {
    const l = level(u.id, t), its = mine.filter(i => i.t[t]).sort((a, b) => RANK.indexOf(b.t[t]) - RANK.indexOf(a.t[t])), top = its.slice(0, t === 'general' ? 1 : 3);
    return `<tr><th scope="row">${esc(n)}</th><td><b>${l === 'own' && !deep(t) ? '조례 있음' : LEVEL[l]}</b></td><td>${top.map(i => `<p>${esc(short(i.n, 46))} <small>(${dot(i.p)} ${esc(i.k)}${deep(t) && i.t[t] !== 'own' ? ', ' + LEVEL[i.t[t]].replace(' 있음', '') : ''})</small></p>`).join('') || '–'}${its.length > top.length ? `<p><small>외 ${its.length - top.length}개</small></p>` : ''}</td></tr>`;
  }).join('');
  // 조례가 적으면 자리가 남으므로 조문을 길게 싣는다. A4 한 장을 넘지 않는 분량이다.
  const size = mine.length <= 4 ? 320 : mine.length <= 7 ? 140 : 0;
  const g = giftMap(u.id), rel = mine.filter(i => i.t.energy || i.t.vulnerable), has = k => rel.some(i => i.f.includes(k));
  const checks = [...Object.entries(D.gifts).map(([k, n]) => [n, !!g[k]]), ['취약계층 정의', has('define')], ['실태조사', has('survey')], ['민간 위탁·협력', has('partner')]];
  // 실제로 지원하는 조문을 전용 조례부터 세 개까지
  const quotes = rel.sort((a, b) => Math.max(...['energy', 'vulnerable'].map(t => RANK.indexOf(b.t[t]))) - Math.max(...['energy', 'vulnerable'].map(t => RANK.indexOf(a.t[t]))))
    .flatMap(i => det[i.s].x.filter(a => a[2].length && !/정의|목적|계획|책무|위원회/.test(a[0]) && (a[3] || /지원|보호|사업/.test(a[0]))).slice(0, 2).map(a => [i, a])).slice(0, mine.length <= 4 ? 4 : 3);
  const depts = [...new Map(rel.concat(mine).map(i => [det[i.s].d, det[i.s].tel])).entries()].filter(([d]) => d).slice(0, 4);
  const news = mine.filter(i => i.v).slice(0, 3);
  return `<h1>${esc(full(u))} 기후·에너지 조례 현황</h1><p class="psub">${dot(D.at.slice(0, 10))} 기준${u.p ? ` · 인구 ${u.p.toLocaleString()}명 · 65세 이상 ${pct(u)}` : ''}</p>
    <table><thead><tr><th>주제</th><th>현황</th><th>조례</th></tr></thead><tbody>${rows}</tbody></table>
    <h2>취약계층 지원 근거</h2><ul class="pcheck">${checks.map(([n, y]) => `<li class="${y ? 'on' : ''}"><b>${y ? '있음' : '찾지 못함'}</b> ${esc(n)}</li>`).join('')}</ul>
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
  // 좁은 화면에서 지금 메뉴가 잘리지 않게 옆으로 민다
  if (old.v !== S.v) { const n = $('nav'), a = $('nav [aria-current]'); n.scrollLeft = a.offsetLeft - n.offsetLeft - 60; }
  $('#topics').hidden = S.v === 'compare' || S.v === 'peers';
  if (old.v !== S.v || old.t !== S.t || (S.v === 'peers' && old.p !== S.p)) {
    shown = 50;
    $('#topics').innerHTML = Object.entries(D.topics).map(([t, n]) => `<button data-topic="${t}" aria-pressed="${t === S.t}">${esc(n)}</button>`).join('');
    ({ map: viewMap, trend: viewTrend, list: viewList, peers: viewPeers, compare: viewCompare })[S.v]();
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
  else if (d.print) printRegion(unit.get(d.print));
  else if (d.copy) { try { await navigator.clipboard.writeText(summary(unit.get(d.copy))); toast('현황 요약을 복사했습니다.'); } catch { toast('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.'); } }
});
$('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#sheet').addEventListener('close', () => { if (S.r || S.o) go({ r: '', o: '' }); opener?.isConnected && opener.focus(); });
$('#foot').innerHTML = `<ul><li>자료: <a href="https://www.law.go.kr" target="_blank" rel="noopener">법제처 국가법령정보센터</a>, ${dot(D.at.slice(0, 10))} 수집. 해마다 6월과 12월에 갱신합니다. 시행 중인 조례만 담았고 규칙과 교육청 조례는 뺐습니다.</li>
  <li>주제와 담긴 내용은 조례 이름과 조문의 낱말로 자동 분류했습니다. ‘지원 조항’은 돈·물품·서비스를 줄 근거가 되는 조문, ‘언급만’은 계획·책무 등에 낱말만 나온 조문입니다. ‘찾지 못함’은 조례가 없다는 확정이 아니니, 인용하기 전에 원문을 확인해 주세요.</li>
  <li>통합·개편 전 지자체 이름으로 남은 조례는 조례 찾기에만 나오고 지역별 집계에서는 뺐습니다.</li></ul>`;
addEventListener('hashchange', render);
count(); render();
