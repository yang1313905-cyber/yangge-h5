import { CAMPAIGN_CONFIG, SHEEP_PERSONAS } from '../../../../shared/quizConfig.ts';
import type {
  CampaignStatusResponse,
  JumpEventPayload,
  LeadRecord,
  LeadSubmissionPayload,
  LeadSubmitResponse,
  PublicLeadReceipt,
} from '../../../../shared/types.ts';
import {
  appendOfflineJump,
  loadOfflineJumps,
  loadOfflineLeads,
  loadReceiptToken,
  saveOfflineLeads,
  saveReceiptToken,
} from '../utils/storage.ts';

// GitHub Pages 预览只使用本机数据，避免把表单和埋点发到账号根域的 /api。
const isPagesPreview = typeof location !== 'undefined' && location.hostname.endsWith('.github.io');
let offlineFallbackActive = isPagesPreview;

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') ?? '';
  return ct.toLowerCase().includes('application/json');
}

function toPublicReceipt(record: LeadRecord): PublicLeadReceipt {
  return {
    leadNo: record.leadNo,
    name: record.name,
    phoneMasked: record.phoneMasked,
    city: record.city,
    dealer: record.dealer,
    sheepType: record.sheepType,
    sheepName: record.sheepName,
    vehicleModel: record.vehicleModel,
    intents: record.intents,
    hasScreenshot: record.hasScreenshot,
    prizeReserved: record.prizeReserved,
    prizeVerified: record.prizeVerified,
    verifiedAt: record.verifiedAt,
    createdAt: record.createdAt,
  };
}

function buildOfflineCampaignStatus(): CampaignStatusResponse {
  const leads = loadOfflineLeads();
  const jumps = loadOfflineJumps();
  const claimedCount = leads.filter((l) => l.prizeReserved).length;
  const verifiedCount = leads.filter((l) => l.prizeVerified).length;
  const remainingQuota = Math.max(0, CAMPAIGN_CONFIG.totalQuota - claimedCount);
  const sessions = new Set<string>([
    ...leads.map((l) => l.sessionId),
    ...jumps.map((j) => j.sessionId),
  ]);
  return {
    totalQuota: CAMPAIGN_CONFIG.totalQuota,
    claimedCount,
    verifiedCount,
    remainingQuota,
    likesRequired: CAMPAIGN_CONFIG.likesRequired,
    prizeName: CAMPAIGN_CONFIG.prizeName,
    totalParticipants: Math.max(sessions.size, 1),
    isQuotaExhausted: remainingQuota <= 0,
  };
}

function submitLeadOffline(payload: LeadSubmissionPayload): LeadSubmitResponse {
  offlineFallbackActive = true;
  const existingList = loadOfflineLeads();
  const masked = `${payload.phone.slice(0, 3)}****${payload.phone.slice(7)}`;
  const now = new Date().toISOString();
  const existingIndex = existingList.findIndex((item) => item.phone === payload.phone);
  const persona = SHEEP_PERSONAS[payload.sheepType];

  if (existingIndex >= 0) {
    const prev = existingList[existingIndex];
    let prizeReserved = prev.prizeReserved;
    if (!prizeReserved && payload.intents.includes('prize_claim')) {
      const claimedCount = existingList.filter((item) => item.prizeReserved).length;
      if (claimedCount < CAMPAIGN_CONFIG.totalQuota) {
        prizeReserved = true;
      }
    }
    const updated: LeadRecord = {
      ...prev,
      name: payload.name,
      province: payload.province,
      city: payload.city,
      dealer: payload.dealer,
      sheepType: payload.sheepType,
      sheepName: persona.name,
      vehicleModel: payload.vehicleModel,
      intents: payload.intents,
      answers: payload.answers,
      campaignVersion: payload.campaignVersion ?? CAMPAIGN_CONFIG.campaignVersion,
      jumpCount: Math.max(prev.jumpCount, payload.jumpCount),
      jumpPath: payload.jumpPath,
      hasScreenshot: prev.hasScreenshot || Boolean(payload.shareScreenshotDataUrl),
      prizeReserved,
      updatedAt: now,
    };
    existingList[existingIndex] = updated;
    saveOfflineLeads(existingList);
    const token = loadReceiptToken(updated.leadNo) ?? `rcpt_${Math.random().toString(36).slice(2, 14)}`;
    saveReceiptToken(updated.leadNo, token);
    return {
      ok: true,
      lead: toPublicReceipt(updated),
      receiptToken: token,
      duplicatePhone: true,
      message: '该手机号已完成登记，已为您更新最新意向信息并保留原领奖编号',
      campaignStatus: buildOfflineCampaignStatus(),
    };
  }

  const claimedCount = existingList.filter((item) => item.prizeReserved).length;
  const prizeReserved =
    payload.intents.includes('prize_claim') && claimedCount < CAMPAIGN_CONFIG.totalQuota;
  const leadNo = `SH2027-${Math.random().toString(16).slice(2, 8).toUpperCase().padEnd(6, 'A')}`;
  const receiptToken = `rcpt_${Math.random().toString(36).slice(2, 14)}`;
  const record: LeadRecord = {
    id: existingList.length + 1,
    leadNo,
    sessionId: payload.sessionId,
    name: payload.name,
    phone: payload.phone,
    phoneMasked: masked,
    province: payload.province,
    city: payload.city,
    dealer: payload.dealer,
    sheepType: payload.sheepType,
    sheepName: persona.name,
    vehicleModel: payload.vehicleModel,
    intents: payload.intents,
    answers: payload.answers,
    jumpCount: payload.jumpCount,
    jumpPath: payload.jumpPath,
    hasScreenshot: Boolean(payload.shareScreenshotDataUrl),
    prizeReserved,
    prizeVerified: false,
    verifiedAt: null,
    verifiedBy: null,
    verifyNote: null,
    campaignVersion: payload.campaignVersion ?? CAMPAIGN_CONFIG.campaignVersion,
    consentVersion: payload.consentVersion ?? CAMPAIGN_CONFIG.consentVersion,
    consentAt: now,
    createdAt: now,
    updatedAt: now,
  };
  existingList.unshift(record);
  saveOfflineLeads(existingList);
  saveReceiptToken(leadNo, receiptToken);
  return {
    ok: true,
    lead: toPublicReceipt(record),
    receiptToken,
    duplicatePhone: false,
    message: prizeReserved
      ? '留资登记成功！已为您锁定限量黑色抽绳包核验资格，集赞满10个即可兑奖'
      : '留资登记成功！我们会尽快安排当地新大洲本田体验店与您联系',
    campaignStatus: buildOfflineCampaignStatus(),
  };
}

export async function fetchCampaignStatus(): Promise<CampaignStatusResponse> {
  if (isPagesPreview) return buildOfflineCampaignStatus();
  try {
    const res = await fetch('/api/campaign/status');
    if (!res.ok || !isJsonResponse(res)) {
      throw new Error('NO_BACKEND');
    }
    offlineFallbackActive = false;
    return (await res.json()) as CampaignStatusResponse;
  } catch {
    offlineFallbackActive = true;
    return buildOfflineCampaignStatus();
  }
}

export async function trackJumpEvent(payload: JumpEventPayload): Promise<void> {
  if (offlineFallbackActive) {
    appendOfflineJump({ ...payload, createdAt: new Date().toISOString() });
    return;
  }
  try {
    const res = await fetch('/api/analytics/jump', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok || !isJsonResponse(res)) {
      offlineFallbackActive = true;
      appendOfflineJump({ ...payload, createdAt: new Date().toISOString() });
    }
  } catch {
    offlineFallbackActive = true;
    appendOfflineJump({ ...payload, createdAt: new Date().toISOString() });
  }
}

export async function submitLead(payload: LeadSubmissionPayload): Promise<LeadSubmitResponse> {
  if (offlineFallbackActive) {
    return submitLeadOffline(payload);
  }
  try {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!isJsonResponse(res)) {
      return submitLeadOffline(payload);
    }
    const data = (await res.json()) as LeadSubmitResponse | { ok: false; error: string };
    if (!res.ok || !data.ok) {
      throw new Error('error' in data ? data.error : '提交失败，请检查填写内容');
    }
    offlineFallbackActive = false;
    if (data.receiptToken) {
      saveReceiptToken(data.lead.leadNo, data.receiptToken);
    }
    return data;
  } catch (err) {
    if (err instanceof TypeError || err instanceof SyntaxError) {
      return submitLeadOffline(payload);
    }
    throw err;
  }
}

export async function fetchLeadReceipt(
  leadNo: string,
  sessionId: string,
): Promise<PublicLeadReceipt | null> {
  const token = loadReceiptToken(leadNo);
  if (!offlineFallbackActive) {
    try {
      const qs = new URLSearchParams();
      if (token) {
        qs.set('receiptToken', token);
      }
      if (sessionId) {
        qs.set('sessionId', sessionId);
      }
      const res = await fetch(`/api/leads/${encodeURIComponent(leadNo)}?${qs.toString()}`);
      if (isJsonResponse(res)) {
        if (!res.ok) {
          return null;
        }
        const data = (await res.json()) as { ok: boolean; lead?: PublicLeadReceipt };
        return data.ok && data.lead ? data.lead : null;
      }
      offlineFallbackActive = true;
    } catch {
      offlineFallbackActive = true;
    }
  }

  const found = loadOfflineLeads().find((item) => item.leadNo === leadNo);
  return found ? toPublicReceipt(found) : null;
}
