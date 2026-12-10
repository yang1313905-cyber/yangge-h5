import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { LeadIntent } from '../shared/types.ts';
import { AdminAuthService } from './auth.ts';
import { CampaignDatabase } from './db.ts';
import {
  escapeCsvCell,
  validateJumpEventPayload,
  validateLeadPayload,
  validateVerifyPrizePayload,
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

function sendJson(
  res: http.ServerResponse,
  status: number,
  data: unknown,
  extraHeaders?: Record<string, string>,
): void {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...(extraHeaders ?? {}),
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
  subPathname: string,
  method: string,
  res: http.ServerResponse,
  extraHeaders?: Record<string, string>,
): boolean {
  const resolvedStaticRoot = path.resolve(staticDir);
  if (!fs.existsSync(resolvedStaticRoot)) {
    return false;
  }

  let relativePath =
    subPathname === '/' || subPathname === '' ? 'index.html' : subPathname.replace(/^\/+/, '');
  try {
    relativePath = decodeURIComponent(relativePath);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return true;
  }

  if (relativePath.includes('\0') || relativePath.split(/[\\/]/).includes('..')) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }

  let candidate = path.resolve(resolvedStaticRoot, relativePath);
  if (!candidate.startsWith(resolvedStaticRoot + path.sep) && candidate !== resolvedStaticRoot) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }

  if (!fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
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
    ...(extraHeaders ?? {}),
  });
  if (method === 'HEAD') {
    res.end();
    return true;
  }
  fs.createReadStream(candidate).pipe(res);
  return true;
}

export interface CreateAppOptions {
  dbPath: string;
  h5StaticDir?: string;
  /** 兼容旧参数名，等价于 h5StaticDir */
  staticDir?: string;
  adminStaticDir?: string;
  adminUsername?: string;
  adminPassword?: string;
  adminTokenSecret?: string;
  cookieSecure?: boolean;
  trustProxy?: boolean;
}

export function createCampaignServer(options: CreateAppOptions): {
  server: http.Server;
  db: CampaignDatabase;
  auth: AdminAuthService;
} {
  const db = new CampaignDatabase(options.dbPath);
  const auth = new AdminAuthService({
    username: options.adminUsername ?? process.env.ADMIN_USERNAME ?? 'admin',
    password: options.adminPassword ?? process.env.ADMIN_PASSWORD ?? 'Honda2027!Admin',
    tokenSecret:
      options.adminTokenSecret ??
      process.env.ADMIN_TOKEN_SECRET ??
      crypto.randomBytes(32).toString('hex'),
    cookieSecure: options.cookieSecure ?? process.env.COOKIE_SECURE === 'true',
    trustProxy: options.trustProxy ?? process.env.TRUST_PROXY === 'true',
  });

  const h5Dir = options.h5StaticDir ?? options.staticDir;
  const adminDir = options.adminStaticDir;

  const server = http.createServer(async (req, res) => {
    try {
      const method = req.method ?? 'GET';
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const pathname = url.pathname;

      // ---------- 公开 C 端 API ----------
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
        if (result.verifiedLocked) {
          sendJson(res, 409, {
            ok: false,
            error: '该手机号已完成活动领奖核销，如需修改信息请联系官方公众号客服',
          });
          return;
        }
        if (result.crossSessionBlocked) {
          sendJson(res, 409, {
            ok: false,
            error: '该手机号已登记参与活动，请在原登记设备查看核销编号或联系官方公众号查询',
          });
          return;
        }
        sendJson(res, result.duplicatePhone ? 200 : 201, {
          ok: true,
          lead: result.lead,
          receiptToken: result.receiptToken,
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
        const receiptToken = url.searchParams.get('receiptToken') ?? undefined;
        const sessionId = url.searchParams.get('sessionId') ?? undefined;
        const outcome = db.getPublicReceipt(leadDetailMatch[1], { receiptToken, sessionId });
        if (!outcome.ok) {
          if (outcome.reason === 'not_found') {
            sendJson(res, 404, { ok: false, error: '未找到对应登记凭证' });
          } else {
            sendJson(res, 403, { ok: false, error: '凭证校验失败，请从原登记设备查看' });
          }
          return;
        }
        sendJson(res, 200, {
          ok: true,
          lead: outcome.lead,
          campaignStatus: db.getCampaignStatus(),
        });
        return;
      }

      // ---------- 管理员认证 API ----------
      if (pathname === '/api/admin/login' && method === 'POST') {
        const ip = auth.resolveClientIp(req);
        if (auth.isRateLimited(ip)) {
          sendJson(res, 429, {
            ok: false,
            error: '登录失败次数过多，请 15 分钟后再试',
          });
          return;
        }

        const raw = (await readJsonBody(req)) as Record<string, unknown>;
        const username = typeof raw?.username === 'string' ? raw.username : '';
        const password = typeof raw?.password === 'string' ? raw.password : '';

        if (!username || !password || !auth.verifyCredentials(username, password)) {
          auth.recordLoginFailure(ip);
          sendJson(res, 401, { ok: false, error: '管理员账号或口令错误' });
          return;
        }

        auth.clearLoginFailures(ip);
        const { token, expiresAt } = auth.issueToken(username.trim());
        sendJson(
          res,
          200,
          {
            ok: true,
            admin: { username: username.trim() },
            token,
            expiresAt,
          },
          { 'Set-Cookie': auth.buildSessionCookie(token) },
        );
        return;
      }

      if (pathname === '/api/admin/logout' && method === 'POST') {
        sendJson(res, 200, { ok: true }, { 'Set-Cookie': auth.buildClearCookie() });
        return;
      }

      if (pathname === '/api/admin/session' && method === 'GET') {
        const session = auth.authenticateRequest(req);
        if (!session) {
          sendJson(res, 401, { ok: false, authenticated: false, error: '未登录或会话已过期' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          authenticated: true,
          admin: { username: session.username },
          expiresAt: session.expiresAt,
        });
        return;
      }

      // ---------- 受保护的管理员数据 API ----------
      if (pathname.startsWith('/api/admin/')) {
        const session = auth.authenticateRequest(req);
        if (!session) {
          sendJson(res, 401, { ok: false, error: '请先登录管理员后台' });
          return;
        }

        if (pathname === '/api/admin/stats' && method === 'GET') {
          sendJson(res, 200, db.getFunnelStats());
          return;
        }

        if (pathname === '/api/admin/leads' && method === 'GET') {
          const page = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
          const pageSize = Number.parseInt(url.searchParams.get('pageSize') ?? '20', 10);
          const result = db.listLeadsPage({
            sheepType: url.searchParams.get('sheepType') ?? undefined,
            vehicleModel: url.searchParams.get('vehicleModel') ?? undefined,
            prizeStatus: url.searchParams.get('prizeStatus') ?? undefined,
            q: url.searchParams.get('q') ?? undefined,
            page: Number.isFinite(page) ? page : 1,
            pageSize: Number.isFinite(pageSize) ? pageSize : 20,
          });
          sendJson(res, 200, result);
          return;
        }

        const verifyMatch = pathname.match(/^\/api\/admin\/leads\/(SH2027-[A-F0-9]{6})\/verify$/);
        if (verifyMatch && method === 'POST') {
          const raw = await readJsonBody(req);
          const validation = validateVerifyPrizePayload(raw);
          if (!validation.ok) {
            sendJson(res, 400, { ok: false, error: validation.error });
            return;
          }
          const outcome = db.verifyLeadPrize(
            verifyMatch[1],
            validation.data.action,
            session.username,
            validation.data.note,
          );
          if (!outcome.ok) {
            sendJson(res, outcome.status, { ok: false, error: outcome.error });
            return;
          }
          sendJson(res, 200, outcome);
          return;
        }

        if (pathname === '/api/admin/export.csv' && method === 'GET') {
          const leads = db.listAllLeadsForExport({
            sheepType: url.searchParams.get('sheepType') ?? undefined,
            vehicleModel: url.searchParams.get('vehicleModel') ?? undefined,
            prizeStatus: url.searchParams.get('prizeStatus') ?? undefined,
            q: url.searchParams.get('q') ?? undefined,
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
            '核销状态',
            '核销时间',
            '核销人',
            '核销备注',
            '已传集赞截图',
            '活动版本',
            '同意隐私时间',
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
                lead.prizeVerified ? '已核销' : '未核销',
                lead.verifiedAt ?? '',
                lead.verifiedBy ?? '',
                lead.verifyNote ?? '',
                lead.hasScreenshot ? '是' : '否',
                lead.campaignVersion,
                lead.consentAt,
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
            'X-Content-Type-Options': 'nosniff',
          });
          res.end(csvWithBom);
          return;
        }

        sendJson(res, 404, { ok: false, error: '管理接口不存在' });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: '接口不存在' });
        return;
      }

      // ---------- 独立静态目录托管：/admin/ -> dist/admin，其余 -> dist/h5 ----------
      if (method === 'GET' || method === 'HEAD') {
        if (pathname === '/admin') {
          res.writeHead(302, { Location: '/admin/' });
          res.end();
          return;
        }

        if (pathname.startsWith('/admin/')) {
          if (adminDir) {
            const subPath = pathname.slice('/admin'.length) || '/';
            const servedAdmin = serveStaticFile(adminDir, subPath, method, res, {
              'X-Robots-Tag': 'noindex, nofollow',
            });
            if (servedAdmin) {
              return;
            }
          }
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Admin Not Found');
          return;
        }

        if (h5Dir) {
          const servedH5 = serveStaticFile(h5Dir, pathname, method, res);
          if (servedH5) {
            return;
          }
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

  return { server, db, auth };
}
