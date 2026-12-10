import {
  ArrowRight,
  Award,
  Check,
  Gift,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { CAMPAIGN_CONFIG, SHEEP_PERSONAS } from '../../../../shared/quizConfig.ts';
import type { CampaignStatusResponse, QuizScoreResult, SheepTypeId } from '../../../../shared/types.ts';
import { RadarBars } from '../components/RadarBars.tsx';

interface ResultPageProps {
  sheepType: SheepTypeId;
  scoreResult: QuizScoreResult;
  campaignStatus: CampaignStatusResponse | null;
  skipAnalyzing?: boolean;
  onGoSharePoster: () => void;
  onDirectLead: () => void;
  onRetakeQuiz: () => void;
}

export const ResultPage: React.FC<ResultPageProps> = ({
  sheepType,
  scoreResult,
  campaignStatus,
  skipAnalyzing,
  onGoSharePoster,
  onDirectLead,
  onRetakeQuiz,
}) => {
  const [analyzing, setAnalyzing] = useState(!skipAnalyzing);

  useEffect(() => {
    if (skipAnalyzing) {
      setAnalyzing(false);
      return;
    }
    setAnalyzing(true);
    const timer = window.setTimeout(() => setAnalyzing(false), 620);
    return () => window.clearTimeout(timer);
  }, [sheepType, skipAnalyzing]);

  const persona = SHEEP_PERSONAS[sheepType];
  const bestPartner = SHEEP_PERSONAS[persona.bestPartnerId];
  const remaining = campaignStatus?.remainingQuota ?? CAMPAIGN_CONFIG.totalQuota;

  if (analyzing) {
    return (
      <div className="page-body analyzing-screen">
        <div className="analyzing-orb">
          <Sparkles size={42} />
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: 21, fontWeight: 900 }}>
          正在解析你的 2027 本命羊格…
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
          正在抽取丁未羊年上上签 · 匹配新大洲本田专属座驾
        </p>
      </div>
    );
  }

  return (
    <div className="page-body">
      <section className="result-hero-card">
        <div className="result-top-grid">
          <img className="result-avatar" src={persona.avatarUrl} alt={persona.name} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <span className="mbti-pill" style={{ background: persona.themeColor }}>
              <Award size={12} />
              {persona.mbtiCode}
            </span>
            <h1 className="result-name">{persona.name}</h1>
            <p className="result-badge-sub">{persona.badgeTitle}</p>
            <div className="tag-row">
              {persona.shortTags.map((tag) => (
                <span
                  key={tag}
                  className="soft-tag"
                  style={{ background: persona.softBg, color: persona.themeColor }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p
          style={{
            margin: '14px 0 0',
            fontSize: 13.5,
            lineHeight: 1.65,
            color: '#343c50',
          }}
        >
          {persona.personalityDesc}
        </p>

        <div className="fortune-slip">
          <div className="fortune-slip-head">
            <span>🧧 2027 羊年运势 · {persona.fortuneTitle}</span>
          </div>
          <p style={{ fontWeight: 800, marginBottom: 4 }}>「{persona.fortunePoem}」</p>
          <p>{persona.fortuneDesc}</p>
        </div>

        <RadarBars dimensions={scoreResult.dimensions} accentColor={persona.themeColor} />

        <div
          style={{
            marginTop: 14,
            padding: '10px 12px',
            borderRadius: 14,
            background: '#faf4ea',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 12,
          }}
        >
          <Users size={16} color={persona.themeColor} style={{ flexShrink: 0 }} />
          <div>
            <strong>最佳羊年骑行拍档：{bestPartner.name}</strong>
            <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{persona.bestPartnerNote}</div>
          </div>
        </div>
      </section>

      <section className="vehicle-match-card">
        <div className="vehicle-head">
          <div>
            <span className="vehicle-edition">{persona.vehicle.editionTag}</span>
            <h2 className="vehicle-title">{persona.vehicle.modelName}</h2>
          </div>
          <div className="vehicle-match-badge">
            <strong>{scoreResult.matchPercentage}%</strong>
            <span>灵魂契合</span>
          </div>
        </div>

        <p className="vehicle-reason">{persona.vehicle.matchReason}</p>

        <ul className="vehicle-highlights">
          {persona.vehicle.highlights.map((item) => (
            <li key={item}>
              <Check size={15} color="#FFE08A" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="vehicle-note">
          * 车型亮点参考新大洲本田对应车系，2027 羊年限定版具体配置以官方最终定稿发布为准
        </div>
      </section>

      <section
        className="card"
        style={{
          marginTop: 14,
          background: 'linear-gradient(135deg, #fff5e2 0%, #fff0f1 100%)',
          borderColor: 'rgba(230, 0, 18, 0.22)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img
            src={CAMPAIGN_CONFIG.prizeImageUrl}
            alt={CAMPAIGN_CONFIG.prizeName}
            loading="lazy"
            style={{
              width: 64,
              height: 50,
              borderRadius: 10,
              objectFit: 'cover',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 900, color: '#b5000f' }}>
              <Gift size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              转发集赞 {CAMPAIGN_CONFIG.likesRequired} 个，送官方黑色抽绳包！
            </div>
            <div style={{ fontSize: 12, color: '#5c4b40', marginTop: 2 }}>
              限量 {CAMPAIGN_CONFIG.totalQuota} 只先到先得，当前剩余{' '}
              <strong style={{ color: '#E60012' }}>{remaining}</strong> 只名额
            </div>
          </div>
        </div>
      </section>

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          type="button"
          className="btn-primary"
          onClick={onGoSharePoster}
          id="btn-go-share"
        >
          <Share2 size={17} />
          生成朋友圈集赞海报 · 领限量抽绳包
          <ArrowRight size={17} />
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button type="button" className="btn-secondary" onClick={onDirectLead}>
            直接留资预约品鉴
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ borderColor: '#dcc8b4', color: 'var(--ink-muted)' }}
            onClick={onRetakeQuiz}
          >
            <RefreshCw size={14} />
            重新测试
          </button>
        </div>
      </div>
    </div>
  );
};
