import { CAMPAIGN_CONFIG, SHEEP_PERSONAS } from '../../../../shared/quizConfig.ts';
import type {
  AdminLeadListResponse,
  AdminLoginResponse,
  AdminSessionResponse,
  CampaignStatusResponse,
  FunnelStatsResponse,
  LeadIntent,
  LeadRecord,
  SheepTypeId,
} from '../../../../shared/types.ts';

const ADMIN_TOKEN_KEY = 'sdh_yangge_admin_token';
const PREVIEW_AUTH_KEY = 'sdh_yangge_admin_preview_auth';
const OFFLINE_LEADS_KEY = 'sdh_yangge_offline_leads';
const OFFLINE_JUMPS_KEY = 'sdh_yangge_offline_jumps';

let backendMode: 'unknown' | 'live' | 'preview' = 'unknown';

export function getAdminBackendMode(): 'unknown' | 'live' | 'preview' {
  return backendMode;
}

function isJsonResponse(res: Response): boolean {
  return (res.headers.get('content-type') ?? '').toLowerCase().includes('application/json');
}

function getStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra ?? {}),
  };
}

function loadPreviewLeads(): LeadRecord[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_LEADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LeadRecord[]) : [];
  } catch {
    return [];
  }
}

function savePreviewLeads(leads: LeadRecord[]): void {
  try {
    window.localStorage.setItem(OFFLINE_LEADS_KEY, JSON.stringify(leads));
  } catch {
    // ignore
  }
}

function loadPreviewJumps(): {
  sessionId: string;
  toStage: string;
  jumpIndex: number;
}[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_JUMPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as { sessionId: string; toStage: string; jumpIndex: number }[])
      : [];
  } catch {
    return [];
  }
}

export async function checkAdminSession(): Promise<AdminSessionResponse | null> {
  try {
    const res = await fetch('/api/admin/session', {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (isJsonResponse(res)) {
      backendMode = 'live';
      if (!res.ok) {
        return null;
      }
      return (await res.json()) as AdminSessionResponse;
    }
    backendMode = 'preview';
  } catch {
    backendMode = 'preview';
  }

  try {
    const raw = window.sessionStorage.getItem(PREVIEW_AUTH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AdminSessionResponse;
  } catch {
    return null;
  }
}

function isStaticPreviewHost(): boolean {
  const host = window.location.hostname;
  return host.endsWith('.github.io') || window.location.protocol === 'file:';
}

export async function loginAdmin(
  username: string,
  password: string,
): Promise<AdminLoginResponse> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (isJsonResponse(res)) {
      backendMode = 'live';
      const data = (await res.json()) as AdminLoginResponse | { ok: false; error: string };
      if (!res.ok || !data.ok) {
        throw new Error('error' in data ? data.error : '登录失败，请检查账号和口令');
      }
      setStoredToken(data.token);
      return data;
    }
    if (!isStaticPreviewHost()) {
      throw new Error('管理后台 API 异常，请检查后端服务状态');
    }
    backendMode = 'preview';
  } catch (err) {
    if (!isStaticPreviewHost()) {
      if (err instanceof TypeError) {
        throw new Error('无法连接管理后端服务，请确认 API 服务已启动');
      }
      throw err;
    }
    if (backendMode === 'live' && !(err instanceof TypeError)) {
      throw err;
    }
    backendMode = 'preview';
  }

  // 纯静态无后端演示态（如 GitHub Pages）门禁：仅允许演示账号登录查看本机浏览器演示数据
  if (username.trim() === 'admin' && password === 'Honda2027!Admin') {
    const expiresAt = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
    const session: AdminSessionResponse = {
      ok: true,
      authenticated: true,
      admin: { username: 'admin' },
      expiresAt,
    };
    window.sessionStorage.setItem(PREVIEW_AUTH_KEY, JSON.stringify(session));
    return {
      ok: true,
      admin: { username: 'admin' },
      token: 'preview-local-session',
      expiresAt,
    };
  }

  throw new Error('管理员账号或口令错误');
}

export async function logoutAdmin(): Promise<void> {
  setStoredToken(null);
  try {
    window.sessionStorage.removeItem(PREVIEW_AUTH_KEY);
  } catch {
    // ignore
  }
  if (backendMode === 'live') {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
    } catch {
      // ignore
    }
  }
}

export async function fetchAdminStats(): Promise<FunnelStatsResponse> {
  if (backendMode !== 'preview') {
    const res = await fetch('/api/admin/stats', {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (isJsonResponse(res)) {
      backendMode = 'live';
      if (res.status === 401) {
        throw new Error('UNAUTHORIZED');
      }
      if (!res.ok) {
        throw new Error(`加载统计失败 (${res.status})`);
      }
      return (await res.json()) as FunnelStatsResponse;
    }
    backendMode = 'preview';
  }

  const leads = loadPreviewLeads();
  const jumps = loadPreviewJumps();
  const claimedCount = leads.filter((l) => l.prizeReserved).length;
  const verifiedCount = leads.filter((l) => l.prizeVerified).length;
  const remainingQuota = Math.max(0, CAMPAIGN_CONFIG.totalQuota - claimedCount);
  const sheepDistribution: Record<SheepTypeId, number> = {
    vibe: 0,
    explorer: 0,
    racer: 0,
    steady: 0,
  };
  const vehicleDistribution: Record<string, number> = {};
  for (const l of leads) {
    sheepDistribution[l.sheepType] = (sheepDistribution[l.sheepType] ?? 0) + 1;
    vehicleDistribution[l.vehicleModel] = (vehicleDistribution[l.vehicleModel] ?? 0) + 1;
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
    const prev = maxJumpBySession.get(ev.sessionId) ?? 0;
    if (ev.jumpIndex > prev) {
      maxJumpBySession.set(ev.sessionId, ev.jumpIndex);
    }
  }
  const stageCounts: Record<string, number> = {};
  for (const [k, s] of Object.entries(stageSessions)) {
    stageCounts[k] = s.size;
  }
  const fivePlus = Array.from(maxJumpBySession.values()).filter((v) => v >= 5).length;

  return {
    campaignStatus: {
      totalQuota: CAMPAIGN_CONFIG.totalQuota,
      claimedCount,
      verifiedCount,
      remainingQuota,
      likesRequired: CAMPAIGN_CONFIG.likesRequired,
      prizeName: CAMPAIGN_CONFIG.prizeName,
      totalParticipants: Math.max(maxJumpBySession.size, leads.length),
      isQuotaExhausted: remainingQuota <= 0,
    },
    stageCounts,
    sheepDistribution,
    vehicleDistribution,
    totalJumpEvents: jumps.length,
    uniqueSessions: Math.max(maxJumpBySession.size, leads.length),
    fivePlusJumpSessions: Math.max(fivePlus, leads.filter((l) => l.jumpCount >= 5).length),
    totalLeads: leads.length,
  };
}

export interface LeadQueryFilters {
  sheepType?: string;
  vehicleModel?: string;
  prizeStatus?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

function filterPreviewLeads(leads: LeadRecord[], filters?: LeadQueryFilters): LeadRecord[] {
  const kw = filters?.q?.trim().toLowerCase() ?? '';
  return leads.filter((item) => {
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
    if (filters?.prizeStatus && filters.prizeStatus !== 'all') {
      if (filters.prizeStatus === 'reserved' && (!item.prizeReserved || item.prizeVerified)) {
        return false;
      }
      if (filters.prizeStatus === 'verified' && !item.prizeVerified) {
        return false;
      }
      if (filters.prizeStatus === 'normal' && item.prizeReserved) {
        return false;
      }
    }
    if (kw) {
      const hay =
        `${item.name} ${item.phoneMasked} ${item.leadNo} ${item.city} ${item.dealer}`.toLowerCase();
      if (!hay.includes(kw)) {
        return false;
      }
    }
    return true;
  });
}

export async function fetchAdminLeads(filters?: LeadQueryFilters): Promise<AdminLeadListResponse> {
  if (backendMode !== 'preview') {
    const params = new URLSearchParams();
    if (filters?.sheepType && filters.sheepType !== 'all') params.set('sheepType', filters.sheepType);
    if (filters?.vehicleModel && filters.vehicleModel !== 'all') {
      params.set('vehicleModel', filters.vehicleModel);
    }
    if (filters?.prizeStatus && filters.prizeStatus !== 'all') {
      params.set('prizeStatus', filters.prizeStatus);
    }
    if (filters?.q?.trim()) params.set('q', filters.q.trim());
    params.set('page', String(filters?.page ?? 1));
    params.set('pageSize', String(filters?.pageSize ?? 20));

    const res = await fetch(`/api/admin/leads?${params.toString()}`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (isJsonResponse(res)) {
      backendMode = 'live';
      if (res.status === 401) {
        throw new Error('UNAUTHORIZED');
      }
      if (!res.ok) {
        throw new Error(`加载留资列表失败 (${res.status})`);
      }
      return (await res.json()) as AdminLeadListResponse;
    }
    backendMode = 'preview';
  }

  const all = filterPreviewLeads(loadPreviewLeads(), filters);
  const pageSize = Math.max(1, Math.min(100, filters?.pageSize ?? 20));
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, filters?.page ?? 1));
  const slice = all.slice((page - 1) * pageSize, page * pageSize).map((item) => ({
    ...item,
    phone: item.phoneMasked,
  }));

  return {
    ok: true,
    total,
    page,
    pageSize,
    totalPages,
    leads: slice,
  };
}

export async function verifyAdminLeadPrize(
  leadNo: string,
  action: 'verify' | 'unverify',
  note?: string,
): Promise<{ ok: true; lead: LeadRecord; campaignStatus: CampaignStatusResponse }> {
  if (backendMode !== 'preview') {
    const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadNo)}/verify`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ action, note }),
    });
    if (isJsonResponse(res)) {
      backendMode = 'live';
      if (res.status === 401) {
        throw new Error('UNAUTHORIZED');
      }
      const data = (await res.json()) as
        | { ok: true; lead: LeadRecord; campaignStatus: CampaignStatusResponse }
        | { ok: false; error: string };
      if (!res.ok || !data.ok) {
        throw new Error('error' in data ? data.error : '核销操作失败');
      }
      return data;
    }
    backendMode = 'preview';
  }

  const list = loadPreviewLeads();
  const idx = list.findIndex((item) => item.leadNo === leadNo);
  if (idx < 0) {
    throw new Error('未找到该留资记录');
  }
  const target = list[idx];
  if (!target.prizeReserved) {
    throw new Error('该记录未锁定限量抽绳包名额，无法执行奖品核销');
  }
  if (action === 'verify' && target.prizeVerified) {
    throw new Error('该登记编号已完成核销，请勿重复发放');
  }
  const now = new Date().toISOString();
  const updated: LeadRecord = {
    ...target,
    prizeVerified: action === 'verify',
    verifiedAt: action === 'verify' ? now : null,
    verifiedBy: action === 'verify' ? 'admin' : null,
    verifyNote: action === 'verify' ? (note?.trim() || null) : null,
    updatedAt: now,
  };
  list[idx] = updated;
  savePreviewLeads(list);

  const stats = await fetchAdminStats();
  return {
    ok: true,
    lead: { ...updated, phone: updated.phoneMasked },
    campaignStatus: stats.campaignStatus,
  };
}

const INTENT_LABELS: Record<LeadIntent, string> = {
  prize_claim: '集赞10个领黑色抽绳包',
  test_ride: '预约门店试驾品鉴',
  limited_edition_notify: '获取羊年限定版首发通知',
};

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function exportAdminLeadsCsv(filters?: LeadQueryFilters): Promise<void> {
  if (backendMode === 'live') {
    const params = new URLSearchParams();
    if (filters?.sheepType && filters.sheepType !== 'all') params.set('sheepType', filters.sheepType);
    if (filters?.vehicleModel && filters.vehicleModel !== 'all') {
      params.set('vehicleModel', filters.vehicleModel);
    }
    if (filters?.prizeStatus && filters.prizeStatus !== 'all') {
      params.set('prizeStatus', filters.prizeStatus);
    }
    if (filters?.q?.trim()) params.set('q', filters.q.trim());

    const res = await fetch(`/api/admin/export.csv?${params.toString()}`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (res.status === 401) {
      throw new Error('UNAUTHORIZED');
    }
    if (!res.ok) {
      throw new Error('导出失败，请稍后重试');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sundiro-honda-yangge-leads.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const leads = filterPreviewLeads(loadPreviewLeads(), filters);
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
    '奖品名额',
    '核销状态',
    '核销时间',
    '核销备注',
    '活动版本',
    '完成跳转次数',
    '提交时间',
  ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...leads.map((lead) =>
      [
        lead.leadNo,
        lead.name,
        lead.phone,
        lead.province,
        lead.city,
        lead.dealer,
        SHEEP_PERSONAS[lead.sheepType]?.name ?? lead.sheepName,
        lead.vehicleModel,
        lead.intents.map((i) => INTENT_LABELS[i] ?? i).join(' / '),
        lead.prizeReserved ? '已锁定' : '未锁定',
        lead.prizeVerified ? '已核销发奖' : '未核销',
        lead.verifiedAt ?? '',
        lead.verifyNote ?? '',
        lead.campaignVersion ?? CAMPAIGN_CONFIG.campaignVersion,
        lead.jumpCount,
        lead.createdAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sundiro-honda-yangge-leads.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
