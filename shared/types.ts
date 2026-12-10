export type SheepTypeId = 'vibe' | 'explorer' | 'racer' | 'steady';

export type JumpStageId =
  | 'article'
  | 'home'
  | 'quiz'
  | 'result'
  | 'share'
  | 'lead'
  | 'success';

export interface QuizOption {
  id: 'A' | 'B' | 'C' | 'D';
  label: string;
  sheepType: SheepTypeId;
  traitHint: string;
}

export interface QuizQuestion {
  id: number;
  tag: string;
  title: string;
  subtitle: string;
  options: [QuizOption, QuizOption, QuizOption, QuizOption];
}

export interface VehicleProfile {
  modelCode: string;
  modelName: string;
  editionTag: string;
  category: string;
  tagline: string;
  highlights: string[];
  matchReason: string;
  accentColor: string;
}

export interface SheepPersona {
  id: SheepTypeId;
  name: string;
  mbtiCode: string;
  badgeTitle: string;
  shortTags: string[];
  avatarUrl: string;
  themeColor: string;
  softBg: string;
  fortuneTitle: string;
  fortunePoem: string;
  fortuneDesc: string;
  personalityDesc: string;
  bestPartnerId: SheepTypeId;
  bestPartnerNote: string;
  shareCopy: string;
  dimensionBase: {
    style: number; // 颜值美学力
    adventure: number; // 破风探索欲
    agility: number; // 锋芒掌控力
    practical: number; // 稳健实用值
  };
  vehicle: VehicleProfile;
}

export interface QuizScoreResult {
  winner: SheepTypeId;
  counts: Record<SheepTypeId, number>;
  isTieBroken: boolean;
  tieBreakerQuestionId: number | null;
  dimensions: {
    label: string;
    key: 'style' | 'adventure' | 'agility' | 'practical';
    score: number;
  }[];
  matchPercentage: number;
}

export interface CityDealers {
  province: string;
  city: string;
  dealers: string[];
}

export interface CampaignPrizeConfig {
  campaignId: string;
  campaignVersion: string;
  consentVersion: string;
  prizeName: string;
  totalQuota: number;
  likesRequired: number;
  prizeImageUrl: string;
  deadlineHint: string;
  officialAccountName: string;
  officialAccountId: string;
}

export interface CampaignStatusResponse {
  totalQuota: number;
  claimedCount: number;
  verifiedCount: number;
  remainingQuota: number;
  likesRequired: number;
  prizeName: string;
  totalParticipants: number;
  isQuotaExhausted: boolean;
}

export type LeadIntent = 'prize_claim' | 'test_ride' | 'limited_edition_notify';

export interface LeadSubmissionPayload {
  sessionId: string;
  name: string;
  phone: string;
  province: string;
  city: string;
  dealer: string;
  sheepType: SheepTypeId;
  vehicleModel: string;
  intents: LeadIntent[];
  answers: SheepTypeId[];
  jumpCount: number;
  jumpPath: string[];
  shareScreenshotDataUrl?: string | null;
  nickname?: string;
  campaignVersion?: string;
  consentVersion?: string;
  consentAccepted: boolean;
}

export interface LeadRecord {
  id: number;
  leadNo: string;
  sessionId: string;
  name: string;
  phone: string;
  phoneMasked: string;
  province: string;
  city: string;
  dealer: string;
  sheepType: SheepTypeId;
  sheepName: string;
  vehicleModel: string;
  intents: LeadIntent[];
  answers: SheepTypeId[];
  jumpCount: number;
  jumpPath: string[];
  hasScreenshot: boolean;
  prizeReserved: boolean;
  prizeVerified: boolean;
  verifiedAt: string | null;
  verifiedBy: string | null;
  verifyNote: string | null;
  campaignVersion: string;
  consentVersion: string;
  consentAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicLeadReceipt {
  leadNo: string;
  name: string;
  phoneMasked: string;
  city: string;
  dealer: string;
  sheepType: SheepTypeId;
  sheepName: string;
  vehicleModel: string;
  intents: LeadIntent[];
  hasScreenshot: boolean;
  prizeReserved: boolean;
  prizeVerified: boolean;
  verifiedAt: string | null;
  createdAt: string;
}

export interface LeadSubmitResponse {
  ok: true;
  lead: PublicLeadReceipt;
  receiptToken: string;
  duplicatePhone: boolean;
  message: string;
  campaignStatus: CampaignStatusResponse;
}

export interface JumpEventPayload {
  sessionId: string;
  fromStage: string;
  toStage: string;
  route: string;
  jumpIndex: number;
}

export interface FunnelStatsResponse {
  campaignStatus: CampaignStatusResponse;
  stageCounts: Record<string, number>;
  sheepDistribution: Record<SheepTypeId, number>;
  vehicleDistribution: Record<string, number>;
  totalJumpEvents: number;
  uniqueSessions: number;
  fivePlusJumpSessions: number;
  totalLeads: number;
}

export interface AdminSessionResponse {
  ok: true;
  authenticated: true;
  admin: {
    username: string;
  };
  expiresAt: string;
}

export interface AdminLoginResponse {
  ok: true;
  admin: {
    username: string;
  };
  token: string;
  expiresAt: string;
}

export interface AdminLeadListResponse {
  ok: true;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  leads: LeadRecord[];
}
