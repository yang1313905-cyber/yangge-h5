import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMPAIGN_CONFIG,
  MAIN_JUMP_FLOW,
  QUIZ_QUESTIONS,
  SHEEP_PERSONAS,
  SHEEP_TYPE_ORDER,
} from '../shared/quizConfig.ts';
import { calculateSheepScore } from '../shared/scoring.ts';
import type { SheepTypeId } from '../shared/types.ts';

test('原稿配置（5题、4羊格对应4车型、集赞10个送100只黑色抽绳包、5次主跳转）', () => {
  assert.equal(QUIZ_QUESTIONS.length, 5);
  assert.equal(SHEEP_TYPE_ORDER.length, 4);
  assert.equal(CAMPAIGN_CONFIG.likesRequired, 10);
  assert.equal(CAMPAIGN_CONFIG.totalQuota, 100);
  assert.match(CAMPAIGN_CONFIG.prizeName, /黑色抽绳包/);
  assert.equal(MAIN_JUMP_FLOW.length, 6, '6大主页面构成5次主流程页面跳转');

  for (const q of QUIZ_QUESTIONS) {
    assert.equal(q.options.length, 4);
    const mappedTypes = new Set(q.options.map((opt) => opt.sheepType));
    assert.equal(mappedTypes.size, 4, `第 ${q.id} 题必须一一覆盖全部 4 种羊格`);
  }

  const expected = {
    vibe: ['绵羊型', '温和感知者', 'NS150LA'],
    steady: ['山羊型', '务实行动者', 'NS150ES'],
    racer: ['羚羊型', '智享运动者', 'NS150GX'],
    explorer: ['岩羊型', '旷野探索者', 'NS150XC'],
  };
  for (const typeId of SHEEP_TYPE_ORDER) {
    const persona = SHEEP_PERSONAS[typeId];
    assert.deepEqual([persona.name, persona.badgeTitle, persona.vehicle.modelCode], expected[typeId]);
    assert.equal(persona.description.length, 3);
  }
});

// 定稿第 7–8 页。每行依次是 A/B/C/D，每个向量依次为绵、山、羚、岩的分数。
const types: SheepTypeId[] = ['vibe', 'steady', 'racer', 'explorer'];
const wishes: SheepTypeId[] = ['vibe', 'explorer', 'steady', 'racer'];
const scoreTable = [
  [[3, 1, 0, 0], [1, 0, 3, 0], [0, 3, 0, 1], [0, 0, 1, 3]],
  [[1, 0, 3, 0], [1, 3, 0, 0], [0, 0, 1, 3], [3, 1, 0, 0]],
  [[1, 0, 3, 0], [0, 3, 0, 1], [0, 1, 0, 3], [3, 0, 1, 0]],
  [[0, 0, 1, 3], [3, 0, 0, 1], [0, 1, 3, 0], [0, 3, 1, 0]],
];

function select(letters: string): SheepTypeId[] {
  return Array.from(letters, (letter, i) => {
    const option = QUIZ_QUESTIONS[i].options.find(item => item.id === letter);
    assert.ok(option);
    return option.sheepType;
  });
}

test('第 5 题只在平局时裁决，A/B/C/D 分别对应绵、岩、山、羚', () => {
  const labels = [
    '颜值在线：拍照不用修，出门有精神～',
    '身体扛造：少生病、吃得好、睡得香没烦恼！',
    '家人安稳：家人和睦健康，平平淡淡的安稳',
    '说走就走：有随时可以出发奔赴远方的自由',
  ];
  for (const [index, letter] of Array.from('ABCD').entries()) {
    const clear = calculateSheepScore(select('AAAA' + letter));
    assert.equal(clear.wishLabel, labels[index]);
    assert.deepEqual(clear.counts, { vibe: 5, steady: 1, racer: 7, explorer: 3 });
    assert.equal(clear.winner, 'racer');
    assert.equal(clear.tieBreakerQuestionId, null);

    const tied = calculateSheepScore(select('AABA' + letter));
    assert.equal(tied.wishLabel, labels[index]);
    assert.deepEqual(tied.counts, { vibe: 4, steady: 4, racer: 4, explorer: 4 });
    assert.equal(tied.winner, wishes[index]);
    assert.equal(tied.tieBreakerQuestionId, 5);
  }
});

test('愿望未选中并列最高分时，从第 4 题向前找到首个并列者', () => {
  const fourth = calculateSheepScore(select('AADCB'));
  assert.equal(fourth.winner, 'racer');
  assert.equal(fourth.tieBreakerQuestionId, 4);
  const third = calculateSheepScore(select('ADBCB'));
  assert.equal(third.winner, 'steady');
  assert.equal(third.tieBreakerQuestionId, 3);
});

test('对照定稿逐一验证 1,024 种组合的积分、最终羊格和裁决题', () => {
  const distribution = { vibe: 0, explorer: 0, racer: 0, steady: 0 };
  for (let n = 0; n < 4 ** 5; n++) {
    const indices = Array.from(n.toString(4).padStart(5, '0'), Number);
    const letters = indices.map(i => 'ABCD'[i]).join('');
    const answers = select(letters);
    const result = calculateSheepScore(answers);
    const rows = scoreTable.map((question, i) => question[indices[i]]);
    const totals = types.map((_, i) => rows.reduce((sum, row) => sum + row[i], 0));
    assert.deepEqual(types.map(type => result.counts[type]), totals, letters);

    const primary = rows.map(row => types[row.indexOf(3)]);
    primary.push(wishes[indices[4]]);
    assert.deepEqual(answers, primary, letters);
    const leaders = types.filter((_, i) => totals[i] === Math.max(...totals));
    const decidingIndex = Math.max(...leaders.map(type => primary.lastIndexOf(type)));
    assert.equal(result.winner, primary[decidingIndex], letters);
    assert.equal(result.isTieBroken, leaders.length > 1, letters);
    assert.equal(result.tieBreakerQuestionId, leaders.length > 1 ? decidingIndex + 1 : null, letters);
    assert.ok(result.dimensions.every(dim => dim.score >= 65 && dim.score <= 99));
    assert.ok(result.matchPercentage >= 86 && result.matchPercentage <= 99);
    distribution[result.winner]++;
  }
  assert.deepEqual(distribution, { vibe: 240, steady: 264, racer: 275, explorer: 245 });
});

test('拒绝缺题、旧版六题和无效的愿望选项', () => {
  const answers = select('ABCDC');
  assert.throws(() => calculateSheepScore(answers.slice(0, 4)), /完整回答/);
  assert.throws(() => calculateSheepScore([...answers, 'racer']), /完整回答/);
  assert.throws(() => calculateSheepScore([...answers.slice(0, 4), 'constructor' as SheepTypeId]), /第 5 题/);
});
