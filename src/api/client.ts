import { CAMPAIGN_CONFIG, SHEEP_PERSONAS } from '../../shared/quizConfig.ts';
import type {
  CampaignStatusResponse,
  FunnelStatsResponse,
  JumpEventPayload,
  LeadIntent,
  LeadRecord,
  LeadSubmissionPayload,
  LeadSubmitResponse,
  SheepTypeId,
} from '../../shared/types.ts';
import {
  appendOfflineJump,
  loadOfflineJumps,
  loadOfflineLeads,
  saveOfflineLeads,
} from '../utils/storage.ts';

let offlineFallbackActive = false;

export function isOfflineFallbackActive(): boolean {
  return offlineFallbackActive;
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') ?? '';
  return ct.toLowerCase().includes('application/json');
}

function buildOfflineCampaignStatus(): CampaignStatusResponse {
  const leads = loadOfflineLeads();
  const jumps = loadOfflineJumps();
  const claimedCount = leads.filter((l) => l.prizeReserved).length;
  const remainingQuota = Math.max(0, CAMPAIGN_CONFIG.totalQuota - claimedCount);
  const sessions = new Set<string>([
    ...leads.map((l) => l.sessionId),
    ...jumps.map((j) => j.sessionId),
  ]);
  return {
    totalQuota: CAMPAIGN_CONFIG.totalQuota,
    claimedCount,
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
      jumpCount: Math.max(prev.jumpCount, payload.jumpCount),
      jumpPath: payload.jumpPath,
      hasScreenshot: prev.hasScreenshot || Boolean(payload.shareScreenshotDataUrl),
      prizeReserved,
      updatedAt: now,
    };
    existingList[existingIndex] = updated;
    saveOfflineLeads(existingList);
    return {
      ok: true,
      lead: { ...updated, phone: masked },
      duplicatePhone: true,
      message: '该手机号已完成登记，已为您更新最新意向信息并保留原领奖编号',
      campaignStatus: buildOfflineCampaignStatus(),
    };
  }

  const claimedCount = existingList.filter((item) => item.prizeReserved).length;
  const prizeReserved =
    payload.intents.includes('prize_claim') && claimedCount < CAMPAIGN_CONFIG.totalQuota;
  const leadNo = `SH2027-${Math.random().toString(16).slice(2, 8).toUpperCase().padEnd(6, 'A')}`;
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
    createdAt: now,
    updatedAt: now,
  };
  existingList.unshift(record);
  saveOfflineLeads(existingList);
  return {
    ok: true,
    lead: { ...record, phone: masked },
    duplicatePhone: false,
    message: prizeReserved
      ? '留资登记成功！已为您锁定限量黑色抽绳包核验资格，集赞满10个即可兑奖'
      : '留资登记成功！我们会尽快安排当地新大洲本田体验店与您联系',
    campaignStatus: buildOfflineCampaignStatus(),
  };
}

export async function fetchCampaignStatus(): Promise<CampaignStatusResponse> {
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
    return data;
  } catch (err) {
    if (err instanceof TypeError || err instanceof SyntaxError) {
      return submitLeadOffline(payload);
    }
    throw err;
  }
}

export async function fetchLeadByNo(leadNo: string): Promise<LeadRecord | null> {
  if (!offlineFallbackActive) {
    try {
      const res = await fetch(`/api/leads/${encodeURIComponent(leadNo)}`);
      if (isJsonResponse(res)) {
        if (!res.ok) {
          return null;
        }
        const data = (await res.json()) as { ok: boolean; lead?: LeadRecord };
        return data.ok && data.lead ? data.lead : null;
      }
      offlineFallbackActive = true;
    } catch {
      offlineFallbackActive = true;
    }
  }

  const found = loadOfflineLeads().find((item) => item.leadNo === leadNo);
  return found ? { ...found, phone: found.phoneMasked } : null;
}

export async function fetchAdminStats(): Promise<FunnelStatsResponse> {
  if (!offlineFallbackActive) {
    try {
      const res = await fetch('/api/admin/stats');
      if (res.ok && isJsonResponse(res)) {
        return (await res.json()) as FunnelStatsResponse;
      }
      offlineFallbackActive = true;
    } catch {
      offlineFallbackActive = true;
    }
  }

  const leads = loadOfflineLeads();
  const jumps = loadOfflineJumps();
  const sheepDistribution: Record<SheepTypeId, number> = {
    vibe: 0,
    explorer: 0,
    racer: 0,
    steady: 0,
  };
  const vehicleDistribution: Record<string, number> = {};
  for (const lead of leads) {
    sheepDistribution[lead.sheepType] = (sheepDistribution[lead.sheepType] ?? 0) + 1;
    vehicleDistribution[lead.vehicleModel] = (vehicleDistribution[lead.vehicleModel] ?? 0) + 1;
  }

  const stageSessions: Record<string, Set<string>> = {
    article: new Set(),
    home: new Set(),
    quiz: new Set(),
    result: new Set(),
    share: new Set(),
    lead: new Set(),
    success: new Set(),
  };
  const maxJumpBySession = new Map<string, number>();

  for (const ev of jumps) {
    if (stageSessions[ev.toStage]) {
      stageSessions[ev.toStage].add(ev.sessionId);
    }
    const prevMax = maxJumpBySession.get(ev.sessionId) ?? 0;
    if (ev.jumpIndex > prevMax) {
      maxJumpBySession.set(ev.sessionId, ev.jumpIndex);
    }
  }

  const stageCounts: Record<string, number> = {};
  for (const [stage, set] of Object.entries(stageSessions)) {
    stageCounts[stage] = set.size;
  }
  const fivePlusJumpSessions = Array.from(maxJumpBySession.values()).filter((v) => v >= 5).length;

  return {
    campaignStatus: buildOfflineCampaignStatus(),
    stageCounts,
    sheepDistribution,
    vehicleDistribution,
    totalJumpEvents: jumps.length,
    uniqueSessions: Math.max(maxJumpBySession.size, leads.length),
    fivePlusJumpSessions: Math.max(
      fivePlusJumpSessions,
      leads.filter((item) => item.jumpCount >= 5).length,
    ),
  };
}

export async function fetchAdminLeads(filters?: {
  sheepType?: string;
  vehicleModel?: string;
  q?: string;
}): Promise<LeadRecord[]> {
  if (!offlineFallbackActive) {
    try {
      const params = new URLSearchParams();
      if (filters?.sheepType && filters.sheepType !== 'all') {
        params.set('sheepType', filters.sheepType);
      }
      if (filters?.vehicleModel && filters.vehicleModel !== 'all') {
        params.set('vehicleModel', filters.vehicleModel);
      }
      if (filters?.q?.trim()) {
        params.set('q', filters.q.trim());
      }
      const res = await fetch(`/api/admin/leads?${params.toString()}`);
      if (res.ok && isJsonResponse(res)) {
        const data = (await res.json()) as { ok: boolean; leads: LeadRecord[] };
        return data.leads ?? [];
      }
      offlineFallbackActive = true;
    } catch {
      offlineFallbackActive = true;
    }
  }

  const kw = filters?.q?.trim().toLowerCase() ?? '';
  return loadOfflineLeads()
    .filter((item) => {
      if (filters?.sheepType && filters.sheepType !== 'all' && item.sheepType !== filters.sheepType) {
        return false;
      }
      if (
        filters?.vehicleModel &&
        filters.vehicleModel !== 'all' &&
        item.vehicleModel !== filters.vehicleModel
      ) {
        return false;
      }
      if (kw) {
        const haystack =
          `${item.name} ${item.phone} ${item.leadNo} ${item.city} ${item.dealer}`.toLowerCase();
        if (!haystack.includes(kw)) {
          return false;
        }
      }
      return true;
    })
    .map((item) => ({ ...item, phone: item.phoneMasked }));
}

function escapeCsvCellClient(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const INTENT_LABELS: Record<LeadIntent, string> = {
  prize_claim: '集赞10个领黑色抽绳包',
  test_ride: '预约门店试驾品鉴',
  limited_edition_notify: '获取羊年限定版首发通知',
};

export function buildOfflineCsvBlob(filters?: {
  sheepType?: string;
  vehicleModel?: string;
  q?: string;
}): Blob {
  const kw = filters?.q?.trim().toLowerCase() ?? '';
  const leads = loadOfflineLeads().filter((item) => {
    if (filters?.sheepType && filters.sheepType !== 'all' && item.sheepType !== filters.sheepType) {
      return false;
    }
    if (
      filters?.vehicleModel &&
      filters.vehicleModel !== 'all' &&
      item.vehicleModel !== filters.vehicleModel
    ) {
      return false;
    }
    if (kw) {
      const haystack =
        `${item.name} ${item.phone} ${item.leadNo} ${item.city} ${item.dealer}`.toLowerCase();
      if (!haystack.includes(kw)) {
        return false;
      }
    }
    return true;
  });

  const headers = [
    '登记编号',
    '姓名',
    '手机号',
    '省份',
    '城市',
    '意向门店',
    '羊格结果',
    '匹配/意向车型',
    '参与目的',
    '已锁抽绳包名额',
    '已传集赞截图',
    '完成跳转次数',
    '跳转轨迹',
    '提交时间',
  ];

  const lines = [
    headers.map(escapeCsvCellClient).join(','),
    ...leads.map((lead) =>
      [
        lead.leadNo,
        lead.name,
        lead.phone,
        lead.province,
        lead.city,
        lead.dealer,
        lead.sheepName,
        lead.vehicleModel,
        lead.intents.map((i) => INTENT_LABELS[i] ?? i).join(' / '),
        lead.prizeReserved ? '是' : '否',
        lead.hasScreenshot ? '是' : '否',
        lead.jumpCount,
        lead.jumpPath.join(' -> '),
        lead.createdAt,
      ]
        .map(escapeCsvCellClient)
        .join(','),
    ),
  ];

  return new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
}
