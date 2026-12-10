import { ArrowRight, Gift, Sparkles } from 'lucide-react';
import React from 'react';
import { CAMPAIGN_CONFIG, SHEEP_PERSONAS, SHEEP_TYPE_ORDER } from '../../../../shared/quizConfig.ts';
import type { CampaignStatusResponse } from '../../../../shared/types.ts';

interface HomePageProps {
  campaignStatus: CampaignStatusResponse | null;
  hasInProgressQuiz: boolean;
  onStartQuiz: () => void;
  onOpenArticleDemo: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  campaignStatus,
  hasInProgressQuiz,
  onStartQuiz,
  onOpenArticleDemo,
}) => {
  const remaining = campaignStatus?.remainingQuota ?? CAMPAIGN_CONFIG.totalQuota;
  const participants = Math.max(campaignStatus?.totalParticipants ?? 0, 1);

  return (
    <div className="page-body">
      <section className="hero-banner">
        <div className="hero-badge-row">
          <span className="hero-year-pill">
            <Sparkles size={12} />
            2027 丁未羊年限定互动
          </span>
          <span className="hero-quota-pill">
            周边余量 {remaining}/{CAMPAIGN_CONFIG.totalQuota}
          </span>
        </div>

        <h1 className="hero-title">
          羊年要到了，
          <br />
          测测你是<span>哪种羊</span>？
        </h1>
        <p className="hero-sub">
          6 道趣味 MBTI 风格「羊格」测试，融合 2027 新年开运签与本命座驾匹配，解锁你的羊年高光人格！
        </p>

        <div className="hero-visual-wrap">
          <img
            src="./images/sheep-hero.jpg"
            alt="新大洲本田2027羊格测试主视觉"
            fetchPriority="high"
          />
        </div>

        <div className="hero-float-tags">
          <div className="hero-stat-box">
            <span className="hero-stat-num">6 题</span>
            <span className="hero-stat-label">趣味运势测试</span>
          </div>
          <div className="hero-stat-box">
            <span className="hero-stat-num">4 大羊格</span>
            <span className="hero-stat-label">匹配本命车型</span>
          </div>
          <div className="hero-stat-box">
            <span className="hero-stat-num">{CAMPAIGN_CONFIG.likesRequired} 赞领包</span>
            <span className="hero-stat-label">限量 {CAMPAIGN_CONFIG.totalQuota} 只</span>
          </div>
        </div>
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 4,
          }}
        >
          <strong style={{ fontSize: 15 }}>四大 2027 羊格盲盒图鉴</strong>
          <span style={{ fontSize: 11, color: '#8a6b48', fontWeight: 700 }}>
            已有 {participants} 人次参与体验
          </span>
        </div>
        <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--ink-muted)' }}>
          每一种羊格都对应一款新大洲本田本命座驾与专属新年运势签：
        </p>

        <div className="sheep-preview-strip">
          {SHEEP_TYPE_ORDER.map((id) => {
            const p = SHEEP_PERSONAS[id];
            return (
              <div className="sheep-mini-card" key={id}>
                <img src={p.avatarUrl} alt={p.name} loading="lazy" decoding="async" />
                <span>{p.name}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="prize-teaser">
        <img
          src={CAMPAIGN_CONFIG.prizeImageUrl}
          alt={CAMPAIGN_CONFIG.prizeName}
          loading="lazy"
          decoding="async"
        />
        <div>
          <h4>
            <Gift size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            集赞 {CAMPAIGN_CONFIG.likesRequired} 个 · 官方送限量黑色抽绳包
          </h4>
          <p>
            完成测试生成专属海报转发朋友圈集满 {CAMPAIGN_CONFIG.likesRequired} 赞，留资核验即送周边（限量{' '}
            {CAMPAIGN_CONFIG.totalQuota} 只，先到先得）！
          </p>
        </div>
      </section>

      <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button type="button" className="btn-primary" onClick={onStartQuiz} id="btn-start-quiz">
          {hasInProgressQuiz ? '继续完成羊格测试' : '立即开始测羊格'}
          <ArrowRight size={18} />
        </button>

        <button type="button" className="btn-secondary" onClick={onOpenArticleDemo}>
          查看配套公众号推文引流页
        </button>
      </div>
    </div>
  );
};
