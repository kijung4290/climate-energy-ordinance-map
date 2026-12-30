// 국가법령정보센터(law.go.kr) 공개 화면에서 조례 목록·본문·연혁을 읽는다.
// robots.txt가 전체 수집을 허용하지만, 서버에 부담을 주지 않도록 동시 2건·간격을 둔다.
const BASE = 'https://www.law.go.kr/LSW/';
const GAP = 220;
let nextAt = 0;

export const sleep = ms => new Promise(r => setTimeout(r, ms));

async function request(path, body) {
  let last;
  for (let i = 0; i < 4; i++) {
    const wait = Math.max(0, nextAt - Date.now());
    nextAt = Math.max(Date.now(), nextAt) + GAP;
    await sleep(wait);
    try {
      const res = await fetch(BASE + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'user-agent': 'ordinance-watch/1.0', ...(body && { 'content-type': 'application/x-www-form-urlencoded' }) },
        body: body && new URLSearchParams(body).toString(),
        signal: AbortSignal.timeout(30000),
      });
      const html = await res.text();
      if (res.status === 403 || res.status === 429) throw Object.assign(new Error('접속 제한 ' + res.status), { stop: true });
      if (!res.ok) throw new Error('응답 ' + res.status);
      if (html.includes('id="error500"')) throw new Error('법령정보센터 오류 화면');
      return html;
    } catch (e) {
      if (e.stop) throw e;          // 막히면 두드리지 않고 멈춘다
      last = e;
      await sleep(1500 * (i + 1));
    }
  }
  throw new Error(`${path.slice(0, 80)} ${body?.ordinSeq ?? ''} 실패: ${last.message}`);
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·' };
export const text = h => h
  .replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')
  .replace(/&amp;(?=#\d+;|#x[0-9a-f]+;)/gi, '&')   // 조례 이름의 가운뎃점이 '&amp;#8231;'처럼 두 번 바뀌어 올 때가 있다
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&(\w+);/g, (m, n) => ENT[n] ?? m)
  .replace(/\s+/g, ' ').trim();

const ymd = s => {
  const m = s.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
};

// 시도 → 시군구 공식 기관 목록
export async function regions() {
  const page = await request('ordinSc.do?menuId=3&subMenuId=27&tabMenuId=139');
  const sel = page.match(/<select id="ordinAreaCd"[\s\S]*?<\/select>/)[0];
  const sidos = [...sel.matchAll(/value="(\d+)"[^>]*>([^<]+)/g)].map(m => ({ code: m[1], name: m[2].trim() }));
  for (const s of sidos) {
    const xml = await request('AreaListR.do', { keyCd: s.code });
    s.children = [...xml.matchAll(/<orgCd>(\d+)<\/orgCd>\s*<orgNm>([^<]+)<\/orgNm>/g)]
      .map(m => ({ code: m[1], name: m[2].trim() })).filter(c => c.name !== '본청' && c.code !== s.code);
  }
  return sidos;
}

// mode: 'name'(조례 이름) | 'article'(조문 내용)
export async function search(query, mode) {
  const tab = mode === 'name' ? { tabMenuId: 139, tabMenuIdx: 1, section: 'ordinNm' } : { tabMenuId: 143, tabMenuIdx: 3, section: 'joBody' };
  const rows = new Map();
  let total = 0, seen = 0;
  for (let pg = 1; pg < 40; pg++) {
    const html = await request('ordinSc.do?' + new URLSearchParams({ menuId: 3, subMenuId: 27, ...tab, query, lsCls: '30001', outmax: 150, selSort: '10asc', pg }));
    total = +(html.match(/class="total">총 <span>([\d,]+)/)?.[1] ?? 'x').replace(/,/g, '');
    if (Number.isNaN(total)) throw new Error('목록 화면 구조가 바뀐 것 같습니다: ' + query);
    const body = (html.match(/<tbody>[\s\S]*?<\/tbody>/g) || []).pop() || '';
    const trs = body.split(/<tr[\s>]/).slice(1).filter(t => t.includes('ordinInfPop('));
    for (const tr of trs) {
      const seq = tr.match(/ordinInfPop\('(\d+)'/)[1];
      if (rows.has(seq)) continue;
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => text(m[1]));
      rows.set(seq, mode === 'name' ? { seq, org: tds[1], name: tds[2] } : { seq });
    }
    seen += trs.length;
    if (!trs.length || seen >= total) break;
  }
  if (seen < total) throw new Error(`${query}: 총 ${total}건 가운데 ${seen}건만 읽음`);
  return { total, rows: [...rows.values()] };
}

export async function body(seq) {
  const h = await request('ordinInfoR.do', { ordinSeq: seq, chrClsCd: '010202', gubun: 'ELIS', nwYn: 'Y', conDatGubunCd: 0 });
  const val = id => text(h.match(new RegExp(`id="${id}" name="${id}" value="([^"]*)"`))?.[1] ?? '');
  const sub = text(h.match(/class="subtit1">([\s\S]*?)<\/div>/)?.[1] ?? '');
  const owner = text(h.match(/class="cont_subtit">([\s\S]*?)<\/div>/)?.[1] ?? '');
  const own = owner.match(/^([^(,]*)(?:\((.*)\))?\s*,?\s*([\d-]*)$/);   // 예: 강원특별자치도 원주시(기후에너지과), 033-000-0000
  const articles = [];
  // 조문마다 <a id="J번호:가지"> 표시가 있다. 부칙은 표시가 달라 섞이지 않는다.
  const parts = h.split(/<a id="J(\d+:\d+)"><\/a>/);
  for (let i = 1; i < parts.length; i += 2) {
    const chunk = parts[i + 1].split(/<a id="|class="[^"]*(?:addenda|buchik)/i)[0];
    const label = text(chunk.match(/<label[^>]*>([\s\S]*?)<\/label>/)?.[1] ?? '');
    if (!label) continue;
    const lines = [...chunk.matchAll(/<p class="pty1[^"]*">([\s\S]*?)<\/p>/g)].map(m => text(m[1])).filter(Boolean);
    if (lines[0]?.startsWith(label)) lines[0] = lines[0].slice(label.length).trim();
    articles.push({ label, lines: lines.filter(Boolean) });
  }
  return {
    seq, id: val('ordinId'), name: val('ordinNm'), org: own ? own[1].trim() : owner, dept: own?.[2] ?? '', tel: own?.[3] ?? '',
    enforced: ymd(sub.match(/시행 ([^\]]+)/)?.[1] ?? ''), promulgated: ymd(sub.split(']').slice(1).join(']')),
    kind: sub.match(/,\s*([^,\]]+)\]\s*$/)?.[1]?.trim() ?? '', articles,
  };
}

export async function history(seq) {
  const h = await request('ordinHstListR.do', { ordinSeq: seq, chrClsCd: '010202', gubun: 'ELIS', nwYn: 'Y' });
  return [...h.matchAll(/ordinViewOrdinHst\('(\d+)'[\s\S]*?class="subtit1_1">([\s\S]*?)<\/div>/g)].map(m => {
    const t = text(m[2]);
    return { seq: m[1], enforced: ymd(t.split(']')[0]), promulgated: ymd(t.split(']').slice(1).join(']')), kind: t.match(/,\s*([^,\]]+)\]\s*$/)?.[1]?.trim() ?? '' };
  });
}
