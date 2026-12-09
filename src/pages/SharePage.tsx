import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Gift,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { CAMPAIGN_CONFIG, SHEEP_PERSONAS } from '../../shared/quizConfig.ts';
import type { CampaignStatusResponse, QuizScoreResult, SheepTypeId } from '../../shared/types.ts';
import { generateSharePosterDataUrl } from '../utils/posterGenerator.ts';

interface SharePageProps {
  sheepType: SheepTypeId;
  scoreResult: QuizScoreResult;
  nickname: string;
  campaignStatus: CampaignStatusResponse | null;
  onChangeNickname: (val: string) => void;
  onBackResult: () => void;
  onGoLead: () => void;
}

export const SharePage: React.FC<SharePageProps> = ({
  sheepType,
  scoreResult,
  nickname,
  campaignStatus,
  onChangeNickname,
  onBackResult,
  onGoLead,
}) => {
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [generating, setGenerating] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [downloadTip, setDownloadTip] = useState<string>('');

  const persona = SHEEP_PERSONAS[sheepType];
  const remaining = campaignStatus?.remainingQuota ?? CAMPAIGN_CONFIG.totalQuota;

  useEffect(() => {
    let active = true;
    setGenerating(true);
    const timer = window.setTimeout(async () => {
      try {
        const dataUrl = await generateSharePosterDataUrl({
          sheepType,
          scoreResult,
          nickname,
          remainingQuota: remaining,
        });
        if (active) {
          setPosterUrl(dataUrl);
          setGenerating(false);
        }
      } catch {
        if (active) {
          setGenerating(false);
        }
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [sheepType, scoreResult, nickname, remaining]);

  const handleCopyShareText = async () => {
    try {
      await navigator.clipboard.writeText(persona.shareCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadPoster = () => {
    if (!posterUrl) {
      return;
    }
    const link = document.createElement('a');
    link.href = posterUrl;
    link.download = `新大洲本田-2027羊格海报-${persona.name}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadTip('海报已开始保存，手机端也可直接长按下方图片保存转发朋友圈！');
    window.setTimeout(() => setDownloadTip(''), 3500);
  };

  return (
    <div className="page-body">
      <section className="card" style={{ marginBottom: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <span
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: 'var(--honda-red)',
              background: 'var(--honda-red-soft)',
              padding: '3px 10px',
              borderRadius: 999,
            }}
          >
            <Gift size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
            转发集赞 {CAMPAIGN_CONFIG.likesRequired} 个赢周边
          </span>
          <span style={{ fontSize: 12, fontWeight: 800, color: '#9c5a09' }}>
            限量余量 {remaining}/{CAMPAIGN_CONFIG.totalQuota} 只
          </span>
        </div>

        <h2 style={{ margin: '0 0 6px', fontSize: 19, fontWeight: 900 }}>
          专属朋友圈集赞海报已生成
        </h2>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, lineHeight: 1.55, color: 'var(--ink-muted)' }}>
          转发海报到微信朋友圈<strong>集满 {CAMPAIGN_CONFIG.likesRequired} 个赞</strong>，官方送
          <strong>{CAMPAIGN_CONFIG.prizeName}</strong>（限量 {CAMPAIGN_CONFIG.totalQuota} 只，先到先得）！
        </p>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="poster-nickname-input">
            <span>定制海报署名（选填，实时生效）</span>
          </label>
          <input
            id="poster-nickname-input"
            type="text"
            className="form-input"
            placeholder="输入你的昵称，如：阿明、追风少女..."
            maxLength={14}
            value={nickname}
            onChange={(e) => onChangeNickname(e.target.value)}
          />
        </div>
      </section>

      <section className="poster-preview-box">
        {generating || !posterUrl ? (
          <div style={{ padding: '72px 20px', color: 'var(--ink-muted)', fontSize: 13 }}>
            <Sparkles size={28} color="#E60012" style={{ marginBottom: 8 }} />
            <div>正在为您绘制高清 2027 羊格专属海报…</div>
          </div>
        ) : (
          <img src={posterUrl} alt={`${persona.name}专属分享海报`} />
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            marginTop: 12,
          }}
        >
          <button
            type="button"
            className="btn-dark"
            style={{ padding: '11px 10px', fontSize: 13 }}
            onClick={handleDownloadPoster}
            disabled={!posterUrl}
          >
            <Download size={15} />
            保存高清海报
          </button>

          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '11px 10px', fontSize: 13 }}
            onClick={handleCopyShareText}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? '已复制配文' : '复制朋友圈文案'}
          </button>
        </div>

        {downloadTip && (
          <div style={{ marginTop: 8, fontSize: 11.5, color: '#157347', fontWeight: 700 }}>
            {downloadTip}
          </div>
        )}

        <div className="copy-box" style={{ textAlign: 'left' }}>
          <strong style={{ color: '#9c5a09' }}>推荐朋友圈集赞配文：</strong>
          <br />
          {persona.shareCopy}
        </div>
      </section>

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          type="button"
          className="btn-primary"
          onClick={onGoLead}
          id="btn-go-lead"
        >
          去登记留资 · 锁定黑色抽绳包名额
          <ArrowRight size={18} />
        </button>

        <button
          type="button"
          className="btn-secondary"
          style={{ borderColor: '#dcc8b4', color: 'var(--ink-muted)' }}
          onClick={onBackResult}
        >
          <ArrowLeft size={15} />
          返回查看羊格与车型详情
        </button>
      </div>
    </div>
  );
};
