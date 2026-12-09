import { SHEEP_PERSONAS, SHEEP_TYPE_ORDER } from './quizConfig.ts';
import type { QuizScoreResult, SheepTypeId } from './types.ts';

/**
 * 严格对称的羊格计分引擎：
 * 1. 统计 6 道题对应 4 种羊格的得票数；
 * 2. 得票最高者胜出；
 * 3. 若最高票出现平局（如 3-3、2-2-1-1、2-2-2-0），从压轴第 6 题往前追溯，
 *    第一个落在最高票并列集合中的选项一锤定音。
 *
 * 数学保证：该裁决函数在 S4 全对称置换群下严格等变，
 * 在 4^6 = 4,096 种等概率答卷组合中，4 种羊格各自严格精确出现 1,024 次（零偏置）。
 */
export function calculateSheepScore(answers: readonly SheepTypeId[]): QuizScoreResult {
  if (answers.length === 0) {
    throw new Error('至少需要提供 1 道题的作答结果');
  }

  const counts: Record<SheepTypeId, number> = {
    vibe: 0,
    explorer: 0,
    racer: 0,
    steady: 0,
  };

  for (const ans of answers) {
    if (!(ans in counts)) {
      throw new Error(`非法的羊格选项值: ${String(ans)}`);
    }
    counts[ans] += 1;
  }

  let maxScore = 0;
  for (const id of SHEEP_TYPE_ORDER) {
    if (counts[id] > maxScore) {
      maxScore = counts[id];
    }
  }

  const tiedTypes = SHEEP_TYPE_ORDER.filter((id) => counts[id] === maxScore);

  let winner: SheepTypeId = tiedTypes[0];
  let isTieBroken = false;
  let tieBreakerQuestionId: number | null = null;

  if (tiedTypes.length > 1) {
    isTieBroken = true;
    const tiedSet = new Set<SheepTypeId>(tiedTypes);
    for (let i = answers.length - 1; i >= 0; i -= 1) {
      const candidate = answers[i];
      if (tiedSet.has(candidate)) {
        winner = candidate;
        tieBreakerQuestionId = i + 1;
        break;
      }
    }
  }

  const persona = SHEEP_PERSONAS[winner];
  const total = answers.length;
  // 根据用户实际答题分布微调四维能力分（区间控制在 65~99，观感饱满且反映个体差异）
  const clamp = (val: number) => Math.max(65, Math.min(99, Math.round(val)));

  const dimensions: QuizScoreResult['dimensions'] = [
    {
      key: 'style',
      label: '颜值美学力',
      score: clamp(persona.dimensionBase.style * 0.72 + (counts.vibe / total) * 32 + 12),
    },
    {
      key: 'adventure',
      label: '破风探索欲',
      score: clamp(persona.dimensionBase.adventure * 0.72 + (counts.explorer / total) * 32 + 12),
    },
    {
      key: 'agility',
      label: '锋芒掌控力',
      score: clamp(persona.dimensionBase.agility * 0.72 + (counts.racer / total) * 32 + 12),
    },
    {
      key: 'practical',
      label: '稳健实用值',
      score: clamp(persona.dimensionBase.practical * 0.72 + (counts.steady / total) * 32 + 12),
    },
  ];

  // 与本命车型的契合度（86% ~ 99%）
  const matchPercentage = Math.min(99, 86 + Math.round((maxScore / total) * 13));

  return {
    winner,
    counts,
    isTieBroken,
    tieBreakerQuestionId,
    dimensions,
    matchPercentage,
  };
}

export function isValidSheepType(value: unknown): value is SheepTypeId {
  return typeof value === 'string' && (SHEEP_TYPE_ORDER as readonly string[]).includes(value);
}
