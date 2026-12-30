// 6개월마다 Windows 작업 스케줄러가 실행한다. 조례를 다시 받아 시험을 통과하면 main에 푸시해 웹에 반영한다.
// 한 단계라도 실패하면 올리지 않고 멈춘다. 결과는 .cache/auto-update.log와 알림 창으로 알린다.
//   --now  최근에 갱신했어도 건너뛰지 않는다
//   --dry  받기·시험까지만 하고 커밋·푸시와 알림 창은 하지 않는다
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { stamp } from './stamp.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), DRY = process.argv.includes('--dry');
const LOG = path.join(ROOT, '.cache', 'auto-update.log');
fs.mkdirSync(path.dirname(LOG), { recursive: true });
const log = m => { const line = `[${new Date().toLocaleString('ko-KR')}] ${m}`; console.log(line); fs.appendFileSync(LOG, line + '\n'); };
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 1 << 26 }).trim();
const git = (...a) => run('git', ...a), node = (...a) => run(process.execPath, ...a);
const notify = m => {
  if (DRY) return;
  const ps = `(New-Object -ComObject WScript.Shell).Popup('${m.replace(/'/g, "''").replace(/\s+/g, ' ')}', 0, '기후·에너지 조례 지도', 64)`;
  spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
};
const index = () => { const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'data/index.js'), 'utf8'))(w); return w.ORD; };
const load = () => new Set(index().items.map(i => i.s));

// 사흘 연속 예약해 두었으므로, 이미 갱신했으면 조용히 끝낸다.
const days = Math.floor((Date.now() - new Date(index().at)) / 864e5);
if (!DRY && !process.argv.includes('--now') && days < 30) { log(`${days}일 전에 갱신해서 건너뜁니다.`); process.exit(0); }

let step = '준비';
try {
  // 지난 실행이 중간에 끊겼으면(전원 꺼짐 등) 기록해 둔다.
  const lines = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').trim().split('\n') : [];
  if (/시작$/.test(lines.at(-1) ?? '')) log('지난 실행이 끝나기 전에 끊겼습니다. 다시 시도합니다.');
  log(DRY ? '시험 실행 시작' : '자동 갱신 시작');
  if (!DRY) {
    if (git('branch', '--show-current') !== 'main') throw new Error('main 브랜치가 아닙니다.');
    // 지난번에 끊기며 남은 자료는 되돌린다. 자료는 언제든 다시 만들 수 있다.
    git('checkout', '--', 'data'); stamp();
    // 작업 중이던 수정이 자동 갱신에 섞여 공개되지 않게 한다.
    if (git('status', '--porcelain')) throw new Error('저장하지 않은 수정이 있어 갱신하지 않았습니다.');
    step = '원격 저장소와 맞추기'; git('pull', '--ff-only', '-q');
  }
  step = '분류 규칙 시험'; node('--test', 'tests/classify.test.mjs', 'tests/diff.test.mjs', 'tests/region.test.mjs', 'tests/law.test.mjs');
  const before = load();
  step = '조례 받기'; log(node('tools/collect.mjs').split('\n').filter(l => /새로 받음|건너뜀/.test(l)).join(' / '));
  step = '자료 만들기'; log(node('tools/build.mjs').split('\n')[0]);
  const after = load(), added = [...after].filter(s => !before.has(s)).length, gone = [...before].filter(s => !after.has(s)).length;
  const result = `새로 생기거나 개정된 조례 ${added}개, 바뀌거나 사라진 옛 판 ${gone}개`;
  if (!DRY) {
    step = '커밋·푸시';
    git('add', 'data', 'index.html');
    if (git('diff', '--cached', '--name-only')) git('commit', '-q', '-m', `chore(자료): ${new Date().toLocaleDateString('sv-SE')} 조례 자료 자동 갱신`, '-m', result);
    git('push', '-q', 'origin', 'main');   // 지난번에 푸시만 실패했어도 이번에 함께 올라간다
  }
  log('끝. ' + result);
  notify(`조례 자료를 갱신해 웹에 올렸습니다. ${result}`);
} catch (e) {
  const why = String(e.stderr || e.message).trim().split('\n').filter(Boolean).slice(-3).join(' ').slice(0, 400);
  log(`실패 (${step}): ${why}`);
  // 받다가 만 자료가 남아 다음 갱신을 막지 않게 되돌린다. 커밋까지 끝났으면 다음 실행 때 함께 올라간다.
  if (!DRY && ['조례 받기', '자료 만들기'].includes(step)) { git('checkout', '--', 'data'); stamp(); }
  notify(`조례 자료를 갱신하지 못했습니다. 웹의 자료는 그대로입니다. 단계: ${step}. ${why}`);
  process.exitCode = 1;
}
