import test from 'node:test';
import assert from 'node:assert/strict';
import { cutLine, isCut, paragraphs } from '../tools/law.mjs';

test('문장이 끝나기 전에 끊긴 줄을 찾는다', () => {
  for (const l of ['② 제1항의 재난도우미는 폭염특보가 발령되면 폭염취약계층을 방문', '③ 시장은 온실가스 배출을 최소화하도록 노력하여야 한', '난방비의 지원대상자는 실제 거주하는 자로서 「국민기']) assert.equal(cutLine(l), true, l);
  for (const l of ['시장은 지원할 수 있다.', '시장은 지원한다.<개정 2023.6.30.>', '1. 냉난방비', '[제21조에서 이동 <2023. 9. 18.>]', '③ 삭제 <2021.3.18.>', '④', '(승강기, 복도, 보안등, 주차장, 놀이터 등)']) assert.equal(cutLine(l), false, l);
  assert.equal(isCut([{ label: '제2조(정의)', lines: ['“폭염취약계층”이란 다음 각 목의 사람을 말한다.'] }]), true);
  assert.equal(isCut([{ label: '제2조(정의)', lines: ['다음 각 목의 사람을 말한다.', '가. 노인'] }]), false);
});
test('끊긴 문장 뒤의 다른 문단만 이어 붙인다', () => {
  const p = (c, t) => `<p class="${c}">${t}</p>`;
  assert.deepEqual(paragraphs(p('pty1', '② 폭염취약계층을 방문') + p('pty2', '하여 보호한다.') + p('pty3', '참고') + p('pty1_de2h', '③ 다음 각 목의 사람을 말한다.') + p('pty4', '가. 노인') + p('pty4', '나. 아동')),
    ['② 폭염취약계층을 방문하여 보호한다.', '③ 다음 각 목의 사람을 말한다.', '가. 노인', '나. 아동']);
});
