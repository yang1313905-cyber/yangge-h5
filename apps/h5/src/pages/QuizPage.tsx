import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { QUIZ_QUESTIONS } from '../../../../shared/quizConfig.ts';
import type { SheepTypeId } from '../../../../shared/types.ts';

interface QuizPageProps {
  stepIndex: number; // 1 ~ 6
  answers: (SheepTypeId | null)[];
  onSelectAnswer: (questionIndex: number, sheepType: SheepTypeId) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onFinishQuiz: () => void;
}

export const QuizPage: React.FC<QuizPageProps> = ({
  stepIndex,
  answers,
  onSelectAnswer,
  onPrevStep,
  onNextStep,
  onFinishQuiz,
}) => {
  const [transitionLock, setTransitionLock] = useState(false);
  const autoNextTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoNextTimerRef.current !== null) {
        window.clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
    };
  }, [stepIndex]);

  const safeIdx = Math.max(0, Math.min(QUIZ_QUESTIONS.length - 1, stepIndex - 1));
  const question = QUIZ_QUESTIONS[safeIdx];
  const selectedType = answers[safeIdx];
  const isLast = safeIdx === QUIZ_QUESTIONS.length - 1;
  const answeredCount = answers.filter(Boolean).length;
  const progressPercent = Math.round(((safeIdx + 1) / QUIZ_QUESTIONS.length) * 100);

  const cancelAutoNext = () => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setTransitionLock(false);
  };

  const handleOptionClick = (sheepType: SheepTypeId) => {
    if (transitionLock) {
      return;
    }
    onSelectAnswer(safeIdx, sheepType);

    if (!isLast) {
      setTransitionLock(true);
      autoNextTimerRef.current = window.setTimeout(() => {
        autoNextTimerRef.current = null;
        setTransitionLock(false);
        onNextStep();
      }, 210);
    }
  };

  return (
    <div className="page-body" key={`quiz-step-${question.id}`}>
      <div className="quiz-progress-box">
        <div className="quiz-progress-top">
          <span style={{ color: 'var(--honda-red)' }}>
            第 {question.id} / {QUIZ_QUESTIONS.length} 题
          </span>
          <span style={{ color: 'var(--ink-muted)' }}>已完成 {answeredCount}/6 题</span>
        </div>
        <div className="quiz-progress-track">
          <div className="quiz-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <article className="quiz-question-card">
        <span className="quiz-tag-pill">{question.tag}</span>
        <h2 className="quiz-q-title">{question.title}</h2>
        <p className="quiz-q-sub">{question.subtitle}</p>

        <div className="quiz-options">
          {question.options.map((opt) => {
            const isSelected = selectedType === opt.sheepType;
            return (
              <button
                key={opt.id}
                type="button"
                className={`quiz-option-btn ${isSelected ? 'selected' : ''}`}
                onClick={() => handleOptionClick(opt.sheepType)}
                data-option-id={opt.id}
                data-sheep-type={opt.sheepType}
              >
                <span className="option-letter">{opt.id}</span>
                <span className="option-content">
                  <span className="option-label">{opt.label}</span>
                  <span className="option-hint">{opt.traitHint}</span>
                </span>
                {isSelected && (
                  <CheckCircle2
                    size={20}
                    color="#E60012"
                    style={{ flexShrink: 0, marginTop: 4 }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="quiz-nav-row">
          <button
            type="button"
            className="btn-secondary"
            style={{ width: '38%', padding: '12px 10px' }}
            onClick={() => {
              cancelAutoNext();
              onPrevStep();
            }}
          >
            <ArrowLeft size={15} />
            {safeIdx === 0 ? '回首页' : '上一题'}
          </button>

          {!isLast ? (
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1, padding: '12px 16px', fontSize: 15 }}
              disabled={!selectedType}
              onClick={onNextStep}
            >
              下一题
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1, padding: '12px 16px', fontSize: 15 }}
              disabled={answeredCount < QUIZ_QUESTIONS.length}
              onClick={onFinishQuiz}
              id="btn-submit-quiz"
            >
              <Sparkles size={16} />
              揭晓我的 2027 羊格
            </button>
          )}
        </div>
      </article>

      <p
        style={{
          marginTop: 14,
          textAlign: 'center',
          fontSize: 11.5,
          color: 'var(--ink-muted)',
        }}
      >
        提示：选中选项自动丝滑跳转下一题，也可以随时点击「上一题」修改选择
      </p>
    </div>
  );
};
