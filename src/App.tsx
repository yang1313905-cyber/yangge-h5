import {
  BarChart3,
  Check,
  FileText,
  Home,
  RotateCcw,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAIN_JUMP_FLOW, QUIZ_QUESTIONS } from '../shared/quizConfig.ts';
import { calculateSheepScore, isValidSheepType } from '../shared/scoring.ts';
import type {
  CampaignStatusResponse,
  JumpStageId,
  LeadRecord,
  QuizScoreResult,
  SheepTypeId,
} from '../shared/types.ts';
import { fetchCampaignStatus, trackJumpEvent } from './api/client.ts';
import { BrandHeader } from './components/BrandHeader.tsx';
import { RulesModal } from './components/RulesModal.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { ArticlePage } from './pages/ArticlePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LeadPage } from './pages/LeadPage.tsx';
import { QuizPage } from './pages/QuizPage.tsx';
import { ResultPage } from './pages/ResultPage.tsx';
import { SharePage } from './pages/SharePage.tsx';
import { SuccessPage } from './pages/SuccessPage.tsx';
import {
  clearQuizProgress,
  getOrCreateSessionId,
  loadAnswers,
  loadJumpPath,
  loadLastLead,
  loadNickname,
  saveAnswers,
  saveJumpPath,
  saveLastLead,
  saveNickname,
} from './utils/storage.ts';

type ParsedRoute =
  | { stage: 'article'; raw: string }
  | { stage: 'home'; raw: string }
  | { stage: 'quiz'; step: number; raw: string }
  | { stage: 'result'; sheepType: SheepTypeId; raw: string }
  | { stage: 'share'; sheepType: SheepTypeId; raw: string }
  | { stage: 'lead'; sheepType: SheepTypeId | null; raw: string }
  | { stage: 'success'; leadNo: string; raw: string }
  | { stage: 'admin'; raw: string };

function parseHashRoute(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '').trim() || '/home';
  const normalized = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  const segments = normalized.split('/').filter(Boolean);
  const head = segments[0] ?? 'home';

  if (head === 'article') {
    return { stage: 'article', raw: '#/article' };
  }
  if (head === 'admin') {
    return { stage: 'admin', raw: '#/admin' };
  }
  if (head === 'quiz') {
    const parsedStep = Number.parseInt(segments[1] ?? '1', 10);
    const step = Number.isFinite(parsedStep)
      ? Math.max(1, Math.min(QUIZ_QUESTIONS.length, parsedStep))
      : 1;
    return { stage: 'quiz', step, raw: `#/quiz/${step}` };
  }
  if (head === 'result') {
    const t = isValidSheepType(segments[1]) ? segments[1] : 'vibe';
    return { stage: 'result', sheepType: t, raw: `#/result/${t}` };
  }
  if (head === 'share') {
    const t = isValidSheepType(segments[1]) ? segments[1] : 'vibe';
    return { stage: 'share', sheepType: t, raw: `#/share/${t}` };
  }
  if (head === 'lead') {
    const t = isValidSheepType(segments[1]) ? segments[1] : null;
    return { stage: 'lead', sheepType: t, raw: t ? `#/lead/${t}` : '#/lead' };
  }
  if (head === 'success' && segments[1]) {
    return { stage: 'success', leadNo: segments[1], raw: `#/success/${segments[1]}` };
  }
  return { stage: 'home', raw: '#/home' };
}

function getMainStepIndex(stage: JumpStageId): number {
  switch (stage) {
    case 'home':
      return 0;
    case 'quiz':
      return 1;
    case 'result':
      return 2;
    case 'share':
      return 3;
    case 'lead':
      return 4;
    case 'success':
      return 5;
    default:
      return 0;
  }
}

export const App: React.FC = () => {
  const [sessionId] = useState<string>(() => getOrCreateSessionId());
  const [route, setRoute] = useState<ParsedRoute>(() => {
    if (!window.location.hash) {
      window.location.hash = '#/home';
    }
    return parseHashRoute(window.location.hash);
  });
  const [answers, setAnswers] = useState<(SheepTypeId | null)[]>(() => loadAnswers());
  const [nickname, setNickname] = useState<string>(() => loadNickname());
  const [jumpPath, setJumpPath] = useState<string[]>(() => loadJumpPath());
  const [lastLead, setLastLead] = useState<LeadRecord | null>(() => loadLastLead());
  const [submitNotice, setSubmitNotice] = useState<string>('');
  const [campaignStatus, setCampaignStatus] = useState<CampaignStatusResponse | null>(null);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [skipResultAnim, setSkipResultAnim] = useState<boolean>(false);

  const prevStageRef = useRef<string>('direct');
  const lastTrackedTokenRef = useRef<string>('');
  const jumpPathRef = useRef<string[]>(jumpPath);

  const navigate = useCallback((nextHash: string, options?: { skipAnim?: boolean }) => {
    if (options?.skipAnim !== undefined) {
      setSkipResultAnim(options.skipAnim);
    }
    if (window.location.hash === nextHash) {
      setRoute(parseHashRoute(nextHash));
    } else {
      window.location.hash = nextHash;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    void fetchCampaignStatus().then(setCampaignStatus);
  }, []);

  // 记录每一次路由跳转并异步上报后端漏斗统计（StrictMode 免疫，绝不重复上报）
  useEffect(() => {
    const token =
      route.stage === 'quiz' ? `quiz:${route.step}` : route.stage;

    if (lastTrackedTokenRef.current === token) {
      return;
    }
    lastTrackedTokenRef.current = token;

    const currentPath = jumpPathRef.current;
    const next =
      currentPath[currentPath.length - 1] === token
        ? currentPath
        : [...currentPath, token].slice(-30);

    jumpPathRef.current = next;
    setJumpPath(next);
    saveJumpPath(next);

    const jumpIndex = Math.max(0, next.length - 1);
    void trackJumpEvent({
      sessionId,
      fromStage: prevStageRef.current,
      toStage: route.stage,
      route: route.raw,
      jumpIndex,
    });
    prevStageRef.current = route.stage;
  }, [route, sessionId]);

  const completedAnswers = useMemo<SheepTypeId[]>(() => {
    return answers.filter((item): item is SheepTypeId => item !== null);
  }, [answers]);

  const computedScore = useMemo<QuizScoreResult | null>(() => {
    if (completedAnswers.length === QUIZ_QUESTIONS.length) {
      return calculateSheepScore(completedAnswers);
    }
    return null;
  }, [completedAnswers]);

  const getScoreForSheepType = useCallback(
    (targetType: SheepTypeId): QuizScoreResult => {
      if (computedScore && computedScore.winner === targetType) {
        return computedScore;
      }
      return calculateSheepScore([
        targetType,
        targetType,
        targetType,
        targetType,
        targetType,
        targetType,
      ]);
    },
    [computedScore],
  );

  const handleSelectAnswer = (questionIndex: number, sheepType: SheepTypeId) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[questionIndex] = sheepType;
      saveAnswers(next);
      return next;
    });
  };

  const handleChangeNickname = (val: string) => {
    setNickname(val);
    saveNickname(val);
  };

  const handleStartQuiz = () => {
    const firstUnanswered = answers.findIndex((a) => a === null);
    const targetStep = firstUnanswered === -1 ? 1 : firstUnanswered + 1;
    navigate(`#/quiz/${targetStep}`);
  };

  const handleFinishQuiz = () => {
    const finalAnswers = answers.filter((a): a is SheepTypeId => a !== null);
    if (finalAnswers.length < QUIZ_QUESTIONS.length) {
      return;
    }
    const result = calculateSheepScore(finalAnswers);
    navigate(`#/result/${result.winner}`, { skipAnim: false });
  };

  const handleRetakeQuiz = () => {
    clearQuizProgress();
    setAnswers([null, null, null, null, null, null]);
    jumpPathRef.current = [];
    setJumpPath([]);
    saveJumpPath([]);
    prevStageRef.current = 'direct';
    lastTrackedTokenRef.current = '';
    navigate('#/home');
  };

  const activeSheepType: SheepTypeId = useMemo(() => {
    if (route.stage === 'result' || route.stage === 'share') {
      return route.sheepType;
    }
    if (route.stage === 'lead' && route.sheepType) {
      return route.sheepType;
    }
    if (computedScore) {
      return computedScore.winner;
    }
    if (lastLead) {
      return lastLead.sheepType;
    }
    return 'vibe';
  }, [route, computedScore, lastLead]);

  const mainJumpStep = getMainStepIndex(route.stage);
  const totalRouteJumps = Math.max(0, jumpPath.length - 1);
  const isAdmin = route.stage === 'admin';
  const isArticle = route.stage === 'article';

  return (
    <div className="stage-shell">
      <main className={`phone-frame ${isAdmin ? 'admin-wide' : ''}`}>
        <BrandHeader
          mainJumpStep={mainJumpStep}
          isAdminOrArticle={isAdmin || isArticle}
          onLogoClick={() => navigate('#/home')}
          onOpenRules={() => setRulesOpen(true)}
        />

        {route.stage === 'article' && (
          <ArticlePage onEnterH5={() => navigate('#/home')} />
        )}

        {route.stage === 'home' && (
          <HomePage
            campaignStatus={campaignStatus}
            hasInProgressQuiz={completedAnswers.length > 0 && completedAnswers.length < QUIZ_QUESTIONS.length}
            onStartQuiz={handleStartQuiz}
            onOpenArticleDemo={() => navigate('#/article')}
          />
        )}

        {route.stage === 'quiz' && (
          <QuizPage
            stepIndex={route.step}
            answers={answers}
            onSelectAnswer={handleSelectAnswer}
            onPrevStep={() => {
              if (route.step <= 1) {
                navigate('#/home');
              } else {
                navigate(`#/quiz/${route.step - 1}`);
              }
            }}
            onNextStep={() => {
              if (route.step < QUIZ_QUESTIONS.length) {
                navigate(`#/quiz/${route.step + 1}`);
              }
            }}
            onFinishQuiz={handleFinishQuiz}
          />
        )}

        {route.stage === 'result' && (
          <ResultPage
            sheepType={route.sheepType}
            scoreResult={getScoreForSheepType(route.sheepType)}
            campaignStatus={campaignStatus}
            skipAnalyzing={skipResultAnim}
            onGoSharePoster={() => navigate(`#/share/${route.sheepType}`)}
            onDirectLead={() => navigate(`#/lead/${route.sheepType}`)}
            onRetakeQuiz={handleRetakeQuiz}
          />
        )}

        {route.stage === 'share' && (
          <SharePage
            sheepType={route.sheepType}
            scoreResult={getScoreForSheepType(route.sheepType)}
            nickname={nickname}
            campaignStatus={campaignStatus}
            onChangeNickname={handleChangeNickname}
            onBackResult={() => navigate(`#/result/${route.sheepType}`, { skipAnim: true })}
            onGoLead={() => navigate(`#/lead/${route.sheepType}`)}
          />
        )}

        {route.stage === 'lead' && (
          <LeadPage
            sessionId={sessionId}
            sheepType={activeSheepType}
            answers={completedAnswers}
            nickname={nickname}
            jumpCount={Math.max(totalRouteJumps, mainJumpStep)}
            jumpPath={jumpPath}
            campaignStatus={campaignStatus}
            onOpenRules={() => setRulesOpen(true)}
            onBackShare={() => navigate(`#/share/${activeSheepType}`)}
            onSubmitSuccess={(lead, message, updatedStatus) => {
              setLastLead(lead);
              saveLastLead(lead);
              setSubmitNotice(message);
              setCampaignStatus(updatedStatus);
              navigate(`#/success/${lead.leadNo}`);
            }}
          />
        )}

        {route.stage === 'success' && (
          <SuccessPage
            leadNo={route.leadNo}
            initialLead={lastLead}
            submitNotice={submitNotice}
            campaignStatus={campaignStatus}
            onGoShare={(type) => navigate(`#/share/${type}`)}
            onRetakeQuiz={handleRetakeQuiz}
            onOpenAdmin={() => navigate('#/admin')}
          />
        )}

        {route.stage === 'admin' && (
          <AdminPage onBackHome={() => navigate('#/home')} />
        )}

        {!isAdmin && (
          <footer className="mobile-demo-footer">
            <span style={{ color: 'var(--ink-muted)', fontWeight: 700 }}>
              新大洲本田 · 羊格H5
            </span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="icon-pill-btn"
                onClick={() => navigate('#/article')}
              >
                推文入口
              </button>
              <button
                type="button"
                className="icon-pill-btn"
                onClick={() => navigate('#/admin')}
              >
                留资后台
              </button>
            </div>
          </footer>
        )}
      </main>

      {!isAdmin && (
        <aside className="desktop-sidebar" aria-label="全链路演示控制台">
          <div className="side-card">
            <h3 className="side-title">
              <span>5 次核心跳转全链路进度</span>
              <span className="side-pill">{mainJumpStep} / 5 跳</span>
            </h3>

            <div className="flow-steps-list">
              {MAIN_JUMP_FLOW.map((item) => {
                const isActive = route.stage === item.id;
                const isDone = !isArticle && mainJumpStep > item.step;
                return (
                  <div
                    key={item.id}
                    className={`flow-step-item ${isActive ? 'active' : isDone ? 'done' : ''}`}
                  >
                    <span className="flow-step-dot">
                      {isDone ? <Check size={12} /> : item.step}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div>{item.label}</div>
                      <div style={{ fontSize: 10.5, opacity: 0.72 }}>
                        {item.step === 0 ? '起点页面' : `第 ${item.step} 次页面跳转`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 12,
                padding: '9px 11px',
                borderRadius: 12,
                background: '#fff7ea',
                fontSize: 12,
                color: '#7a4b16',
                lineHeight: 1.5,
              }}
            >
              <div>
                <strong>累计路由跳转：</strong>
                {totalRouteJumps} 次（含 6 题切题跳转）
              </div>
              <div>
                <strong>当前路由：</strong>
                <code>{route.raw}</code>
              </div>
            </div>
          </div>

          <div className="side-card">
            <h3 className="side-title">
              <span>会议演示 & 验收快捷入口</span>
            </h3>
            <div className="side-actions">
              <button
                type="button"
                className="side-btn"
                onClick={() => navigate('#/article')}
              >
                <FileText size={14} />
                公众号推文页
              </button>
              <button
                type="button"
                className="side-btn"
                onClick={() => navigate('#/home')}
              >
                <Home size={14} />
                H5 封面首页
              </button>
              <button
                type="button"
                className="side-btn"
                onClick={() => navigate('#/admin')}
              >
                <BarChart3 size={14} />
                留资&漏斗后台
              </button>
              <button
                type="button"
                className="side-btn"
                onClick={handleRetakeQuiz}
              >
                <RotateCcw size={14} />
                重置全部进度
              </button>
            </div>
          </div>
        </aside>
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
};
