import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  RefreshCw,
  Share2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { CAMPAIGN_CONFIG, SHEEP_PERSONAS } from '../../shared/quizConfig.ts';
import type { CampaignStatusResponse, LeadRecord } from '../../shared/types.ts';
import { fetchLeadByNo } from '../api/client.ts';

interface SuccessPageProps {
  leadNo: string;
  initialLead: LeadRecord | null;
  submitNotice: string;
  campaignStatus: CampaignStatusResponse | null;
  onGoShare: (sheepType: LeadRecord['sheepType']) => void;
  onRetakeQuiz: () => void;
  onOpenAdmin: () => void;
}

export const SuccessPage: React.FC<SuccessPageProps> = ({
  leadNo,
  initialLead,
  submitNotice,
  campaignStatus,
  onGoShare,
  onRetakeQuiz,
  onOpenAdmin,
}) => {
  const [lead, setLead] = useState<LeadRecord | null>(
    initialLead && initialLead.leadNo === leadNo ? initialLead : null,
  );
  const [loading, setLoading] = useState(!lead);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedWechat, setCopiedWechat] = useState(false);

  useEffect(() => {
    if (initialLead && initialLead.leadNo === leadNo) {
      setLead(initialLead);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchLeadByNo(leadNo)
      .then((found) => {
        if (active) {
          setLead(found);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [leadNo, initialLead]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(leadNo);
    } catch {
      // ignore
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(CAMPAIGN_CONFIG.officialAccountName);
    } catch {
      // ignore
    }
    setCopiedWechat(true);
    window.setTimeout(() => setCopiedWechat(false), 2000);
  };

  if (loading) {
    return (
      <div className="page-body analyzing-screen">
        <div style={{ fontSize: 14, color: 'var(--ink-muted)' }}>正在加载专属领奖凭证…</div>
      </div>
    );
  }

  const persona = lead ? SHEEP_PERSONAS[lead.sheepType] : SHEEP_PERSONAS.vibe;
  const remaining = campaignStatus?.remainingQuota ?? CAMPAIGN_CONFIG.totalQuota;

  return (
    <div className="page-body">
      <section className="voucher-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={24} color="#FFE28C" />
          <div>
            <div style={{ fontSize: 18, fontWeight: 900 }}>留资登记成功 · 全链路已完成</div>
            <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>
              {submitNotice || '已为您生成官方活动登记编号，请妥善保存'}
            </div>
          </div>
        </div>

        <div className="voucher-code-box">
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.85)', marginBottom: 4 }}>
            2027 新大洲本田羊格测试专属核销编号
          </div>
          <div className="voucher-code" id="voucher-lead-no">
            {lead?.leadNo ?? leadNo}
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            style={{
              marginTop: 8,
              border: '1px solid rgba(255,226,140,0.65)',
              background: 'rgba(255,255,255,0.14)',
              color: '#fff',
              borderRadius: 999,
              padding: '5px 14px',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            {copiedCode ? <Check size={13} /> : <Copy size={13} />}
            {copiedCode ? '已复制登记编号' : '一键复制编号'}
          </button>
        </div>

        {lead && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              fontSize: 12,
              background: 'rgba(0, 0, 0, 0.16)',
              borderRadius: 14,
              padding: '10px 12px',
            }}
          >
            <div>
              <span style={{ opacity: 0.75 }}>登记人：</span>
              <strong>{lead.name}</strong>
            </div>
            <div>
              <span style={{ opacity: 0.75 }}>手机号：</span>
              <strong>{lead.phoneMasked}</strong>
            </div>
            <div>
              <span style={{ opacity: 0.75 }}>专属羊格：</span>
              <strong>{lead.sheepName}</strong>
            </div>
            <div>
              <span style={{ opacity: 0.75 }}>意向车型：</span>
              <strong>{lead.vehicleModel.replace('新大洲本田 ', '')}</strong>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <span style={{ opacity: 0.75 }}>意向门店：</span>
              <strong>
                {lead.city} · {lead.dealer}
              </strong>
            </div>
          </div>
        )}
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <img
            src={CAMPAIGN_CONFIG.prizeImageUrl}
            alt={CAMPAIGN_CONFIG.prizeName}
            style={{ width: 84, height: 66, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
          />
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 11,
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: 999,
                background: lead?.prizeReserved ? '#e8f7ee' : '#fff4e0',
                color: lead?.prizeReserved ? '#157347' : '#9c5a09',
                marginBottom: 4,
              }}
            >
              <Gift size={12} />
              {lead?.prizeReserved ? '已锁定限量周边核验名额' : '已登记意向 · 实时余量 ' + remaining + ' 只'}
            </div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 900 }}>
              朋友圈集赞 {CAMPAIGN_CONFIG.likesRequired} 个领{CAMPAIGN_CONFIG.prizeName}
            </h3>
            <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
              限量 {CAMPAIGN_CONFIG.totalQuota} 只 · 先到先得 · 剩余 {remaining} 只
            </div>
          </div>
        </div>

        <ol
          style={{
            margin: '0 0 14px',
            paddingLeft: 18,
            fontSize: 12.5,
            lineHeight: 1.7,
            color: '#424a5e',
          }}
        >
          <li>
            将您的<strong>专属羊格海报</strong>转发至微信朋友圈，邀请好友集满{' '}
            <strong style={{ color: '#E60012' }}>{CAMPAIGN_CONFIG.likesRequired} 个赞</strong>。
          </li>
          <li>
            长按下方二维码或搜索关注官方公众号「<strong>{CAMPAIGN_CONFIG.officialAccountName}</strong>」。
          </li>
          <li>
            向公众号后台发送关键词：<strong>「羊格领奖 + {lead?.leadNo ?? leadNo} + 集赞截图」</strong>
            ，客服核验后即刻安排寄送黑色抽绳包！
          </li>
        </ol>

        <div
          style={{
            background: '#fff8ef',
            border: '1px solid var(--line)',
            borderRadius: 16,
            padding: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <svg
            width="86"
            height="86"
            viewBox="0 0 86 86"
            aria-label="官方公众号二维码示意"
            style={{
              background: '#fff',
              borderRadius: 10,
              padding: 6,
              border: '1px solid #ead8c3',
              flexShrink: 0,
            }}
          >
            <rect x="4" y="4" width="22" height="22" rx="3" fill="#1B2234" />
            <rect x="8" y="8" width="14" height="14" rx="2" fill="#FFF" />
            <rect x="11" y="11" width="8" height="8" rx="1" fill="#E60012" />
            <rect x="60" y="4" width="22" height="22" rx="3" fill="#1B2234" />
            <rect x="64" y="8" width="14" height="14" rx="2" fill="#FFF" />
            <rect x="67" y="11" width="8" height="8" rx="1" fill="#E60012" />
            <rect x="4" y="60" width="22" height="22" rx="3" fill="#1B2234" />
            <rect x="8" y="64" width="14" height="14" rx="2" fill="#FFF" />
            <rect x="11" y="67" width="8" height="8" rx="1" fill="#E60012" />
            <rect x="34" y="8" width="6" height="6" fill="#1B2234" />
            <rect x="44" y="8" width="6" height="14" fill="#1B2234" />
            <rect x="34" y="20" width="6" height="16" fill="#1B2234" />
            <rect x="44" y="28" width="14" height="6" fill="#1B2234" />
            <rect x="10" y="36" width="14" height="6" fill="#1B2234" />
            <rect x="28" y="42" width="10" height="10" fill="#E60012" />
            <rect x="44" y="40" width="18" height="6" fill="#1B2234" />
            <rect x="68" y="34" width="10" height="16" fill="#1B2234" />
            <rect x="34" y="58" width="12" height="8" fill="#1B2234" />
            <rect x="52" y="54" width="8" height="16" fill="#1B2234" />
            <rect x="66" y="58" width="14" height="10" fill="#1B2234" />
            <rect x="34" y="72" width="16" height="8" fill="#1B2234" />
            <rect x="58" y="74" width="20" height="6" fill="#1B2234" />
          </svg>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 900 }}>
              关注「{CAMPAIGN_CONFIG.officialAccountName}」公众号
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', margin: '4px 0 8px' }}>
              回复集赞截图与核销码兑奖，解锁更多羊年限定福利
            </div>
            <button
              type="button"
              className="icon-pill-btn"
              onClick={handleCopyAccount}
              style={{ color: 'var(--honda-red)', borderColor: 'rgba(230,0,18,0.3)' }}
            >
              {copiedWechat ? <Check size={12} /> : <Copy size={12} />}
              {copiedWechat ? '已复制公众号名' : '复制公众号名称'}
            </button>
          </div>
        </div>
      </section>

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          type="button"
          className="btn-primary"
          onClick={() => onGoShare(persona.id)}
        >
          <Share2 size={16} />
          返回保存 / 分享朋友圈集赞海报
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button type="button" className="btn-secondary" onClick={onRetakeQuiz}>
            <RefreshCw size={14} />
            再测一次羊格
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ borderColor: '#25314d', color: '#25314d' }}
            onClick={onOpenAdmin}
          >
            <BarChart3 size={14} />
            验收留资后台
          </button>
        </div>
      </div>
    </div>
  );
};
