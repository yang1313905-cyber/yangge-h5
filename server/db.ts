import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CAMPAIGN_CONFIG, SHEEP_PERSONAS, SHEEP_TYPE_ORDER } from '../shared/quizConfig.ts';
import type {
  AdminLeadListResponse,
  CampaignStatusResponse,
  FunnelStatsResponse,
  JumpEventPayload,
  LeadIntent,
  LeadRecord,
  LeadSubmissionPayload,
  PublicLeadReceipt,
  SheepTypeId,
} from '../shared/types.ts';
import { timingSafeStringEqual } from './auth.ts';
import { maskPhone } from './validation.ts';

// 历史记录只保存了计分 ID，按提交版本还原当时显示的名称。
const firstEditionNames: Record<SheepTypeId, string> = {
  vibe: '颜控漫游羊', explorer: '破风领航羊', racer: '疾风先锋羊', steady: '稳健享乐羊',
};

function recordedName(row: LeadDbRow) {
  const id = row.sheep_type;
  return (row.campaign_version === '2027-v1' ? firstEditionNames[id] : SHEEP_PERSONAS[id]?.name) ?? id;
}

interface LeadDbRow {
  id: number;
  lead_no: string;
  receipt_token: string;
  session_id: string;
  name: string;
  phone: string;
  province: string;
  city: string;
  dealer: string;
  sheep_type: SheepTypeId;
  vehicle_model: string;
  intents_json: string;
  answers_json: string;
  jump_count: number;
  jump_path_json: string;
  screenshot_data_url: string | null;
  prize_reserved: number;
  prize_verified: number;
  verified_at: string | null;
  verified_by: string | null;
  verify_note: string | null;
  campaign_version: string;
  consent_version: string;
  consent_at: string;
  created_at: string;
  updated_at: string;
}

export interface UpsertLeadResult {
  lead: PublicLeadReceipt;
  receiptToken: string;
  duplicatePhone: boolean;
  crossSessionBlocked?: boolean;
  verifiedLocked?: boolean;
  campaignStatus: CampaignStatusResponse;
}

export interface LeadFilterParams {
  sheepType?: string;
  vehicleModel?: string;
  prizeStatus?: string;
  q?: string;
}

export type VerifyPrizeOutcome =
  | { ok: true; lead: LeadRecord; campaignStatus: CampaignStatusResponse }
  | { ok: false; status: 400 | 404 | 409; error: string };

export type PublicReceiptOutcome =
  | { ok: true; lead: PublicLeadReceipt }
  | { ok: false; reason: 'not_found' | 'forbidden' };

export class CampaignDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lead_no TEXT UNIQUE NOT NULL,
        receipt_token TEXT NOT NULL DEFAULT '',
        session_id TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        province TEXT NOT NULL,
        city TEXT NOT NULL,
        dealer TEXT NOT NULL,
        sheep_type TEXT NOT NULL,
        vehicle_model TEXT NOT NULL,
        intents_json TEXT NOT NULL,
        answers_json TEXT NOT NULL,
        jump_count INTEGER NOT NULL DEFAULT 0,
        jump_path_json TEXT NOT NULL,
        screenshot_data_url TEXT,
        prize_reserved INTEGER NOT NULL DEFAULT 0,
        prize_verified INTEGER NOT NULL DEFAULT 0,
        verified_at TEXT,
        verified_by TEXT,
        verify_note TEXT,
        campaign_version TEXT NOT NULL DEFAULT '2027-v1',
        consent_version TEXT NOT NULL DEFAULT '2027-privacy-v1',
        consent_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_leads_sheep_type ON leads(sheep_type);

      CREATE TABLE IF NOT EXISTS jump_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        from_stage TEXT NOT NULL,
        to_stage TEXT NOT NULL,
        route TEXT NOT NULL,
        jump_index INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_jump_session ON jump_events(session_id);
      CREATE INDEX IF NOT EXISTS idx_jump_stage ON jump_events(to_stage);
    `);

    this.migrateLegacyColumns();
  }

  private migrateLegacyColumns(): void {
    const existingCols = new Set(
      (
        this.db.prepare('PRAGMA table_info(leads)').all() as unknown as { name: string }[]
      ).map((c) => c.name),
    );

    const migrations: [string, string][] = [
      ['receipt_token', `TEXT NOT NULL DEFAULT ''`],
      ['prize_verified', 'INTEGER NOT NULL DEFAULT 0'],
      ['verified_at', 'TEXT'],
      ['verified_by', 'TEXT'],
      ['verify_note', 'TEXT'],
      ['campaign_version', "TEXT NOT NULL DEFAULT '2027-v1'"],
      ['consent_version', `TEXT NOT NULL DEFAULT '${CAMPAIGN_CONFIG.consentVersion}'`],
      ['consent_at', `TEXT NOT NULL DEFAULT ''`],
    ];

    for (const [col, def] of migrations) {
      if (!existingCols.has(col)) {
        this.db.exec(`ALTER TABLE leads ADD COLUMN ${col} ${def};`);
      }
    }
  }

  private mapLeadRow(row: LeadDbRow, includeRawPhone = false): LeadRecord {
    const intents = JSON.parse(row.intents_json) as LeadIntent[];
    const answers = JSON.parse(row.answers_json) as SheepTypeId[];
    const jumpPath = JSON.parse(row.jump_path_json) as string[];

    return {
      id: row.id,
      leadNo: row.lead_no,
      sessionId: row.session_id,
      name: row.name,
      phone: includeRawPhone ? row.phone : maskPhone(row.phone),
      phoneMasked: maskPhone(row.phone),
      province: row.province,
      city: row.city,
      dealer: row.dealer,
      sheepType: row.sheep_type,
      sheepName: recordedName(row),
      vehicleModel: row.vehicle_model,
      intents,
      answers,
      jumpCount: row.jump_count,
      jumpPath,
      hasScreenshot: Boolean(row.screenshot_data_url),
      prizeReserved: row.prize_reserved === 1,
      prizeVerified: row.prize_verified === 1,
      verifiedAt: row.verified_at ?? null,
      verifiedBy: row.verified_by ?? null,
      verifyNote: row.verify_note ?? null,
      campaignVersion: row.campaign_version || CAMPAIGN_CONFIG.campaignVersion,
      consentVersion: row.consent_version || CAMPAIGN_CONFIG.consentVersion,
      consentAt: row.consent_at || row.created_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapPublicReceipt(row: LeadDbRow): PublicLeadReceipt {
    const intents = JSON.parse(row.intents_json) as LeadIntent[];
    return {
      leadNo: row.lead_no,
      name: row.name,
      phoneMasked: maskPhone(row.phone),
      city: row.city,
      dealer: row.dealer,
      sheepType: row.sheep_type,
      sheepName: recordedName(row),
      vehicleModel: row.vehicle_model,
      intents,
      hasScreenshot: Boolean(row.screenshot_data_url),
      prizeReserved: row.prize_reserved === 1,
      prizeVerified: row.prize_verified === 1,
      verifiedAt: row.verified_at ?? null,
      createdAt: row.created_at,
    };
  }

  private generateLeadNo(): string {
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `SH2027-${suffix}`;
  }

  private generateReceiptToken(): string {
    return crypto.randomBytes(18).toString('base64url');
  }

  recordJumpEvent(payload: JumpEventPayload): void {
    const now = new Date().toISOString();
    this.db
      .prepare(`
        INSERT INTO jump_events (session_id, from_stage, to_stage, route, jump_index, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        payload.sessionId,
        payload.fromStage,
        payload.toStage,
        payload.route,
        payload.jumpIndex,
        now,
      );
  }

  getCampaignStatus(): CampaignStatusResponse {
    const claimedRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM leads WHERE prize_reserved = 1')
      .get() as { cnt: number };

    const verifiedRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM leads WHERE prize_verified = 1')
      .get() as { cnt: number };

    const sessionRow = this.db
      .prepare(`
        SELECT COUNT(*) AS cnt FROM (
          SELECT session_id FROM jump_events
          UNION
          SELECT session_id FROM leads
        )
      `)
      .get() as { cnt: number };

    const claimedCount = Number(claimedRow?.cnt ?? 0);
    const verifiedCount = Number(verifiedRow?.cnt ?? 0);
    const remainingQuota = Math.max(0, CAMPAIGN_CONFIG.totalQuota - claimedCount);

    return {
      totalQuota: CAMPAIGN_CONFIG.totalQuota,
      claimedCount,
      verifiedCount,
      remainingQuota,
      likesRequired: CAMPAIGN_CONFIG.likesRequired,
      prizeName: CAMPAIGN_CONFIG.prizeName,
      totalParticipants: Number(sessionRow?.cnt ?? 0),
      isQuotaExhausted: remainingQuota <= 0,
    };
  }

  upsertLead(payload: LeadSubmissionPayload): UpsertLeadResult {
    const now = new Date().toISOString();
    const campaignVersion = payload.campaignVersion ?? CAMPAIGN_CONFIG.campaignVersion;
    const consentVersion = payload.consentVersion ?? CAMPAIGN_CONFIG.consentVersion;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare('SELECT * FROM leads WHERE phone = ?')
        .get(payload.phone) as unknown as LeadDbRow | undefined;

      if (existing) {
        // 已核销发奖的记录严禁通过公开表单覆盖修改
        if (existing.prize_verified === 1) {
          this.db.exec('COMMIT');
          return {
            lead: this.mapPublicReceipt(existing),
            receiptToken: '',
            duplicatePhone: true,
            verifiedLocked: true,
            campaignStatus: this.getCampaignStatus(),
          };
        }

        // 跨设备/陌生会话用相同手机号提交：禁止覆盖原记录且不泄露原 receiptToken
        if (!timingSafeStringEqual(existing.session_id, payload.sessionId)) {
          this.db.exec('COMMIT');
          return {
            lead: this.mapPublicReceipt(existing),
            receiptToken: '',
            duplicatePhone: true,
            crossSessionBlocked: true,
            campaignStatus: this.getCampaignStatus(),
          };
        }

        let prizeReserved = existing.prize_reserved;
        if (prizeReserved === 0 && payload.intents.includes('prize_claim')) {
          const countRow = this.db
            .prepare('SELECT COUNT(*) AS cnt FROM leads WHERE prize_reserved = 1')
            .get() as { cnt: number };
          if (Number(countRow.cnt) < CAMPAIGN_CONFIG.totalQuota) {
            prizeReserved = 1;
          }
        }

        const nextScreenshot =
          payload.shareScreenshotDataUrl !== undefined && payload.shareScreenshotDataUrl !== null
            ? payload.shareScreenshotDataUrl
            : existing.screenshot_data_url;

        const receiptToken = existing.receipt_token || this.generateReceiptToken();

        this.db
          .prepare(`
            UPDATE leads
            SET name = ?,
                province = ?,
                city = ?,
                dealer = ?,
                sheep_type = ?,
                vehicle_model = ?,
                intents_json = ?,
                answers_json = ?,
                jump_count = MAX(jump_count, ?),
                jump_path_json = ?,
                screenshot_data_url = ?,
                prize_reserved = ?,
                receipt_token = ?,
                campaign_version = ?,
                consent_version = ?,
                consent_at = ?,
                updated_at = ?
            WHERE id = ?
          `)
          .run(
            payload.name,
            payload.province,
            payload.city,
            payload.dealer,
            payload.sheepType,
            payload.vehicleModel,
            JSON.stringify(payload.intents),
            JSON.stringify(payload.answers),
            payload.jumpCount,
            JSON.stringify(payload.jumpPath),
            nextScreenshot,
            prizeReserved,
            receiptToken,
            campaignVersion,
            consentVersion,
            now,
            now,
            existing.id,
          );

        const updated = this.db
          .prepare('SELECT * FROM leads WHERE id = ?')
          .get(existing.id) as unknown as LeadDbRow;

        this.db.exec('COMMIT');
        return {
          lead: this.mapPublicReceipt(updated),
          receiptToken,
          duplicatePhone: true,
          campaignStatus: this.getCampaignStatus(),
        };
      }

      const claimedRow = this.db
        .prepare('SELECT COUNT(*) AS cnt FROM leads WHERE prize_reserved = 1')
        .get() as { cnt: number };
      const wantsPrize = payload.intents.includes('prize_claim');
      const prizeReserved =
        wantsPrize && Number(claimedRow.cnt) < CAMPAIGN_CONFIG.totalQuota ? 1 : 0;

      let leadNo = this.generateLeadNo();
      while (this.db.prepare('SELECT 1 FROM leads WHERE lead_no = ?').get(leadNo)) {
        leadNo = this.generateLeadNo();
      }
      const receiptToken = this.generateReceiptToken();

      const info = this.db
        .prepare(`
          INSERT INTO leads (
            lead_no, receipt_token, session_id, name, phone, province, city, dealer,
            sheep_type, vehicle_model, intents_json, answers_json,
            jump_count, jump_path_json, screenshot_data_url, prize_reserved,
            prize_verified, campaign_version, consent_version, consent_at,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
        `)
        .run(
          leadNo,
          receiptToken,
          payload.sessionId,
          payload.name,
          payload.phone,
          payload.province,
          payload.city,
          payload.dealer,
          payload.sheepType,
          payload.vehicleModel,
          JSON.stringify(payload.intents),
          JSON.stringify(payload.answers),
          payload.jumpCount,
          JSON.stringify(payload.jumpPath),
          payload.shareScreenshotDataUrl ?? null,
          prizeReserved,
          campaignVersion,
          consentVersion,
          now,
          now,
          now,
        );

      const inserted = this.db
        .prepare('SELECT * FROM leads WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as unknown as LeadDbRow;

      this.db.exec('COMMIT');
      return {
        lead: this.mapPublicReceipt(inserted),
        receiptToken,
        duplicatePhone: false,
        campaignStatus: this.getCampaignStatus(),
      };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getPublicReceipt(
    leadNo: string,
    credential: { receiptToken?: string; sessionId?: string },
  ): PublicReceiptOutcome {
    const row = this.db
      .prepare('SELECT * FROM leads WHERE lead_no = ?')
      .get(leadNo) as unknown as LeadDbRow | undefined;
    if (!row) {
      return { ok: false, reason: 'not_found' };
    }

    const tokenMatched =
      Boolean(credential.receiptToken) &&
      Boolean(row.receipt_token) &&
      timingSafeStringEqual(credential.receiptToken!, row.receipt_token);

    const sessionMatched =
      Boolean(credential.sessionId) &&
      timingSafeStringEqual(credential.sessionId!, row.session_id);

    if (!tokenMatched && !sessionMatched) {
      return { ok: false, reason: 'forbidden' };
    }

    return { ok: true, lead: this.mapPublicReceipt(row) };
  }

  private buildWhereClause(filters?: LeadFilterParams): {
    whereSql: string;
    params: (string | number)[];
  } {
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (filters?.sheepType && filters.sheepType !== 'all') {
      clauses.push('sheep_type = ?');
      params.push(filters.sheepType);
    }
    if (filters?.vehicleModel && filters.vehicleModel !== 'all') {
      clauses.push('vehicle_model = ?');
      params.push(filters.vehicleModel);
    }
    if (filters?.prizeStatus && filters.prizeStatus !== 'all') {
      if (filters.prizeStatus === 'reserved') {
        clauses.push('prize_reserved = 1 AND prize_verified = 0');
      } else if (filters.prizeStatus === 'verified') {
        clauses.push('prize_verified = 1');
      } else if (filters.prizeStatus === 'normal') {
        clauses.push('prize_reserved = 0');
      }
    }
    if (filters?.q && filters.q.trim()) {
      const keyword = `%${filters.q.trim()}%`;
      clauses.push('(name LIKE ? OR phone LIKE ? OR lead_no LIKE ? OR city LIKE ? OR dealer LIKE ?)');
      params.push(keyword, keyword, keyword, keyword, keyword);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    return { whereSql, params };
  }

  listLeadsPage(
    filters?: LeadFilterParams & { page?: number; pageSize?: number },
  ): AdminLeadListResponse {
    const { whereSql, params } = this.buildWhereClause(filters);
    const countRow = this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM leads ${whereSql}`)
      .get(...params) as { cnt: number };
    const total = Number(countRow?.cnt ?? 0);

    const pageSize = Math.max(1, Math.min(100, Math.floor(filters?.pageSize ?? 20)));
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.max(1, Math.min(totalPages, Math.floor(filters?.page ?? 1)));
    const offset = (page - 1) * pageSize;

    const rows = this.db
      .prepare(
        `SELECT * FROM leads ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, pageSize, offset) as unknown as LeadDbRow[];

    return {
      ok: true,
      total,
      page,
      pageSize,
      totalPages,
      leads: rows.map((row) => this.mapLeadRow(row, false)),
    };
  }

  listAllLeadsForExport(filters?: LeadFilterParams): LeadRecord[] {
    const { whereSql, params } = this.buildWhereClause(filters);
    const rows = this.db
      .prepare(`SELECT * FROM leads ${whereSql} ORDER BY created_at DESC, id DESC`)
      .all(...params) as unknown as LeadDbRow[];
    return rows.map((row) => this.mapLeadRow(row, true));
  }

  verifyLeadPrize(
    leadNo: string,
    action: 'verify' | 'unverify',
    adminUsername: string,
    note?: string,
  ): VerifyPrizeOutcome {
    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare('SELECT * FROM leads WHERE lead_no = ?')
        .get(leadNo) as unknown as LeadDbRow | undefined;

      if (!existing) {
        this.db.exec('ROLLBACK');
        return { ok: false, status: 404, error: '未找到对应留资记录' };
      }

      if (existing.prize_reserved !== 1) {
        this.db.exec('ROLLBACK');
        return {
          ok: false,
          status: 400,
          error: '该记录未锁定限量抽绳包名额，无法进行核销操作',
        };
      }

      if (action === 'verify') {
        if (existing.prize_verified === 1) {
          this.db.exec('ROLLBACK');
          return {
            ok: false,
            status: 409,
            error: '该登记编号已完成核销，请勿重复发放奖品',
          };
        }
        this.db
          .prepare(`
            UPDATE leads
            SET prize_verified = 1,
                verified_at = ?,
                verified_by = ?,
                verify_note = ?,
                updated_at = ?
            WHERE id = ?
          `)
          .run(now, adminUsername, note?.trim() || null, now, existing.id);
      } else {
        this.db
          .prepare(`
            UPDATE leads
            SET prize_verified = 0,
                verified_at = NULL,
                verified_by = NULL,
                verify_note = NULL,
                updated_at = ?
            WHERE id = ?
          `)
          .run(now, existing.id);
      }

      const updated = this.db
        .prepare('SELECT * FROM leads WHERE id = ?')
        .get(existing.id) as unknown as LeadDbRow;

      this.db.exec('COMMIT');
      return {
        ok: true,
        lead: this.mapLeadRow(updated, false),
        campaignStatus: this.getCampaignStatus(),
      };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getFunnelStats(): FunnelStatsResponse {
    const campaignStatus = this.getCampaignStatus();

    const totalLeadsRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM leads')
      .get() as { cnt: number };

    const stageRows = this.db
      .prepare(`
        SELECT to_stage AS stage, COUNT(DISTINCT session_id) AS cnt
        FROM jump_events
        GROUP BY to_stage
      `)
      .all() as unknown as { stage: string; cnt: number }[];

    const stageCounts: Record<string, number> = {
      article: 0,
      home: 0,
      quiz: 0,
      result: 0,
      share: 0,
      lead: 0,
      success: 0,
    };
    for (const row of stageRows) {
      stageCounts[row.stage] = Number(row.cnt);
    }

    const sheepRows = this.db
      .prepare(`
        SELECT sheep_type AS sheepType, COUNT(*) AS cnt
        FROM leads
        GROUP BY sheep_type
      `)
      .all() as unknown as { sheepType: SheepTypeId; cnt: number }[];

    const sheepDistribution: Record<SheepTypeId, number> = {
      vibe: 0,
      explorer: 0,
      racer: 0,
      steady: 0,
    };
    for (const row of sheepRows) {
      if ((SHEEP_TYPE_ORDER as readonly string[]).includes(row.sheepType)) {
        sheepDistribution[row.sheepType] = Number(row.cnt);
      }
    }

    const vehicleRows = this.db
      .prepare(`
        SELECT vehicle_model AS vehicleModel, COUNT(*) AS cnt
        FROM leads
        GROUP BY vehicle_model
      `)
      .all() as unknown as { vehicleModel: string; cnt: number }[];

    const vehicleDistribution: Record<string, number> = {};
    for (const row of vehicleRows) {
      vehicleDistribution[row.vehicleModel] = Number(row.cnt);
    }

    const totalJumpEventsRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM jump_events')
      .get() as { cnt: number };

    const uniqueSessionsRow = this.db
      .prepare('SELECT COUNT(DISTINCT session_id) AS cnt FROM jump_events')
      .get() as { cnt: number };

    const fivePlusRow = this.db
      .prepare(`
        SELECT COUNT(*) AS cnt FROM (
          SELECT session_id, MAX(jump_index) AS max_jump
          FROM jump_events
          GROUP BY session_id
          HAVING max_jump >= 5
        )
      `)
      .get() as { cnt: number };

    return {
      campaignStatus,
      stageCounts,
      sheepDistribution,
      vehicleDistribution,
      totalJumpEvents: Number(totalJumpEventsRow?.cnt ?? 0),
      uniqueSessions: Number(uniqueSessionsRow?.cnt ?? 0),
      fivePlusJumpSessions: Number(fivePlusRow?.cnt ?? 0),
      totalLeads: Number(totalLeadsRow?.cnt ?? 0),
    };
  }

  close(): void {
    this.db.close();
  }
}
