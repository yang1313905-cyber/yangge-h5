import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createCampaignServer } from '../server/app.ts';

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangge-h5-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const { server, db } = createCampaignServer({ dbPath });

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

test('全链路跳转埋点 + 留资落库 + 重复手机号幂等 + 脱敏查询 + CSV防注入导出', async () => {
  const { baseUrl, cleanup } = await startTestServer();
  try {
    // 1. 初始状态名额应为 100
    const statusRes1 = await fetch(`${baseUrl}/api/campaign/status`);
    assert.equal(statusRes1.status, 200);
    const status1 = (await statusRes1.json()) as {
      totalQuota: number;
      remainingQuota: number;
      claimedCount: number;
    };
    assert.equal(status1.totalQuota, 100);
    assert.equal(status1.remainingQuota, 100);
    assert.equal(status1.claimedCount, 0);

    // 2. 模拟 5 次主链路跳转埋点上报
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

    // 3. 首次合法留资提交（包含安全 PNG Base64 截图）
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
      lead: {
        leadNo: string;
        phone: string;
        phoneMasked: string;
        prizeReserved: boolean;
        hasScreenshot: boolean;
      };
      campaignStatus: { remainingQuota: number; claimedCount: number };
    };
    assert.equal(created.ok, true);
    assert.equal(created.duplicatePhone, false);
    assert.match(created.lead.leadNo, /^SH2027-[A-F0-9]{6}$/);
    assert.equal(created.lead.phone, '138****5678');
    assert.equal(created.lead.prizeReserved, true);
    assert.equal(created.lead.hasScreenshot, true);
    assert.equal(created.campaignStatus.claimedCount, 1);
    assert.equal(created.campaignStatus.remainingQuota, 99);

    // 4. 同手机号二次提交：不重复扣名额、保留原 leadNo
    const dupRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        name: '=SUM(A1:A2)', // 同时测试 CSV 公式注入防御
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
    assert.equal(dupData.campaignStatus.claimedCount, 1, '同手机号重复提交不可重复扣减奖品名额');
    assert.equal(dupData.campaignStatus.remainingQuota, 99);

    // 5. 按编号查询凭证（手机号保持脱敏）
    const detailRes = await fetch(`${baseUrl}/api/leads/${created.lead.leadNo}`);
    assert.equal(detailRes.status, 200);
    const detailData = (await detailRes.json()) as {
      ok: boolean;
      lead: { phone: string; vehicleModel: string };
    };
    assert.equal(detailData.lead.phone, '138****5678');
    assert.equal(detailData.lead.vehicleModel, '新大洲本田 NS125LA');

    // 6. 漏斗统计验证
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`);
    assert.equal(statsRes.status, 200);
    const stats = (await statsRes.json()) as {
      fivePlusJumpSessions: number;
      stageCounts: Record<string, number>;
    };
    assert.equal(stats.fivePlusJumpSessions, 1);
    assert.equal(stats.stageCounts.home, 1);
    assert.equal(stats.stageCounts.success, 1);

    // 7. CSV 导出验证（校验原始字节含 UTF-8 BOM 且公式前缀已安全加单引号）
    const csvRes = await fetch(`${baseUrl}/api/admin/export.csv`);
    assert.equal(csvRes.status, 200);
    const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
    assert.deepEqual(Array.from(csvBytes.slice(0, 3)), [0xef, 0xbb, 0xbf], 'CSV 必须以 UTF-8 BOM 开头');
    const csvText = new TextDecoder('utf-8').decode(csvBytes);
    assert.ok(csvText.startsWith('登记编号,姓名,手机号'));
    assert.ok(csvText.includes(`'=SUM(A1:A2)`), '公式注入字符必须被安全转义');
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

test('限量 100 只黑色抽绳包名额硬边界：第 101 人留资成功但不超卖奖品', async () => {
  const { baseUrl, cleanup } = await startTestServer();
  try {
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
        lead: { prizeReserved: boolean };
        campaignStatus: { remainingQuota: number; claimedCount: number };
      };

      if (i <= 100) {
        assert.equal(data.lead.prizeReserved, true);
        assert.equal(data.campaignStatus.claimedCount, i);
        assert.equal(data.campaignStatus.remainingQuota, 100 - i);
      } else {
        assert.equal(data.lead.prizeReserved, false, '第101位用户不得超卖第101只抽绳包');
        assert.equal(data.campaignStatus.claimedCount, 100);
        assert.equal(data.campaignStatus.remainingQuota, 0);
      }
    }
  } finally {
    await cleanup();
  }
});
