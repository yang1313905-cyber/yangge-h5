import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createCampaignServer } from '../server/app.ts';

async function startTestServer(extra?: {
  withStaticDirs?: boolean;
  adminPassword?: string;
}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangge-h5-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');

  let h5StaticDir: string | undefined;
  let adminStaticDir: string | undefined;
  if (extra?.withStaticDirs) {
    h5StaticDir = path.join(tmpDir, 'h5');
    adminStaticDir = path.join(tmpDir, 'admin');
    fs.mkdirSync(h5StaticDir, { recursive: true });
    fs.mkdirSync(adminStaticDir, { recursive: true });
    fs.writeFileSync(path.join(h5StaticDir, 'index.html'), '<html><body>H5_PUBLIC_APP</body></html>');
    fs.writeFileSync(
      path.join(adminStaticDir, 'index.html'),
      '<html><body>ADMIN_PRIVATE_CONSOLE</body></html>',
    );
  }

  const { server, db } = createCampaignServer({
    dbPath,
    h5StaticDir,
    adminStaticDir,
    adminUsername: 'admin',
    adminPassword: extra?.adminPassword ?? 'TestPass!2027',
    adminTokenSecret: 'unit-test-secret-key-2027',
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const cleanup = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  };

  return { baseUrl, cleanup };
}

async function loginAsAdmin(baseUrl: string, password = 'TestPass!2027') {
  const res = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password }),
  });
  assert.equal(res.status, 200);
  const setCookie = res.headers.get('set-cookie') ?? '';
  const cookiePair = setCookie.split(';')[0];
  const data = (await res.json()) as {
    ok: boolean;
    token: string;
    admin: { username: string };
  };
  return { token: data.token, cookiePair, setCookie };
}

test('管理员鉴权门禁：未登录全部返回401、支持Cookie与Bearer登录、连续失败触发429限流', async () => {
  const { baseUrl, cleanup } = await startTestServer();
  try {
    // 1. 未登录访问所有管理接口一律 401
    for (const ep of [
      '/api/admin/session',
      '/api/admin/stats',
      '/api/admin/leads',
      '/api/admin/export.csv',
    ]) {
      const res = await fetch(`${baseUrl}${ep}`);
      assert.equal(res.status, 401, `未登录访问 ${ep} 必须返回 401`);
    }

    const unauthVerify = await fetch(`${baseUrl}/api/admin/leads/SH2027-ABCDEF/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify' }),
    });
    assert.equal(unauthVerify.status, 401);

    // 2. 正确登录同时签发 HttpOnly Cookie 与 Bearer Token
    const { token, cookiePair, setCookie } = await loginAsAdmin(baseUrl);
    assert.ok(setCookie.includes('HttpOnly'), 'Cookie 必须带 HttpOnly');
    assert.ok(setCookie.includes('SameSite=Lax'), 'Cookie 必须带 SameSite=Lax');

    const byCookie = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(byCookie.status, 200);

    const byBearer = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(byBearer.status, 200);

    // 3. 连续 10 次密码错误后第 11 次触发 429 限流（且伪造 X-Forwarded-For 无法绕过）
    for (let i = 1; i <= 10; i += 1) {
      const bad = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': `203.0.113.${i}`,
        },
        body: JSON.stringify({ username: 'admin', password: `wrong-${i}` }),
      });
      assert.equal(bad.status, 401);
    }
    const throttled = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '198.51.100.99',
      },
      body: JSON.stringify({ username: 'admin', password: 'TestPass!2027' }),
    });
    assert.equal(throttled.status, 429, '伪造 X-Forwarded-For 不得绕过 429 限流');
  } finally {
    await cleanup();
  }
});

test('全链路跳转埋点 + 留资落库 + 公开回执防越权 + 核销防重发 + 重复手机号幂等 + CSV防注入导出', async () => {
  const { baseUrl, cleanup } = await startTestServer();
  try {
    const { token } = await loginAsAdmin(baseUrl);
    const adminHeaders = { Authorization: `Bearer ${token}` };

    // 1. 模拟 5 次主链路跳转埋点上报
    const sessionId = 'sess_e2e_001';
    const jumps = [
      { fromStage: 'direct', toStage: 'home', route: '#/home', jumpIndex: 0 },
      { fromStage: 'home', toStage: 'quiz', route: '#/quiz/1', jumpIndex: 1 },
      { fromStage: 'quiz', toStage: 'result', route: '#/result/explorer', jumpIndex: 2 },
      { fromStage: 'result', toStage: 'share', route: '#/share/explorer', jumpIndex: 3 },
      { fromStage: 'share', toStage: 'lead', route: '#/lead/explorer', jumpIndex: 4 },
      { fromStage: 'lead', toStage: 'success', route: '#/success/SH2027-TEST', jumpIndex: 5 },
    ];
    for (const ev of jumps) {
      const res = await fetch(`${baseUrl}/api/analytics/jump`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, ...ev }),
      });
      assert.equal(res.status, 201);
    }

    // 2. 首次合法留资提交
    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const createRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        name: '林测试',
        phone: '13812345678',
        province: '上海市',
        city: '上海市',
        dealer: '新大洲本田上海青浦旗舰体验中心',
        sheepType: 'explorer',
        vehicleModel: '新大洲本田 NS150GX',
        intents: ['prize_claim', 'test_ride'],
        answers: ['explorer', 'explorer', 'explorer', 'vibe', 'racer', 'explorer'],
        jumpCount: 5,
        jumpPath: ['home', 'quiz:1', 'result', 'share', 'lead', 'success'],
        shareScreenshotDataUrl: tinyPngDataUrl,
        consentAccepted: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      ok: boolean;
      duplicatePhone: boolean;
      receiptToken: string;
      lead: {
        leadNo: string;
        phoneMasked: string;
        prizeReserved: boolean;
        prizeVerified: boolean;
        hasScreenshot: boolean;
      };
      campaignStatus: { remainingQuota: number; claimedCount: number; verifiedCount: number };
    };
    assert.equal(created.ok, true);
    assert.equal(created.duplicatePhone, false);
    assert.match(created.lead.leadNo, /^SH2027-[A-F0-9]{6}$/);
    assert.ok(created.receiptToken.length >= 16);
    assert.equal(created.lead.phoneMasked, '138****5678');
    assert.equal(created.lead.prizeReserved, true);
    assert.equal(created.lead.prizeVerified, false);
    assert.equal(created.campaignStatus.claimedCount, 1);
    assert.equal(created.campaignStatus.remainingQuota, 99);

    // 3. 公开回执防越权校验：无 token 403，错误 token 403，正确 token 200
    const noCredRes = await fetch(`${baseUrl}/api/leads/${created.lead.leadNo}`);
    assert.equal(noCredRes.status, 403);
    const badCredRes = await fetch(
      `${baseUrl}/api/leads/${created.lead.leadNo}?receiptToken=invalid-token`,
    );
    assert.equal(badCredRes.status, 403);
    const okCredRes = await fetch(
      `${baseUrl}/api/leads/${created.lead.leadNo}?receiptToken=${encodeURIComponent(created.receiptToken)}`,
    );
    assert.equal(okCredRes.status, 200);

    // 4. 管理员一次性核销 + 重复核销返回 409 + 撤销核销
    const verifyRes = await fetch(`${baseUrl}/api/admin/leads/${created.lead.leadNo}/verify`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', note: '朋友圈集满12赞，已寄出' }),
    });
    assert.equal(verifyRes.status, 200);
    const verified = (await verifyRes.json()) as {
      lead: { prizeVerified: boolean; verifiedBy: string; verifyNote: string };
      campaignStatus: { verifiedCount: number };
    };
    assert.equal(verified.lead.prizeVerified, true);
    assert.equal(verified.lead.verifiedBy, 'admin');
    assert.equal(verified.lead.verifyNote, '朋友圈集满12赞，已寄出');
    assert.equal(verified.campaignStatus.verifiedCount, 1);

    const dupVerifyRes = await fetch(`${baseUrl}/api/admin/leads/${created.lead.leadNo}/verify`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify' }),
    });
    assert.equal(dupVerifyRes.status, 409, '已核销记录禁止重复核销');

    const unverifyRes = await fetch(`${baseUrl}/api/admin/leads/${created.lead.leadNo}/verify`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'unverify' }),
    });
    assert.equal(unverifyRes.status, 200);
    const unverified = (await unverifyRes.json()) as {
      lead: { prizeVerified: boolean };
      campaignStatus: { verifiedCount: number };
    };
    assert.equal(unverified.lead.prizeVerified, false);
    assert.equal(unverified.campaignStatus.verifiedCount, 0);

    // 5a. 陌生会话使用他人手机号提交：返回 409 拒绝覆盖且不泄露原 receiptToken
    const hijackRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'sess_stranger_999',
        name: '冒充者',
        phone: '13812345678',
        province: '上海市',
        city: '上海市',
        dealer: '新大洲本田上海青浦旗舰体验中心',
        sheepType: 'racer',
        vehicleModel: '新大洲本田 NS125FX 裂刃',
        intents: ['prize_claim'],
        answers: ['racer', 'racer', 'racer', 'racer', 'racer', 'racer'],
        jumpCount: 5,
        jumpPath: ['home', 'lead', 'success'],
        consentAccepted: true,
      }),
    });
    assert.equal(hijackRes.status, 409, '跨会话不得凭手机号覆盖他人资料或套取回执凭证');

    // 5b. 同设备会话二次提交：不重复扣名额、保留原 leadNo 与 receiptToken
    const dupRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        name: '=SUM(A1:A2)',
        phone: '13812345678',
        province: '江苏省',
        city: '苏州市',
        dealer: '新大洲本田苏州太仓品牌体验店',
        sheepType: 'vibe',
        vehicleModel: '新大洲本田 NS125LA',
        intents: ['prize_claim'],
        answers: ['vibe', 'vibe', 'vibe', 'vibe', 'vibe', 'vibe'],
        jumpCount: 6,
        jumpPath: ['home', 'quiz:1', 'result', 'share', 'lead', 'success'],
        consentAccepted: true,
      }),
    });
    assert.equal(dupRes.status, 200);
    const dupData = (await dupRes.json()) as typeof created;
    assert.equal(dupData.duplicatePhone, true);
    assert.equal(dupData.lead.leadNo, created.lead.leadNo);
    assert.equal(dupData.receiptToken, created.receiptToken);
    assert.equal(dupData.campaignStatus.claimedCount, 1);

    // 6. 管理员查询统计与 CSV 导出（含 BOM 与公式转义）
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, { headers: adminHeaders });
    assert.equal(statsRes.status, 200);
    const stats = (await statsRes.json()) as {
      fivePlusJumpSessions: number;
      totalLeads: number;
    };
    assert.equal(stats.fivePlusJumpSessions, 1);
    assert.equal(stats.totalLeads, 1);

    const csvRes = await fetch(`${baseUrl}/api/admin/export.csv`, { headers: adminHeaders });
    assert.equal(csvRes.status, 200);
    const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
    assert.deepEqual(Array.from(csvBytes.slice(0, 3)), [0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder('utf-8').decode(csvBytes);
    assert.ok(csvText.startsWith('登记编号,姓名,手机号'));
    assert.ok(csvText.includes(`'=SUM(A1:A2)`));
  } finally {
    await cleanup();
  }
});

test('留资表单校验拦截非法手机号、未授权与非法SVG截图', async () => {
  const { baseUrl, cleanup } = await startTestServer();
  try {
    const basePayload = {
      sessionId: 'sess_invalid',
      name: '测试用户',
      phone: '13800138000',
      province: '上海市',
      city: '上海市',
      dealer: '新大洲本田上海青浦旗舰体验中心',
      sheepType: 'steady',
      vehicleModel: '新大洲本田 NS150ES',
      intents: ['prize_claim'],
      answers: ['steady', 'steady', 'steady', 'steady', 'steady', 'steady'],
      jumpCount: 5,
      jumpPath: ['home', 'quiz:1', 'result', 'share', 'lead', 'success'],
      consentAccepted: true,
    };

    const badPhoneRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...basePayload, phone: '12345' }),
    });
    assert.equal(badPhoneRes.status, 400);

    const noConsentRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...basePayload, consentAccepted: false }),
    });
    assert.equal(noConsentRes.status, 400);

    const badSvgRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        shareScreenshotDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      }),
    });
    assert.equal(badSvgRes.status, 400);
  } finally {
    await cleanup();
  }
});

test('限量 100 只抽绳包防超卖 + 非奖品记录禁止核销 + 后台分页与全量 CSV 无截断', async () => {
  const { baseUrl, cleanup } = await startTestServer();
  try {
    const { token } = await loginAsAdmin(baseUrl);
    const adminHeaders = { Authorization: `Bearer ${token}` };

    let leadNo101 = '';
    for (let i = 1; i <= 101; i += 1) {
      const phone = `139${String(i).padStart(8, '0')}`;
      const res = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: `sess_quota_${i}`,
          name: `车友${i}`,
          phone,
          province: '浙江省',
          city: '杭州市',
          dealer: '新大洲本田杭州萧山形象旗舰店',
          sheepType: 'racer',
          vehicleModel: '新大洲本田 NS125FX 裂刃',
          intents: ['prize_claim'],
          answers: ['racer', 'racer', 'racer', 'racer', 'racer', 'racer'],
          jumpCount: 5,
          jumpPath: ['home', 'quiz:1', 'result', 'share', 'lead', 'success'],
          consentAccepted: true,
        }),
      });
      assert.equal(res.status, 201);
      const data = (await res.json()) as {
        lead: { leadNo: string; prizeReserved: boolean };
        campaignStatus: { remainingQuota: number; claimedCount: number };
      };

      if (i <= 100) {
        assert.equal(data.lead.prizeReserved, true);
        assert.equal(data.campaignStatus.claimedCount, i);
      } else {
        leadNo101 = data.lead.leadNo;
        assert.equal(data.lead.prizeReserved, false);
        assert.equal(data.campaignStatus.claimedCount, 100);
        assert.equal(data.campaignStatus.remainingQuota, 0);
      }
    }

    // 第 101 人未锁定名额，核销应被拒绝返回 400
    const badVerify = await fetch(`${baseUrl}/api/admin/leads/${leadNo101}/verify`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify' }),
    });
    assert.equal(badVerify.status, 400);

    // 验证后台真分页
    const page1Res = await fetch(`${baseUrl}/api/admin/leads?page=1&pageSize=20`, {
      headers: adminHeaders,
    });
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as {
      total: number;
      page: number;
      totalPages: number;
      leads: unknown[];
    };
    assert.equal(page1.total, 101);
    assert.equal(page1.totalPages, 6);
    assert.equal(page1.leads.length, 20);

    // 验证按 prizeStatus=normal 精确筛选出第 101 人
    const normalRes = await fetch(`${baseUrl}/api/admin/leads?prizeStatus=normal`, {
      headers: adminHeaders,
    });
    const normalData = (await normalRes.json()) as { total: number };
    assert.equal(normalData.total, 1);

    // 验证全量导出包含全部 101 行数据（+1 行表头 = 102 行）
    const csvRes = await fetch(`${baseUrl}/api/admin/export.csv`, { headers: adminHeaders });
    const csvLines = (await csvRes.text()).trim().split('\r\n');
    assert.equal(csvLines.length, 102);
  } finally {
    await cleanup();
  }
});

test('双静态目录物理隔离：/ 托管 H5、/admin/ 托管独立管理员应用', async () => {
  const { baseUrl, cleanup } = await startTestServer({ withStaticDirs: true });
  try {
    const h5Res = await fetch(`${baseUrl}/`);
    assert.equal(h5Res.status, 200);
    const h5Html = await h5Res.text();
    assert.ok(h5Html.includes('H5_PUBLIC_APP'));
    assert.ok(!h5Html.includes('ADMIN_PRIVATE_CONSOLE'));

    const redirectRes = await fetch(`${baseUrl}/admin`, { redirect: 'manual' });
    assert.equal(redirectRes.status, 302);
    assert.equal(redirectRes.headers.get('location'), '/admin/');

    const adminRes = await fetch(`${baseUrl}/admin/`);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.headers.get('x-robots-tag'), 'noindex, nofollow');
    const adminHtml = await adminRes.text();
    assert.ok(adminHtml.includes('ADMIN_PRIVATE_CONSOLE'));
    assert.ok(!adminHtml.includes('H5_PUBLIC_APP'));
  } finally {
    await cleanup();
  }
});
