import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { LeadIntent } from '../shared/types.ts';
import { CampaignDatabase } from './db.ts';
import {
  escapeCsvCell,
  validateJumpEventPayload,
  validateLeadPayload,
} from './validation.ts';

const MAX_BODY_BYTES = 2_200_000;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const INTENT_LABELS: Record<LeadIntent, string> = {
  prize_claim: '集赞10个领黑色抽绳包',
  test_ride: '预约门店试驾品鉴',
  limited_edition_notify: '获取羊年限定版首发通知',
};

function sendJson(res: http.ServerResponse, status: number, data: unknown): void {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(payload);
}

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('请求体超过限制（最大 2MB）'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf-8').trim();
      if (!text) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(Object.assign(new Error('JSON 解析失败'), { statusCode: 400 }));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

function serveStaticFile(
  staticDir: string,
  pathname: string,
  res: http.ServerResponse,
): boolean {
  const resolvedStaticRoot = path.resolve(staticDir);
  if (!fs.existsSync(resolvedStaticRoot)) {
    return false;
  }

  let relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  try {
    relativePath = decodeURIComponent(relativePath);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return true;
  }

  let candidate = path.resolve(resolvedStaticRoot, relativePath);
  if (!candidate.startsWith(resolvedStaticRoot + path.sep) && candidate !== resolvedStaticRoot) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }

  if (!fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
    // 带明确扩展名但缺失的静态资源直接 404，避免误返回 index.html
    if (path.extname(relativePath)) {
      return false;
    }
    candidate = path.join(resolvedStaticRoot, 'index.html');
    if (!fs.existsSync(candidate)) {
      return false;
    }
  }

  const ext = path.extname(candidate).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(candidate).pipe(res);
  return true;
}

export interface CreateAppOptions {
  dbPath: string;
  staticDir?: string;
}

export function createCampaignServer(options: CreateAppOptions): {
  server: http.Server;
  db: CampaignDatabase;
} {
  const db = new CampaignDatabase(options.dbPath);

  const server = http.createServer(async (req, res) => {
    try {
      const method = req.method ?? 'GET';
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const pathname = url.pathname;

      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, { ok: true, service: 'sundiro-honda-yangge-h5' });
        return;
      }

      if (pathname === '/api/campaign/status' && method === 'GET') {
        sendJson(res, 200, db.getCampaignStatus());
        return;
      }

      if (pathname === '/api/analytics/jump' && method === 'POST') {
        const raw = await readJsonBody(req);
        const validation = validateJumpEventPayload(raw);
        if (!validation.ok) {
          sendJson(res, 400, { ok: false, error: validation.error });
          return;
        }
        db.recordJumpEvent(validation.data);
        sendJson(res, 201, { ok: true });
        return;
      }

      if (pathname === '/api/leads' && method === 'POST') {
        const raw = await readJsonBody(req);
        const validation = validateLeadPayload(raw);
        if (!validation.ok) {
          sendJson(res, 400, {
            ok: false,
            error: validation.error,
            field: validation.field,
          });
          return;
        }
        const result = db.upsertLead(validation.data);
        sendJson(res, result.duplicatePhone ? 200 : 201, {
          ok: true,
          lead: result.lead,
          duplicatePhone: result.duplicatePhone,
          message: result.duplicatePhone
            ? '该手机号已完成登记，已为您更新最新意向信息并保留原领奖编号'
            : result.lead.prizeReserved
              ? '留资登记成功！已为您锁定限量黑色抽绳包核验资格，集赞满10个即可兑奖'
              : '留资登记成功！我们会尽快安排当地新大洲本田体验店与您联系',
          campaignStatus: result.campaignStatus,
        });
        return;
      }

      const leadDetailMatch = pathname.match(/^\/api\/leads\/(SH2027-[A-F0-9]{6})$/);
      if (leadDetailMatch && method === 'GET') {
        const lead = db.getLeadByNo(leadDetailMatch[1]);
        if (!lead) {
          sendJson(res, 404, { ok: false, error: '未找到对应登记凭证' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          lead,
          campaignStatus: db.getCampaignStatus(),
        });
        return;
      }

      if (pathname === '/api/admin/stats' && method === 'GET') {
        sendJson(res, 200, db.getFunnelStats());
        return;
      }

      if (pathname === '/api/admin/leads' && method === 'GET') {
        const leads = db.listLeads({
          sheepType: url.searchParams.get('sheepType') ?? undefined,
          vehicleModel: url.searchParams.get('vehicleModel') ?? undefined,
          q: url.searchParams.get('q') ?? undefined,
          includeRawPhone: false,
        });
        sendJson(res, 200, {
          ok: true,
          total: leads.length,
          leads,
        });
        return;
      }

      if (pathname === '/api/admin/export.csv' && method === 'GET') {
        const leads = db.listLeads({
          sheepType: url.searchParams.get('sheepType') ?? undefined,
          vehicleModel: url.searchParams.get('vehicleModel') ?? undefined,
          q: url.searchParams.get('q') ?? undefined,
          includeRawPhone: true,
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
          headers.map(escapeCsvCell).join(','),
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
              .map(escapeCsvCell)
              .join(','),
          ),
        ];

        const csvWithBom = `\uFEFF${lines.join('\r\n')}`;
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="sundiro-honda-yangge-leads.csv"',
          'Cache-Control': 'no-store',
        });
        res.end(csvWithBom);
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: '接口不存在' });
        return;
      }

      if (options.staticDir && (method === 'GET' || method === 'HEAD')) {
        const served = serveStaticFile(options.staticDir, pathname, res);
        if (served) {
          return;
        }
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
    } catch (error) {
      const err = error as Error & { statusCode?: number };
      const status = err.statusCode ?? 500;
      sendJson(res, status, {
        ok: false,
        error: status >= 500 ? '服务器内部异常，请稍后再试' : err.message,
      });
    }
  });

  return { server, db };
}
