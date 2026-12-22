import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QUIZ_QUESTIONS } from '../../../shared/quizConfig.ts';
import { calculateSheepScore, isValidSheepType } from '../../../shared/scoring.ts';
import type {
  CampaignStatusResponse,
  JumpStageId,
  PublicLeadReceipt,
  SheepTypeId,
} from '../../../shared/types.ts';
import { fetchCampaignStatus, trackJumpEvent } from './api/h5Client.ts';
import { RulesModal } from './components/RulesModal.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LeadPage } from './pages/LeadPage.tsx';
import { QuizPage } from './pages/QuizPage.tsx';
import { ResultPage } from './pages/ResultPage.tsx';
import { SharePage } from './pages/SharePage.tsx';
import { SuccessPage } from './pages/SuccessPage.tsx';
import {
  emptyAnswers,
  getOrCreateSessionId,
  loadAnswers,
  loadJumpPath,
  loadLastReceipt,
  loadNickname,
  saveAnswers,
  saveJumpPath,
  saveLastReceipt,
} from './utils/storage.ts';

type ParsedRoute =
  | { stage: 'article'; raw: string }
  | { stage: 'home'; raw: string }
  | { stage: 'quiz'; step: number; raw: string }
  | { stage: 'result'; sheepType: SheepTypeId; raw: string }
  | { stage: 'share'; sheepType: SheepTypeId; raw: string }
  | { stage: 'lead'; sheepType: SheepTypeId | null; raw: string }
  | { stage: 'success'; leadNo: string; raw: string };

function parseHashRoute(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '').trim() || '/home';
  const normalized = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  const segments = normalized.split('/').filter(Boolean);
  const head = segments[0] ?? 'home';

  if (head === 'article') {
    return { stage: 'article', raw: '#/article' };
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
  const [nickname] = useState<string>(() => loadNickname());
  const [jumpPath, setJumpPath] = useState<string[]>(() => loadJumpPath());
  const [lastReceipt, setLastReceipt] = useState<PublicLeadReceipt | null>(() => loadLastReceipt());
  const [submitNotice, setSubmitNotice] = useState<string>('');
  const [campaignStatus, setCampaignStatus] = useState<CampaignStatusResponse | null>(null);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);

  const prevStageRef = useRef<string>('direct');
  const lastTrackedTokenRef = useRef<string>('');
  const jumpPathRef = useRef<string[]>(jumpPath);

  const navigate = useCallback((nextHash: string) => {
    if (window.location.hash === nextHash) {
      setRoute(parseHashRoute(nextHash));
    } else {
      window.location.hash = nextHash;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute(window.location.hash);
      window.scrollTo(0, 0);
      setRoute(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    void fetchCampaignStatus().then(setCampaignStatus);
  }, []);

  useEffect(() => {
    const token = route.stage === 'quiz' ? `quiz:${route.step}` : route.stage;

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

  const computedScore = useMemo(() => {
    if (completedAnswers.length === QUIZ_QUESTIONS.length) {
      return calculateSheepScore(completedAnswers);
    }
    return null;
  }, [completedAnswers]);

  // 只预热下一屏，不让首屏请求整张设计板或未命中的结果图。
  useEffect(() => {
    const step = route.stage === 'quiz' ? route.step : 0;
    if (route.stage === 'quiz' && step === QUIZ_QUESTIONS.length && computedScore) {
      new Image().src = './images/yangge/4k/' + computedScore.winner + '.png';
    } else if (step < QUIZ_QUESTIONS.length && ['home', 'article', 'quiz'].includes(route.stage)) {
      const next = `./images/yangge/4k/q${step + 1}`;
      for (const suffix of ['.webp', '-selected.webp']) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = next + suffix;
      }
    }
  }, [route, computedScore]);

  const handleSelectAnswer = (questionIndex: number, sheepType: SheepTypeId) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[questionIndex] = sheepType;
      saveAnswers(next);
      return next;
    });
  };

  const handleStartQuiz = () => {
    const firstUnanswered = answers.findIndex((a) => a === null);
    const targetStep = firstUnanswered === -1 ? 1 : firstUnanswered + 1;
    navigate(`#/quiz/${targetStep}`);
  };

  const handleContinue = () => {
    if (route.stage !== 'quiz' || !answers[route.step - 1]) return;
    if (route.step < QUIZ_QUESTIONS.length) navigate(`#/quiz/${route.step + 1}`);
    else if (computedScore) navigate(`#/result/${computedScore.winner}`);
    else handleStartQuiz();
  };

  const handleRetakeQuiz = () => {
    const cleared = emptyAnswers();
    saveAnswers(cleared);
    setAnswers(cleared);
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
    if (lastReceipt) {
      return lastReceipt.sheepType;
    }
    return 'vibe';
  }, [route, computedScore, lastReceipt]);

  const mainJumpStep = getMainStepIndex(route.stage);
  const totalRouteJumps = Math.max(0, jumpPath.length - 1);

  if (route.stage === 'home' || route.stage === 'article') {
    return <main className="art-stage"><HomePage onStartQuiz={handleStartQuiz} /></main>;
  }

  if (route.stage === 'quiz') {
    return (
      <main className="art-stage">
        <QuizPage
          key={route.step}
          stepIndex={route.step}
          selected={answers[route.step - 1]}
          onSelectAnswer={handleSelectAnswer}
          onContinue={handleContinue}
        />
      </main>
    );
  }

  if (route.stage === 'result' || route.stage === 'share') {
    const wishLabel = computedScore?.winner === route.sheepType ? computedScore.wishLabel : undefined;
    if (route.stage === 'share') {
      return (
        <main className="art-stage share-stage">
          <SharePage key={route.sheepType} sheepType={route.sheepType} wishLabel={wishLabel} />
        </main>
      );
    }
    return (
      <main className="art-stage">
        <ResultPage
          key={route.sheepType}
          sheepType={route.sheepType}
          wishLabel={wishLabel}
          onShare={() => navigate(`#/share/${route.sheepType}`)}
          onDirectLead={() => navigate(`#/lead/${route.sheepType}`)}
          onRetakeQuiz={handleRetakeQuiz}
        />
      </main>
    );
  }

  return (
    <>
      <main className="registration">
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
            onSubmitSuccess={(receipt, message, updatedStatus) => {
              setLastReceipt(receipt);
              saveLastReceipt(receipt);
              setSubmitNotice(message);
              setCampaignStatus(updatedStatus);
              navigate(`#/success/${receipt.leadNo}`);
            }}
          />
        )}

        {route.stage === 'success' && (
          <SuccessPage
            leadNo={route.leadNo}
            sessionId={sessionId}
            initialReceipt={lastReceipt}
            submitNotice={submitNotice}
            campaignStatus={campaignStatus}
            onGoShare={(type) => navigate(`#/share/${type}`)}
            onRetakeQuiz={handleRetakeQuiz}
          />
        )}
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </>
  );
};
