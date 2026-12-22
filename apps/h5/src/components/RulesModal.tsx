import { ShieldCheck, X } from 'lucide-react';
import React from 'react';
import { CAMPAIGN_CONFIG, QUIZ_QUESTIONS } from '../../../../shared/quizConfig.ts';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) {
    return null;
  }

  return (
    <div className="modal-mask" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900 }}>
            活动规则与个人信息保护告知
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            style={{
              border: 'none',
              background: '#f5ece1',
              borderRadius: '999px',
              width: 30,
              height: 30,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ fontSize: 13, lineHeight: 1.65, color: '#454d60' }}>
          <p style={{ marginTop: 0 }}>
            <strong>一、活动参与方式</strong>
            <br />
            1. 参与新大洲本田 2027 丁未羊年「羊格」趣味测试，完成 {QUIZ_QUESTIONS.length} 道测试题即可生成您的专属羊格报告与推荐车型。
            <br />
            2. 保存专属羊格海报并转发至微信朋友圈，累计集满{' '}
            <strong style={{ color: '#E60012' }}>{CAMPAIGN_CONFIG.likesRequired} 个赞</strong>，同时完成活动页面留资登记。
          </p>

          <p>
            <strong>二、奖品发放说明</strong>
            <br />
            1. 官方周边奖品为<strong>{CAMPAIGN_CONFIG.prizeName}</strong>，活动总计限量{' '}
            <strong style={{ color: '#E60012' }}>{CAMPAIGN_CONFIG.totalQuota} 只</strong>
            ，按留资登记与官方核验顺序<strong>先到先得</strong>，发完即止。
            <br />
            2. 同一手机号仅限领取 1 份周边奖品；重复提交将更新登记意向并保留原领奖编号，不重复占用名额。
            <br />
            3. 完成集赞后，请关注「{CAMPAIGN_CONFIG.officialAccountName}」官方公众号并按领奖凭证指引回复登记编号与集赞截图进行核验。
          </p>

          <div
            style={{
              background: '#fff7ea',
              borderRadius: 14,
              padding: '10px 12px',
              border: '1px solid #f0d7b1',
              marginBottom: 14,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontWeight: 800,
                color: '#8f4c08',
                marginBottom: 4,
              }}
            >
              <ShieldCheck size={15} />
              三、个人信息保护与授权说明（版本 {CAMPAIGN_CONFIG.consentVersion}）
            </div>
            <div style={{ fontSize: 12, color: '#6b4d2a', lineHeight: 1.55 }}>
              您提交的姓名、手机号、所在城市、意向门店及意向车型信息，仅用于本次活动周边奖品发放核验、试驾品鉴预约联系及羊年限定车型资讯推送，数据保存至活动结束与发奖核验完成后 90 日内清理或匿名化处理。未经您同意不会向无关第三方共享。
            </div>
          </div>

          <button type="button" className="btn-primary" onClick={onClose}>
            我已知晓，继续参与
          </button>
        </div>
      </div>
    </div>
  );
};
