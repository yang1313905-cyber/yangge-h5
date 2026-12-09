import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CAMPAIGN_CONFIG, SHEEP_PERSONAS, SHEEP_TYPE_ORDER } from '../shared/quizConfig.ts';
import type {
  CampaignStatusResponse,
  FunnelStatsResponse,
  JumpEventPayload,
  LeadIntent,
  LeadRecord,
  LeadSubmissionPayload,
  SheepTypeId,
} from '../shared/types.ts';
import { maskPhone } from './validation.ts';

interface LeadDbRow {
  id: number;
  lead_no: string;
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
  created_at: string;
  updated_at: string;
}

export interface UpsertLeadResult {
  lead: LeadRecord;
  duplicatePhone: boolean;
  campaignStatus: CampaignStatusResponse;
}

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
  }

  private mapRow(row: LeadDbRow, includeRawPhone = false): LeadRecord {
    const intents = JSON.parse(row.intents_json) as LeadIntent[];
    const answers = JSON.parse(row.answers_json) as SheepTypeId[];
    const jumpPath = JSON.parse(row.jump_path_json) as string[];
    const persona = SHEEP_PERSONAS[row.sheep_type];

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
      sheepName: persona ? persona.name : row.sheep_type,
      vehicleModel: row.vehicle_model,
      intents,
      answers,
      jumpCount: row.jump_count,
      jumpPath,
      hasScreenshot: Boolean(row.screenshot_data_url),
      prizeReserved: row.prize_reserved === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private generateLeadNo(): string {
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `SH2027-${suffix}`;
  }

  recordJumpEvent(payload: JumpEventPayload): void {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO jump_events (session_id, from_stage, to_stage, route, jump_index, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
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
    const remainingQuota = Math.max(0, CAMPAIGN_CONFIG.totalQuota - claimedCount);

    return {
      totalQuota: CAMPAIGN_CONFIG.totalQuota,
      claimedCount,
      remainingQuota,
      likesRequired: CAMPAIGN_CONFIG.likesRequired,
      prizeName: CAMPAIGN_CONFIG.prizeName,
      totalParticipants: Number(sessionRow?.cnt ?? 0),
      isQuotaExhausted: remainingQuota <= 0,
    };
  }

  upsertLead(payload: LeadSubmissionPayload): UpsertLeadResult {
    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare('SELECT * FROM leads WHERE phone = ?')
        .get(payload.phone) as LeadDbRow | undefined;

      if (existing) {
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
            now,
            existing.id,
          );

        const updated = this.db
          .prepare('SELECT * FROM leads WHERE id = ?')
          .get(existing.id) as unknown as LeadDbRow;

        this.db.exec('COMMIT');
        return {
          lead: this.mapRow(updated, false),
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

      const info = this.db
        .prepare(`
          INSERT INTO leads (
            lead_no, session_id, name, phone, province, city, dealer,
            sheep_type, vehicle_model, intents_json, answers_json,
            jump_count, jump_path_json, screenshot_data_url, prize_reserved,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          leadNo,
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
          now,
          now,
        );

      const inserted = this.db
        .prepare('SELECT * FROM leads WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as unknown as LeadDbRow;

      this.db.exec('COMMIT');
      return {
        lead: this.mapRow(inserted, false),
        duplicatePhone: false,
        campaignStatus: this.getCampaignStatus(),
      };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getLeadByNo(leadNo: string): LeadRecord | null {
    const row = this.db
      .prepare('SELECT * FROM leads WHERE lead_no = ?')
      .get(leadNo) as LeadDbRow | undefined;
    return row ? this.mapRow(row, false) : null;
  }

  listLeads(filters?: {
    sheepType?: string;
    vehicleModel?: string;
    q?: string;
    includeRawPhone?: boolean;
  }): LeadRecord[] {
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
    if (filters?.q && filters.q.trim()) {
      const keyword = `%${filters.q.trim()}%`;
      clauses.push('(name LIKE ? OR phone LIKE ? OR lead_no LIKE ? OR city LIKE ? OR dealer LIKE ?)');
      params.push(keyword, keyword, keyword, keyword, keyword);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM leads ${whereSql} ORDER BY created_at DESC LIMIT 500`)
      .all(...params) as unknown as LeadDbRow[];

    return rows.map((row) => this.mapRow(row, Boolean(filters?.includeRawPhone)));
  }

  getFunnelStats(): FunnelStatsResponse {
    const campaignStatus = this.getCampaignStatus();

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
    };
  }

  close(): void {
    this.db.close();
  }
}
