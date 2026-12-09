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

test('活动配置满足会议截图全部标准（6题>4题、4羊格对应4车型、集赞10个送100只黑色抽绳包、5次主跳转）', () => {
  assert.equal(QUIZ_QUESTIONS.length, 6);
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

  for (const typeId of SHEEP_TYPE_ORDER) {
    const persona = SHEEP_PERSONAS[typeId];
    assert.ok(persona.name.length > 0);
    assert.ok(persona.fortuneTitle.length > 0);
    assert.ok(persona.vehicle.modelCode.length > 0);
    assert.ok(persona.vehicle.highlights.length >= 3);
  }
});

test('穷举全部 4,096 种 6 题答卷：4 种羊格严格精确各出现 1,024 次（零偏置）', () => {
  const distribution: Record<SheepTypeId, number> = {
    vibe: 0,
    explorer: 0,
    racer: 0,
    steady: 0,
  };

  let totalCombos = 0;
  for (const a0 of SHEEP_TYPE_ORDER) {
    for (const a1 of SHEEP_TYPE_ORDER) {
      for (const a2 of SHEEP_TYPE_ORDER) {
        for (const a3 of SHEEP_TYPE_ORDER) {
          for (const a4 of SHEEP_TYPE_ORDER) {
            for (const a5 of SHEEP_TYPE_ORDER) {
              const result = calculateSheepScore([a0, a1, a2, a3, a4, a5]);
              distribution[result.winner] += 1;
              totalCombos += 1;
            }
          }
        }
      }
    }
  }

  assert.equal(totalCombos, 4096);
  assert.deepEqual(distribution, {
    vibe: 1024,
    explorer: 1024,
    racer: 1024,
    steady: 1024,
  });
});

test('平局裁决遵循“压轴关键题优先”语义且结果维度分数合法', () => {
  // 3-3 平局：vibe 3票，explorer 3票，第6题选了 explorer -> explorer 胜出
  const tie33 = calculateSheepScore([
    'vibe',
    'vibe',
    'vibe',
    'explorer',
    'explorer',
    'explorer',
  ]);
  assert.equal(tie33.winner, 'explorer');
  assert.equal(tie33.isTieBroken, true);
  assert.equal(tie33.tieBreakerQuestionId, 6);

  // 2-2-1-1 平局：racer 2票、steady 2票，第6题选了 vibe（不在并列集合中），追溯到第5题选 steady -> steady 胜出
  const tie2211 = calculateSheepScore([
    'racer',
    'steady',
    'explorer',
    'racer',
    'steady',
    'vibe',
  ]);
  assert.equal(tie2211.winner, 'steady');
  assert.equal(tie2211.isTieBroken, true);
  assert.equal(tie2211.tieBreakerQuestionId, 5);

  for (const dim of tie2211.dimensions) {
    assert.ok(dim.score >= 65 && dim.score <= 99);
  }
  assert.ok(tie2211.matchPercentage >= 86 && tie2211.matchPercentage <= 99);
});
