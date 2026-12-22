import {
  ArrowLeft,
  CheckSquare,
  Gift,
  ImagePlus,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  CAMPAIGN_CONFIG,
  CITY_DEALER_LIST,
  SHEEP_PERSONAS,
  VEHICLE_MODEL_OPTIONS,
} from '../../../../shared/quizConfig.ts';
import type {
  CampaignStatusResponse,
  LeadIntent,
  PublicLeadReceipt,
  SheepTypeId,
} from '../../../../shared/types.ts';
import { submitLead } from '../api/h5Client.ts';

interface LeadPageProps {
  sessionId: string;
  sheepType: SheepTypeId;
  answers: SheepTypeId[];
  nickname: string;
  jumpCount: number;
  jumpPath: string[];
  campaignStatus: CampaignStatusResponse | null;
  onOpenRules: () => void;
  onBackShare: () => void;
  onSubmitSuccess: (
    receipt: PublicLeadReceipt,
    message: string,
    updatedStatus: CampaignStatusResponse,
  ) => void;
}

const INTENT_OPTIONS: { id: LeadIntent; title: string; desc: string }[] = [
  {
    id: 'prize_claim',
    title: '参与朋友圈集赞 10 个领黑色抽绳包',
    desc: '优先锁定官方限量 100 只核验资格（先到先得）',
  },
  {
    id: 'test_ride',
    title: '预约新大洲本田线下门店试驾品鉴',
    desc: '安排就近授权门店专人对接，免排队体验实车',
  },
  {
    id: 'limited_edition_notify',
    title: '接收 2027 羊年限定版首发与福利通知',
    desc: '第一时间获取羊限配色、发售政策与车友活动信息',
  },
];

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('无法压缩图片'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('图片解析失败，请重新选择 JPG/PNG 图片'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.readAsDataURL(file);
  });
}

export const LeadPage: React.FC<LeadPageProps> = ({
  sessionId,
  sheepType,
  answers,
  nickname,
  jumpCount,
  jumpPath,
  campaignStatus,
  onOpenRules,
  onBackShare,
  onSubmitSuccess,
}) => {
  const persona = SHEEP_PERSONAS[sheepType];
  const remaining = campaignStatus?.remainingQuota ?? CAMPAIGN_CONFIG.totalQuota;

  const [name, setName] = useState(nickname.trim());
  const [phone, setPhone] = useState('');
  const [selectedCityIdx, setSelectedCityIdx] = useState(0);
  const [dealer, setDealer] = useState(CITY_DEALER_LIST[0].dealers[0]);
  const [vehicleModel, setVehicleModel] = useState(persona.vehicle.modelName);
  const [intents, setIntents] = useState<LeadIntent[]>(['prize_claim', 'test_ride']);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  // 遵循个人信息保护法：由用户主动勾选同意，禁止默认勾选
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const currentCityEntry = useMemo(
    () => CITY_DEALER_LIST[selectedCityIdx] ?? CITY_DEALER_LIST[0],
    [selectedCityIdx],
  );

  const handleCityChange = (idx: number) => {
    setSelectedCityIdx(idx);
    const nextEntry = CITY_DEALER_LIST[idx] ?? CITY_DEALER_LIST[0];
    setDealer(nextEntry.dealers[0]);
  };

  const toggleIntent = (intentId: LeadIntent) => {
    setIntents((prev) =>
      prev.includes(intentId) ? prev.filter((item) => item !== intentId) : [...prev, intentId],
    );
  };

  const handleScreenshotPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      setErrorMsg('请上传 JPG / PNG / WebP 格式的朋友圈集赞截图');
      return;
    }
    try {
      setErrorMsg('');
      const compressed = await compressImageToDataUrl(file);
      setScreenshotDataUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '图片处理失败');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = name.trim();
    const cleanPhone = phone.replace(/\s+/g, '');

    if (!trimmedName) {
      setErrorMsg('请填写您的姓名或称呼');
      return;
    }
    if (!/^1[3-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg('请输入正确的 11 位中国大陆手机号');
      return;
    }
    if (intents.length === 0) {
      setErrorMsg('请至少选择一项参与目的');
      return;
    }
    if (!consentAccepted) {
      setErrorMsg('请先阅读并主动勾选同意《活动规则与个人信息保护告知》');
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitLead({
        sessionId,
        name: trimmedName,
        phone: cleanPhone,
        province: currentCityEntry.province,
        city: currentCityEntry.city,
        dealer,
        sheepType,
        vehicleModel,
        intents,
        answers,
        jumpCount: jumpCount + 1,
        jumpPath: [...jumpPath, 'success'],
        shareScreenshotDataUrl: screenshotDataUrl,
        nickname,
        campaignVersion: CAMPAIGN_CONFIG.campaignVersion,
        consentVersion: CAMPAIGN_CONFIG.consentVersion,
        consentAccepted: true,
      });

      onSubmitSuccess(response.lead, response.message, response.campaignStatus);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-body">
      <section
        className="card"
        style={{
          background: 'linear-gradient(135deg, #1b2234 0%, #2b3550 100%)',
          color: '#fff',
          marginBottom: 14,
          padding: 15,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img
            src={`./images/yangge/4k/${sheepType}.png`}
            alt={persona.name}
            style={{ width: 58, height: 58, objectFit: 'cover', objectPosition: 'top' }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: '#ffe08a', fontWeight: 800 }}>
              你的羊格匹配档案 · 留资领周边 / 预约品鉴
            </div>
            <div style={{ fontSize: 16, fontWeight: 900, marginTop: 2 }}>
              {persona.name} × {persona.vehicle.modelCode}
            </div>
            <div style={{ fontSize: 11.5, color: '#d0daf0', marginTop: 3 }}>
              <Gift size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              限量黑色抽绳包余量：
              <strong style={{ color: '#ffe08a' }}>
                {remaining} / {CAMPAIGN_CONFIG.totalQuota} 只
              </strong>
            </div>
          </div>
        </div>
      </section>

      <form className="card" onSubmit={handleSubmit} noValidate>
        <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 900 }}>
          登记留资信息
        </h2>
        <p style={{ margin: '0 0 14px', fontSize: 12, color: 'var(--ink-muted)' }}>
          填写后立即生成专属领奖登记编号，锁定集赞领包资格与门店试驾礼遇
        </p>

        {errorMsg && (
          <div className="error-banner" role="alert" id="lead-error-banner">
            {errorMsg}
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="lead-name">
            <span>
              姓名 / 称呼 <span className="req">*</span>
            </span>
          </label>
          <input
            id="lead-name"
            type="text"
            className="form-input"
            placeholder="请输入您的姓名（如：张先生 / 林女士）"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="lead-phone">
            <span>
              手机号码 <span className="req">*</span>
            </span>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-muted)' }}>
              用于核验领奖与预约通知
            </span>
          </label>
          <input
            id="lead-phone"
            type="tel"
            inputMode="numeric"
            className="form-input"
            placeholder="请输入 11 位中国大陆手机号"
            maxLength={11}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
            required
          />
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="lead-city">
              <span>
                所在城市 <span className="req">*</span>
              </span>
            </label>
            <select
              id="lead-city"
              className="form-select"
              value={selectedCityIdx}
              onChange={(e) => handleCityChange(Number(e.target.value))}
            >
              {CITY_DEALER_LIST.map((item, idx) => (
                <option key={`${item.province}-${item.city}`} value={idx}>
                  {item.province === item.city ? item.city : `${item.province} · ${item.city}`}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="lead-vehicle">
              <span>
                意向车型 <span className="req">*</span>
              </span>
            </label>
            <select
              id="lead-vehicle"
              className="form-select"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
            >
              {VEHICLE_MODEL_OPTIONS.map((v) => (
                <option key={v.modelCode} value={v.modelName}>
                  {v.modelCode}（{v.category}）
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="lead-dealer">
            <span>
              就近体验门店 <span className="req">*</span>
            </span>
          </label>
          <select
            id="lead-dealer"
            className="form-select"
            value={dealer}
            onChange={(e) => setDealer(e.target.value)}
          >
            {currentCityEntry.dealers.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <div className="form-label">
            <span>
              参与目的（可多选） <span className="req">*</span>
            </span>
          </div>
          <div className="intent-list">
            {INTENT_OPTIONS.map((opt) => {
              const checked = intents.includes(opt.id);
              return (
                <button
                  type="button"
                  key={opt.id}
                  className={`intent-chip ${checked ? 'checked' : ''}`}
                  onClick={() => toggleIntent(opt.id)}
                >
                  {checked ? <CheckSquare size={18} /> : <Square size={18} />}
                  <div style={{ textAlign: 'left' }}>
                    <div>{opt.title}</div>
                    <div style={{ fontSize: 11, fontWeight: 500, opacity: 0.78 }}>{opt.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="form-group">
          <div className="form-label">
            <span>朋友圈集赞 10 个截图凭证（选填）</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-muted)' }}>
              可先登记后补交
            </span>
          </div>
          <div className="upload-zone">
            {screenshotDataUrl ? (
              <>
                <img src={screenshotDataUrl} alt="已上传集赞截图" className="upload-thumb" />
                <div style={{ flex: 1, fontSize: 12 }}>
                  <strong style={{ color: '#157347' }}>已添加集赞凭证截图</strong>
                  <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>
                    提交后将随登记记录一并保存核验
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setScreenshotDataUrl(null)}
                  style={{
                    border: 'none',
                    background: '#fde8e8',
                    color: '#c80010',
                    borderRadius: 10,
                    padding: 8,
                    cursor: 'pointer',
                  }}
                  aria-label="移除截图"
                >
                  <Trash2 size={15} />
                </button>
              </>
            ) : (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  width: '100%',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: '#fff',
                    border: '1px solid var(--line)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--honda-red)',
                    flexShrink: 0,
                  }}
                >
                  <ImagePlus size={20} />
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.45 }}>
                  <strong style={{ color: 'var(--ink)' }}>点击上传朋友圈集赞截图</strong>
                  <div style={{ color: 'var(--ink-muted)' }}>
                    若尚未发圈集满 10 赞，可直接提交留资锁定资格，集满后到公众号回复核验
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleScreenshotPick}
                />
              </label>
            )}
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            fontSize: 12,
            lineHeight: 1.5,
            color: 'var(--ink-muted)',
            marginBottom: 16,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            style={{ marginTop: 3, accentColor: '#E60012' }}
            id="lead-consent-checkbox"
          />
          <span>
            我已阅读并主动同意{' '}
            <button
              type="button"
              onClick={onOpenRules}
              style={{
                border: 'none',
                background: 'none',
                padding: 0,
                color: 'var(--honda-red)',
                fontWeight: 800,
                textDecoration: 'underline',
                cursor: 'pointer',
              }}
            >
              《活动规则与个人信息保护告知》
            </button>
            ，授权新大洲本田及所选授权门店就周边发放与试驾品鉴与我联系。
          </span>
        </label>

        <button
          type="submit"
          className="btn-primary"
          disabled={submitting}
          id="btn-submit-lead"
        >
          <Send size={16} />
          {submitting ? '正在提交并生成领奖编号…' : '提交留资 · 领取专属核销凭证'}
        </button>

        <button
          type="button"
          className="btn-secondary"
          style={{ marginTop: 10, borderColor: '#dcc8b4', color: 'var(--ink-muted)' }}
          onClick={onBackShare}
        >
          <ArrowLeft size={15} />
          返回朋友圈海报页
        </button>
      </form>
    </div>
  );
};
