// 자동 플레이: 규칙만으로 처음부터 기밀문(데모 끝)까지. PACING=1 이면 날마다 진행표를 찍는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from './state.js';
import { runGame } from './bot.js';

const PACING = process.env.PACING === '1';
const fmt = (n) => n.toFixed(1);

function play(policy, table = true) {
  const s = newGame();
  const r = runGame(s, policy);
  if (PACING) {
    console.log(`\n[${policy}] 끝=${r.end} 날짜=${r.days} 실제 ${fmt(r.realMin)}분 산소 ${r.o2.min}~${r.o2.max}`);
    if (table) console.log('날 | 아침까지 실제분 | 산소 | 물 | 식량 | 부품');
    if (table) for (const d of r.dayLog) console.log(`${d.day} | ${fmt(d.realMin)} | ${d.o2} | ${d.water} | ${d.food} | ${d.parts}`);
  }
  assert.ok(r.end, `${policy}: ${r.failure}\n${r.dump}`);
  return r;
}

test('정책 first(매일 식물을 돌보고 신호를 읽음): 55~75분, 8일 안에 데모 끝', () => {
  const r = play('first');
  assert.ok(r.days <= 8, `날짜 ${r.days}`);
  assert.ok(r.realMin >= 55 && r.realMin <= 75, `실제 ${fmt(r.realMin)}분`);
});

test('정책 noCare(식물을 한 번도 안 돌봄): 11일 안에 끝', () => {
  const r = play('noCare');
  assert.ok(r.days <= 11, `날짜 ${r.days}`);
});

test('정책 random 시드 20개: 막다른 길 없이 끝', () => {
  const days = [];
  for (let seed = 1; seed <= 20; seed++) days.push(play(`random(${seed})`, false).days);
  if (PACING) console.log(`random 20개 끝난 날: 최소 ${Math.min(...days)} · 최대 ${Math.max(...days)}`);
});

test('정책 greedyUpgrade: 부품을 보이는 대로 개조에 써도 9일 안에 끝', () => {
  const r = play('greedyUpgrade');
  assert.ok(r.days <= 9, `날짜 ${r.days}`);
});
