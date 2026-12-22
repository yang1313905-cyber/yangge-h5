import { QUIZ_QUESTIONS, SHEEP_PERSONAS, SHEEP_TYPE_ORDER } from './quizConfig.ts';
import type { QuizScoreResult, SheepTypeId } from './types.ts';

/** 人格题主类型得 3 分、副类型得 1 分。愿望只在最高分并列时参与裁决。 */
export function calculateSheepScore(answers: readonly SheepTypeId[]): QuizScoreResult {
  if (answers.length !== QUIZ_QUESTIONS.length) {
    throw new Error(`需要完整回答 ${QUIZ_QUESTIONS.length} 道题`);
  }

  const counts: Record<SheepTypeId, number> = {
    vibe: 0,
    explorer: 0,
    racer: 0,
    steady: 0,
  };

  let wishLabel: string | undefined;
  for (const [index, question] of QUIZ_QUESTIONS.entries()) {
    // 每题内主类型唯一，同一主类型在不同题的副分归属可能不同。
    const option = question.options.find(item => item.sheepType === answers[index]);
    if (!option) {
      throw new Error(`第 ${question.id} 题的羊格选项无效`);
    }
    if (question.tieBreakOnly) {
      wishLabel = option.label;
      continue;
    }
    counts[option.sheepType] += 3;
    if (option.secondaryType) counts[option.secondaryType] += 1;
  }

  const maxScore = Math.max(...Object.values(counts));
  const tiedTypes = SHEEP_TYPE_ORDER.filter((id) => counts[id] === maxScore);

  let winner: SheepTypeId = tiedTypes[0];
  const isTieBroken = tiedTypes.length > 1;
  let tieBreakerQuestionId: number | null = null;

  if (isTieBroken) {
    // 优先用 Q5。愿望未命中并列者时，沿用从 Q4 向前找主类型的规则。
    for (let i = answers.length - 1; i >= 0; i -= 1) {
      const candidate = answers[i];
      if (tiedTypes.includes(candidate)) {
        winner = candidate;
        tieBreakerQuestionId = QUIZ_QUESTIONS[i].id;
        break;
      }
    }
  }

  const persona = SHEEP_PERSONAS[winner];
  const total = Object.values(counts).reduce((sum, points) => sum + points, 0);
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
    wishLabel,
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
