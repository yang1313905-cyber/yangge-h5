import { CAMPAIGN_CONFIG, QUIZ_QUESTIONS } from '../../../../shared/quizConfig.ts';
import type { LeadRecord, PublicLeadReceipt, SheepTypeId } from '../../../../shared/types.ts';

const STORAGE_KEYS = {
  sessionId: 'sdh_yangge_session_id',
  answers: `sdh_yangge_answers_${CAMPAIGN_CONFIG.campaignVersion}`,
  nickname: 'sdh_yangge_nickname',
  jumpPath: `sdh_yangge_jump_path_${CAMPAIGN_CONFIG.campaignVersion}`,
  lastReceipt: 'sdh_yangge_last_receipt',
  receiptTokens: 'sdh_yangge_receipt_tokens',
  localLeads: 'sdh_yangge_offline_leads',
  localJumps: 'sdh_yangge_offline_jumps',
} as const;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 隐私模式或存储受限时忽略持久化异常
  }
}

export function getOrCreateSessionId(): string {
  const existing = safeGet(STORAGE_KEYS.sessionId);
  if (existing) {
    return existing;
  }
  const id = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  safeSet(STORAGE_KEYS.sessionId, id);
  return id;
}

export function emptyAnswers(): (SheepTypeId | null)[] {
  return QUIZ_QUESTIONS.map(() => null);
}

export function loadAnswers(): (SheepTypeId | null)[] {
  const raw = safeGet(STORAGE_KEYS.answers);
  if (!raw) {
    return emptyAnswers();
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length === QUIZ_QUESTIONS.length) {
      return parsed.map((item) =>
        item === 'vibe' || item === 'explorer' || item === 'racer' || item === 'steady'
          ? item
          : null,
      );
    }
  } catch {
    // ignore
  }
  return emptyAnswers();
}

export function saveAnswers(answers: (SheepTypeId | null)[]): void {
  safeSet(STORAGE_KEYS.answers, JSON.stringify(answers));
}

export function loadNickname(): string {
  return safeGet(STORAGE_KEYS.nickname) ?? '';
}

export function saveNickname(nickname: string): void {
  safeSet(STORAGE_KEYS.nickname, nickname.slice(0, 16));
}

export function loadJumpPath(): string[] {
  const raw = safeGet(STORAGE_KEYS.jumpPath);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string').slice(-30);
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveJumpPath(path: string[]): void {
  safeSet(STORAGE_KEYS.jumpPath, JSON.stringify(path.slice(-30)));
}

export function loadLastReceipt(): PublicLeadReceipt | null {
  const raw = safeGet(STORAGE_KEYS.lastReceipt);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as PublicLeadReceipt;
  } catch {
    return null;
  }
}

export function saveLastReceipt(receipt: PublicLeadReceipt): void {
  safeSet(STORAGE_KEYS.lastReceipt, JSON.stringify(receipt));
}

export function saveReceiptToken(leadNo: string, receiptToken: string): void {
  const raw = safeGet(STORAGE_KEYS.receiptTokens);
  let map: Record<string, string> = {};
  if (raw) {
    try {
      map = JSON.parse(raw) as Record<string, string>;
    } catch {
      map = {};
    }
  }
  map[leadNo] = receiptToken;
  safeSet(STORAGE_KEYS.receiptTokens, JSON.stringify(map));
}

export function loadReceiptToken(leadNo: string): string | null {
  const raw = safeGet(STORAGE_KEYS.receiptTokens);
  if (!raw) {
    return null;
  }
  try {
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[leadNo] === 'string' ? map[leadNo] : null;
  } catch {
    return null;
  }
}

export function loadOfflineLeads(): LeadRecord[] {
  const raw = safeGet(STORAGE_KEYS.localLeads);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LeadRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineLeads(leads: LeadRecord[]): void {
  safeSet(STORAGE_KEYS.localLeads, JSON.stringify(leads));
}

export interface OfflineJumpEvent {
  sessionId: string;
  fromStage: string;
  toStage: string;
  route: string;
  jumpIndex: number;
  createdAt: string;
}

export function loadOfflineJumps(): OfflineJumpEvent[] {
  const raw = safeGet(STORAGE_KEYS.localJumps);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as OfflineJumpEvent[]) : [];
  } catch {
    return [];
  }
}

export function appendOfflineJump(event: OfflineJumpEvent): void {
  const list = loadOfflineJumps();
  list.push(event);
  safeSet(STORAGE_KEYS.localJumps, JSON.stringify(list.slice(-300)));
}
