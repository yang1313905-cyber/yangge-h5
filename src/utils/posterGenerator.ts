import { CAMPAIGN_CONFIG, SHEEP_PERSONAS } from '../../shared/quizConfig.ts';
import type { QuizScoreResult, SheepTypeId } from '../../shared/types.ts';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`图片加载失败: ${src}`));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const chars = Array.from(text);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const testLine = line + chars[i];
    if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.slice(0, -1)}…`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = chars[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

/**
 * 绘制基于种子文本的确定性高对比二维码视觉矩阵（用于海报与公众号引导演示）
 */
function drawStyledQrMatrix(
  ctx: CanvasRenderingContext2D,
  seed: string,
  x: number,
  y: number,
  size: number,
): void {
  const grid = 21;
  const cell = size / grid;

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, x - 8, y - 8, size + 16, size + 16, 12);
  ctx.fill();

  const drawFinder = (gx: number, gy: number) => {
    ctx.fillStyle = '#1B2234';
    ctx.fillRect(x + gx * cell, y + gy * cell, cell * 7, cell * 7);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + (gx + 1) * cell, y + (gy + 1) * cell, cell * 5, cell * 5);
    ctx.fillStyle = '#E60012';
    ctx.fillRect(x + (gx + 2) * cell, y + (gy + 2) * cell, cell * 3, cell * 3);
  };

  drawFinder(0, 0);
  drawFinder(grid - 7, 0);
  drawFinder(0, grid - 7);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  ctx.fillStyle = '#1B2234';
  for (let r = 0; r < grid; r += 1) {
    for (let c = 0; c < grid; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= grid - 8;
      const inBottomLeft = r >= grid - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) {
        continue;
      }
      const bit = ((hash ^ (r * 73 + c * 31)) >>> ((r + c) % 13)) & 1;
      if (bit === 1 || (r === 6 && c % 2 === 0) || (c === 6 && r % 2 === 0)) {
        ctx.fillRect(
          x + c * cell + 0.4,
          y + r * cell + 0.4,
          Math.max(1, cell - 0.8),
          Math.max(1, cell - 0.8),
        );
      }
    }
  }
}

export async function generateSharePosterDataUrl(params: {
  sheepType: SheepTypeId;
  scoreResult: QuizScoreResult;
  nickname?: string;
  remainingQuota?: number;
}): Promise<string> {
  const persona = SHEEP_PERSONAS[params.sheepType];
  const width = 750;
  const height = 1280;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前浏览器不支持 Canvas 海报生成');
  }

  // 1. 暖红国潮新年渐变背景
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#E60012');
  bgGrad.addColorStop(0.32, '#C80010');
  bgGrad.addColorStop(0.68, '#9F0817');
  bgGrad.addColorStop(1, '#1B2234');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 装饰光圈
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#FFD66B';
  ctx.beginPath();
  ctx.arc(640, 120, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(90, 420, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. 顶部品牌栏
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('HONDA  新大洲本田', 46, 70);

  // 顶部年份徽章
  drawRoundedRect(ctx, 496, 40, 208, 42, 21);
  ctx.fillStyle = 'rgba(255, 240, 194, 0.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 216, 117, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FFE49E';
  ctx.font = '700 21px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('2027 羊年「羊格」测试', 600, 68);
  ctx.textAlign = 'left';

  // 用户署名标题
  const displayTitle = params.nickname?.trim()
    ? `${params.nickname.trim()} 的 2027 本命羊格`
    : '我的 2027 丁未羊年本命羊格';
  ctx.fillStyle = '#FFF5D6';
  ctx.font = '700 28px "PingFang SC", sans-serif';
  ctx.fillText(displayTitle, 46, 122);

  // 3. 主卡片（奶油宣纸白底）
  const cardX = 36;
  const cardY = 148;
  const cardW = width - 72;
  const cardH = 874;
  ctx.save();
  ctx.shadowColor = 'rgba(18, 12, 16, 0.32)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#FFF9F0';
  ctx.fill();
  ctx.restore();

  // 卡片内顶栏标签
  drawRoundedRect(ctx, cardX + 32, cardY + 28, 168, 42, 21);
  ctx.fillStyle = persona.themeColor;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(persona.mbtiCode, cardX + 32 + 84, cardY + 57);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#8C5E2A';
  ctx.font = '700 22px "PingFang SC", sans-serif';
  ctx.fillText(`车型契合度 ${params.scoreResult.matchPercentage}%`, cardX + 216, cardY + 57);

  // 羊格大称号
  ctx.fillStyle = '#1B2234';
  ctx.font = '900 56px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(persona.name, cardX + 32, cardY + 134);

  ctx.fillStyle = '#6A7185';
  ctx.font = '600 24px "PingFang SC", sans-serif';
  ctx.fillText(persona.badgeTitle, cardX + 32, cardY + 172);

  // 右侧圆形羊格 IP 插画
  const avatarSize = 248;
  const avatarX = cardX + cardW - avatarSize - 28;
  const avatarY = cardY + 26;
  try {
    const avatarImg = await loadImage(persona.avatarUrl);
    ctx.save();
    drawRoundedRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 28);
    ctx.clip();
    ctx.drawImage(avatarImg, avatarX, avatarY, avatarSize, avatarSize);
    ctx.restore();
    drawRoundedRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 28);
    ctx.strokeStyle = 'rgba(230, 0, 18, 0.18)';
    ctx.lineWidth = 3;
    ctx.stroke();
  } catch {
    drawRoundedRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 28);
    ctx.fillStyle = persona.softBg;
    ctx.fill();
  }

  // 三个关键词胶囊
  let tagX = cardX + 32;
  const tagY = cardY + 198;
  ctx.font = '700 21px "PingFang SC", sans-serif';
  for (const tag of persona.shortTags) {
    const label = `# ${tag}`;
    const w = ctx.measureText(label).width + 26;
    if (tagX + w < avatarX - 10) {
      drawRoundedRect(ctx, tagX, tagY, w, 38, 19);
      ctx.fillStyle = persona.softBg;
      ctx.fill();
      ctx.fillStyle = persona.themeColor;
      ctx.fillText(label, tagX + 13, tagY + 26);
      tagX += w + 10;
    }
  }

  // 4. 新年上上签卡片
  const fortuneY = cardY + 296;
  drawRoundedRect(ctx, cardX + 28, fortuneY, cardW - 56, 152, 22);
  ctx.fillStyle = '#FFF1D4';
  ctx.fill();
  ctx.strokeStyle = '#F2C56D';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#B84A00';
  ctx.font = '800 24px "PingFang SC", sans-serif';
  ctx.fillText(`🧧 2027 新年运势 · ${persona.fortuneTitle}`, cardX + 52, fortuneY + 42);

  ctx.fillStyle = '#7A4212';
  ctx.font = '600 21px "PingFang SC", sans-serif';
  drawWrappedText(ctx, persona.fortuneDesc, cardX + 52, fortuneY + 80, cardW - 104, 32, 2);

  // 5. 四维属性条
  const barStartY = fortuneY + 184;
  ctx.fillStyle = '#1B2234';
  ctx.font = '800 23px "PingFang SC", sans-serif';
  ctx.fillText('我的羊格四维能量值', cardX + 32, barStartY);

  params.scoreResult.dimensions.forEach((dim, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const bx = cardX + 32 + col * 314;
    const by = barStartY + 26 + row * 56;
    const barW = 290;

    ctx.fillStyle = '#4B5568';
    ctx.font = '600 20px "PingFang SC", sans-serif';
    ctx.fillText(dim.label, bx, by + 18);

    ctx.fillStyle = persona.themeColor;
    ctx.font = '800 20px "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${dim.score}%`, bx + barW, by + 18);
    ctx.textAlign = 'left';

    drawRoundedRect(ctx, bx, by + 28, barW, 12, 6);
    ctx.fillStyle = '#ECE4D8';
    ctx.fill();

    drawRoundedRect(ctx, bx, by + 28, (barW * dim.score) / 100, 12, 6);
    ctx.fillStyle = persona.themeColor;
    ctx.fill();
  });

  // 6. 匹配本命车型软植入区
  const vehicleY = barStartY + 158;
  drawRoundedRect(ctx, cardX + 28, vehicleY, cardW - 56, 200, 24);
  const vehGrad = ctx.createLinearGradient(cardX + 28, vehicleY, cardX + cardW - 28, vehicleY + 200);
  vehGrad.addColorStop(0, '#1B2234');
  vehGrad.addColorStop(1, '#2D3752');
  ctx.fillStyle = vehGrad;
  ctx.fill();

  ctx.fillStyle = '#FFD66B';
  ctx.font = '700 20px "PingFang SC", sans-serif';
  ctx.fillText(`本命座驾匹配 · ${persona.vehicle.editionTag}`, cardX + 52, vehicleY + 40);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px "PingFang SC", sans-serif';
  ctx.fillText(persona.vehicle.modelName, cardX + 52, vehicleY + 86);

  ctx.fillStyle = '#D7DFEE';
  ctx.font = '500 21px "PingFang SC", sans-serif';
  drawWrappedText(ctx, persona.vehicle.matchReason, cardX + 52, vehicleY + 124, cardW - 104, 30, 2);

  // 7. 底部朋友圈集赞10个送黑色抽绳包 + 二维码区
  const footerY = cardY + cardH + 26;
  drawRoundedRect(ctx, cardX, footerY, cardW, 200, 26);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 150, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 左侧奖品文案
  ctx.fillStyle = '#FFE18D';
  ctx.font = '800 26px "PingFang SC", sans-serif';
  ctx.fillText(`🎁 转发朋友圈集赞 ${CAMPAIGN_CONFIG.likesRequired} 个`, cardX + 30, footerY + 54);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "PingFang SC", sans-serif';
  ctx.fillText(`送官方限量黑色抽绳包（${CAMPAIGN_CONFIG.totalQuota}只）`, cardX + 30, footerY + 94);

  ctx.fillStyle = '#E5E8F0';
  ctx.font = '500 20px "PingFang SC", sans-serif';
  const quotaText =
    typeof params.remainingQuota === 'number'
      ? `数量有限先到先得 · 当前余量 ${params.remainingQuota}/${CAMPAIGN_CONFIG.totalQuota} 只`
      : '数量有限，先到先得 · 扫码测出你的 2027 羊格';
  ctx.fillText(quotaText, cardX + 30, footerY + 136);

  ctx.fillStyle = '#FFB9BF';
  ctx.font = '600 18px "PingFang SC", sans-serif';
  ctx.fillText('关注「新大洲本田」公众号 · 参与互动领好礼', cardX + 30, footerY + 172);

  // 右侧二维码
  drawStyledQrMatrix(
    ctx,
    `sundiro-honda-yangge-2027-${params.sheepType}`,
    cardX + cardW - 156,
    footerY + 26,
    132,
  );

  ctx.fillStyle = '#FFF5D6';
  ctx.font = '600 16px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('扫码测羊格', cardX + cardW - 90, footerY + 184);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}
