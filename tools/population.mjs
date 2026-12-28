// 행정안전부 주민등록 인구통계에서 시군구별 인구와 65세 이상 인구를 받는다 (비슷한 지역을 고르는 데 쓴다).
const PAGE = 'https://jumin.mois.go.kr/';

export async function population() {
  const head = { 'user-agent': 'ordinance-watch/1.0' };
  const page = await fetch(PAGE + 'ageStatMonth.do', { headers: head, signal: AbortSignal.timeout(40000) });
  const html = await page.text(), cookie = page.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  // 화면에 미리 채워진 값(가장 최근 달)을 그대로 쓰고, 나이는 5세 단위로 65세부터 가른다.
  const form = html.match(/<form[^>]*id="formXlsDown"[\s\S]*?<\/form>/)?.[0];
  if (!form) throw new Error('인구통계 화면 구조가 바뀌었습니다.');
  const data = new URLSearchParams();
  for (const tag of form.match(/<input type="hidden"[^>]*>/g)) data.set(tag.match(/name="([^"]*)"/)[1], tag.match(/value="([^"]*)"/)[1]);
  data.set('sltArgTypes', '5'); data.set('state', '2');
  const res = await fetch(PAGE + 'downloadCsvAge.do?searchYearMonth=month&xlsStats=2', {
    method: 'POST', body: data.toString(), signal: AbortSignal.timeout(90000),
    headers: { ...head, cookie, referer: PAGE + 'ageStatMonth.do', 'content-type': 'application/x-www-form-urlencoded' },
  });
  return { month: `${data.get('searchYearStart')}-${data.get('searchMonthStart')}`, rows: parse(new TextDecoder('euc-kr').decode(await res.arrayBuffer())) };
}

export function parse(csv) {
  const cells = line => [...line.matchAll(/"((?:[^"]|"")*)"|([^,]+)|(?<=,)(?=,|$)/g)].map(m => (m[1] ?? m[2] ?? '').trim());
  const [head, ...lines] = csv.split(/\r?\n/).filter(l => l.trim());
  const cols = cells(head), total = cols.findIndex(c => /_계_총인구수$/.test(c));
  // '2026년11월_계_65~69세'처럼 남녀 합계 열 가운데 65세 이상만 고른다.
  const old = cols.map((c, i) => [c.match(/_계_(\d+)(?:~\d+)?세/)?.[1], i]).filter(([a]) => +a >= 65).map(([, i]) => i);
  if (total < 0 || old.length < 7) throw new Error('인구통계 열 이름이 바뀌었습니다: ' + cols.slice(0, 6).join(' | '));
  const num = s => +String(s).replace(/,/g, '') || 0;
  return lines.map(l => {
    const c = cells(l), m = c[0].match(/^(.*?)\s*\((\d{10})\)/);
    return m && { name: m[1].replace(/\s+/g, ' ').trim(), code: m[2], people: num(c[total]), old: old.reduce((s, i) => s + num(c[i]), 0) };
  }).filter(Boolean);
}
