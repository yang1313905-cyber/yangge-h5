import { ArrowRight, ExternalLink, Gift, Sparkles } from 'lucide-react';
import React from 'react';
import { CAMPAIGN_CONFIG } from '../../../../shared/quizConfig.ts';

interface ArticlePageProps {
  onEnterH5: () => void;
}

export const ArticlePage: React.FC<ArticlePageProps> = ({ onEnterH5 }) => {
  return (
    <div className="page-body">
      <div
        style={{
          fontSize: 11.5,
          fontWeight: 700,
          color: '#7e5a2b',
          background: '#fff3d6',
          border: '1px solid #f2cf82',
          borderRadius: 12,
          padding: '8px 12px',
          marginBottom: 12,
        }}
      >
        模拟演示：官方公众号推文引流入口（点击推文内测试卡片即可跳转进入 H5 活动首页）
      </div>

      <article className="wechat-article">
        <h1 className="wechat-title">
          2027 羊年要到了！测测你是哪种“羊”？集赞 10 个官方送限量抽绳包！
        </h1>
        <div className="wechat-meta">
          <span className="wechat-account">{CAMPAIGN_CONFIG.officialAccountName}</span>
          <span>2026年12月</span>
          <span>上海</span>
        </div>

        <p style={{ fontSize: 14, lineHeight: 1.75, color: '#333', marginTop: 0 }}>
          跨年倒计时已经拉响，2027 丁未羊年近在眼前！有人说新一年想美美出片当街拍主角，有人想一路破风去看山海日出，也有人只想稳稳当当、把热爱与年货统统满载回家。
        </p>

        <p style={{ fontSize: 14, lineHeight: 1.75, color: '#333' }}>
          那么问题来了——<strong>如果用 MBTI 的方式打开 2027 羊年，你究竟属于哪一种「羊格」？</strong>
        </p>

        <div
          style={{
            borderRadius: 18,
            overflow: 'hidden',
            border: '1.5px solid rgba(230, 0, 18, 0.25)',
            background: 'linear-gradient(180deg, #fff5f5 0%, #fff9ef 100%)',
            margin: '16px 0',
          }}
        >
          <img
            src="./images/sheep-hero.jpg"
            alt="新大洲本田羊格测试推文封面"
            style={{ width: '100%', display: 'block', aspectRatio: '4 / 3', objectFit: 'cover' }}
          />
          <div style={{ padding: 14 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 11,
                fontWeight: 800,
                color: '#E60012',
                marginBottom: 4,
              }}
            >
              <Sparkles size={12} />
              新大洲本田 2027 羊年限定互动 H5
            </div>
            <div style={{ fontSize: 16, fontWeight: 900, marginBottom: 6 }}>
              6 道趣味运势题 · 测出你的本命羊格与座驾
            </div>
            <div style={{ fontSize: 12.5, color: '#5c6476', marginBottom: 12, lineHeight: 1.5 }}>
              测完不仅能抽 2027 新年上上签，转发专属海报到朋友圈集赞{' '}
              <strong>{CAMPAIGN_CONFIG.likesRequired} 个</strong>，官方限量赠送{' '}
              <strong>{CAMPAIGN_CONFIG.prizeName}</strong>（{CAMPAIGN_CONFIG.totalQuota} 只先到先得）！
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={onEnterH5}
              id="btn-article-to-h5"
            >
              点击进入「羊格」测试 H5
              <ArrowRight size={17} />
            </button>
          </div>
        </div>

        <div
          style={{
            background: '#f8f8f8',
            borderRadius: 12,
            padding: 12,
            fontSize: 12.5,
            lineHeight: 1.65,
            color: '#555',
          }}
        >
          <div style={{ fontWeight: 800, color: '#222', marginBottom: 4 }}>
            <Gift size={13} style={{ verticalAlign: '-2px', marginRight: 4, color: '#E60012' }} />
            活动参与速览
          </div>
          Step 1：点击上方卡片进入 H5，完成 6 道趣味测试题；
          <br />
          Step 2：解锁专属羊格报告、2027 新年运势签与新大洲本田匹配车型；
          <br />
          Step 3：生成海报转发朋友圈集赞 {CAMPAIGN_CONFIG.likesRequired} 个，留资登记锁定限量黑色抽绳包名额！
        </div>

        <div
          style={{
            marginTop: 16,
            paddingTop: 12,
            borderTop: '1px solid #eee',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 13,
          }}
        >
          <button
            type="button"
            onClick={onEnterH5}
            style={{
              border: 'none',
              background: 'none',
              color: '#576b95',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: 0,
            }}
          >
            阅读原文（直达 H5）
            <ExternalLink size={13} />
          </button>
          <span style={{ color: '#999', fontSize: 12 }}>赞 128 · 在看 64</span>
        </div>
      </article>
    </div>
  );
};
