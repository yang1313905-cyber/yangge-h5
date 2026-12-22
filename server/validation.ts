import { CAMPAIGN_CONFIG, VEHICLE_MODEL_OPTIONS } from '../shared/quizConfig.ts';
import { isValidSheepType } from '../shared/scoring.ts';
import type {
  JumpEventPayload,
  LeadIntent,
  LeadSubmissionPayload,
  SheepTypeId,
} from '../shared/types.ts';

const ALLOWED_INTENTS: readonly LeadIntent[] = [
  'prize_claim',
  'test_ride',
  'limited_edition_notify',
];

const ALLOWED_VEHICLES = new Set<string>(
  [
    ...VEHICLE_MODEL_OPTIONS.flatMap((v) => [v.modelCode, v.modelName]),
    // 兼容尚未刷新页面的上一版 H5，不把旧车型列入新表单。
    'NS125LA', '新大洲本田 NS125LA', 'NS125FX', '新大洲本田 NS125FX 裂刃',
  ],
);

const PHONE_REGEX = /^1[3-9]\d{9}$/;
const IMAGE_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_SCREENSHOT_BYTES = 1_500_000;

export interface ValidationResult<T> {
  ok: true;
  data: T;
}

export interface ValidationError {
  ok: false;
  error: string;
  field?: string;
}

export function maskPhone(phone: string): string {
  if (!PHONE_REGEX.test(phone)) {
    return '***';
  }
  return `${phone.slice(0, 3)}****${phone.slice(7)}`;
}

export function validateLeadPayload(
  raw: unknown,
): ValidationResult<LeadSubmissionPayload> | ValidationError {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '请求参数格式不正确' };
  }

  const body = raw as Record<string, unknown>;

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionId || sessionId.length > 80) {
    return { ok: false, error: '会话标识无效，请刷新页面重试', field: 'sessionId' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 1 || name.length > 24) {
    return { ok: false, error: '请填写 1~24 字的姓名或称呼', field: 'name' };
  }

  const phone = typeof body.phone === 'string' ? body.phone.replace(/\s+/g, '') : '';
  if (!PHONE_REGEX.test(phone)) {
    return { ok: false, error: '请输入正确的 11 位中国大陆手机号', field: 'phone' };
  }

  const province = typeof body.province === 'string' ? body.province.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const dealer = typeof body.dealer === 'string' ? body.dealer.trim() : '';
  if (!province || province.length > 30) {
    return { ok: false, error: '请选择所在省份/直辖市', field: 'province' };
  }
  if (!city || city.length > 30) {
    return { ok: false, error: '请选择所在城市', field: 'city' };
  }
  if (!dealer || dealer.length > 60) {
    return { ok: false, error: '请选择就近体验门店', field: 'dealer' };
  }

  if (!isValidSheepType(body.sheepType)) {
    return { ok: false, error: '羊格测试结果无效，请完成测试后再提交', field: 'sheepType' };
  }
  const sheepType: SheepTypeId = body.sheepType;

  const vehicleModel = typeof body.vehicleModel === 'string' ? body.vehicleModel.trim() : '';
  if (!vehicleModel || !ALLOWED_VEHICLES.has(vehicleModel)) {
    return { ok: false, error: '请选择有效的新大洲本田意向车型', field: 'vehicleModel' };
  }

  if (!Array.isArray(body.intents) || body.intents.length === 0) {
    return { ok: false, error: '请至少选择一项参与目的', field: 'intents' };
  }
  const intents: LeadIntent[] = [];
  for (const item of body.intents) {
    if (
      typeof item === 'string' &&
      (ALLOWED_INTENTS as readonly string[]).includes(item) &&
      !intents.includes(item as LeadIntent)
    ) {
      intents.push(item as LeadIntent);
    }
  }
  if (intents.length === 0) {
    return { ok: false, error: '参与目的参数不合法', field: 'intents' };
  }

  // 兼容后续 C 端大改增减题目数量：允许 0 或 1~20 个合法羊格选项
  const rawAnswers = Array.isArray(body.answers) ? body.answers : [];
  if (rawAnswers.length > 20) {
    return { ok: false, error: '作答记录长度超出上限（最多 20 题）', field: 'answers' };
  }
  const answers: SheepTypeId[] = [];
  for (const item of rawAnswers) {
    if (!isValidSheepType(item)) {
      return { ok: false, error: '作答记录包含非法选项', field: 'answers' };
    }
    answers.push(item);
  }

  const jumpCount =
    typeof body.jumpCount === 'number' && Number.isFinite(body.jumpCount)
      ? Math.max(0, Math.min(200, Math.floor(body.jumpCount)))
      : 0;

  const jumpPath = Array.isArray(body.jumpPath)
    ? body.jumpPath
        .filter((item): item is string => typeof item === 'string')
        .map((s) => s.slice(0, 60))
        .slice(0, 40)
    : [];

  let shareScreenshotDataUrl: string | null = null;
  if (
    body.shareScreenshotDataUrl !== undefined &&
    body.shareScreenshotDataUrl !== null &&
    body.shareScreenshotDataUrl !== ''
  ) {
    if (typeof body.shareScreenshotDataUrl !== 'string') {
      return { ok: false, error: '集赞截图格式无效', field: 'shareScreenshotDataUrl' };
    }
    if (body.shareScreenshotDataUrl.length > MAX_SCREENSHOT_BYTES * 1.4) {
      return {
        ok: false,
        error: '集赞截图过大，请压缩后重试（限 1.5MB 内）',
        field: 'shareScreenshotDataUrl',
      };
    }
    if (!IMAGE_DATA_URL_REGEX.test(body.shareScreenshotDataUrl)) {
      return {
        ok: false,
        error: '仅支持 JPG / PNG / WebP 格式的集赞截图',
        field: 'shareScreenshotDataUrl',
      };
    }
    shareScreenshotDataUrl = body.shareScreenshotDataUrl;
  }

  const nickname =
    typeof body.nickname === 'string' ? body.nickname.trim().slice(0, 20) : undefined;

  const campaignVersion =
    typeof body.campaignVersion === 'string' && body.campaignVersion.trim()
      ? body.campaignVersion.trim().slice(0, 40)
      : CAMPAIGN_CONFIG.campaignVersion;

  const consentVersion =
    typeof body.consentVersion === 'string' && body.consentVersion.trim()
      ? body.consentVersion.trim().slice(0, 40)
      : CAMPAIGN_CONFIG.consentVersion;

  if (body.consentAccepted !== true) {
    return {
      ok: false,
      error: '请阅读并勾选同意活动规则与个人信息保护告知',
      field: 'consentAccepted',
    };
  }

  return {
    ok: true,
    data: {
      sessionId,
      name,
      phone,
      province,
      city,
      dealer,
      sheepType,
      vehicleModel,
      intents,
      answers,
      jumpCount,
      jumpPath,
      shareScreenshotDataUrl,
      nickname,
      campaignVersion,
      consentVersion,
      consentAccepted: true,
    },
  };
}

export function validateJumpEventPayload(
  raw: unknown,
): ValidationResult<JumpEventPayload> | ValidationError {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '跳转埋点数据无效' };
  }
  const body = raw as Record<string, unknown>;
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const fromStage = typeof body.fromStage === 'string' ? body.fromStage.trim().slice(0, 40) : '';
  const toStage = typeof body.toStage === 'string' ? body.toStage.trim().slice(0, 40) : '';
  const route = typeof body.route === 'string' ? body.route.trim().slice(0, 120) : '';
  const jumpIndex =
    typeof body.jumpIndex === 'number' && Number.isFinite(body.jumpIndex)
      ? Math.max(0, Math.min(200, Math.floor(body.jumpIndex)))
      : 0;

  if (!sessionId || sessionId.length > 80 || !toStage || !route) {
    return { ok: false, error: '跳转埋点缺少必填字段' };
  }

  return {
    ok: true,
    data: {
      sessionId,
      fromStage: fromStage || 'direct',
      toStage,
      route,
      jumpIndex,
    },
  };
}

export function validateVerifyPrizePayload(
  raw: unknown,
): ValidationResult<{ action: 'verify' | 'unverify'; note?: string }> | ValidationError {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '核销参数格式不正确' };
  }
  const body = raw as Record<string, unknown>;
  const action = body.action;
  if (action !== 'verify' && action !== 'unverify') {
    return { ok: false, error: 'action 必须为 verify 或 unverify' };
  }
  const note =
    typeof body.note === 'string' ? body.note.trim().slice(0, 120) : undefined;
  return { ok: true, data: { action, note } };
}

/**
 * CSV 单元格安全转义：防 Excel/WPS 公式注入（=, +, -, @, \t, \r）并规范双引号
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
