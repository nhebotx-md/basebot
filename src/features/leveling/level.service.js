'use strict';

const safeUrl = require('../../core/security/safe-url');
const { renderLevelSvg, progress } = require('./level-card');

async function avatar(ctx, profile) {
  if (ctx.isGroup && !profile.groupPhoto) return null;
  if (!ctx.client?.profilePictureUrl) return null;
  let timer;
  try {
    const url = await Promise.race([
      ctx.client.profilePictureUrl(ctx.sender, 'image'),
      new Promise(resolve => {
        timer = setTimeout(resolve, 3000);
      })
    ]);
    if (!url || new URL(url).protocol !== 'https:') return null;
    const { ok, buffer } = await safeUrl.fetchPublic(url, { timeoutMs: 4000, maxBytes: 1024 * 1024 });
    if (!ok || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
    const { Transformer } = require('@napi-rs/image');
    const input = new Transformer(buffer);
    const { width, height } = await input.metadata();
    if (width * height > 4096 ** 2) return null;
    return await input.resize(320, 320).jpeg(88);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function sendLevelCard(ctx, profile, event = null) {
  const { level, tier, xp, remaining, points } = progress(profile);
  const name = String(profile.name || 'Pengguna')
    .replace(/[\p{Cc}\p{Cf}*_~`]/gu, '')
    .slice(0, 40);
  const caption = [
    event ? `🎉 *${name} naik level!*  ${event.from} → ${level}` : `✦ *${name}* · Level ${level}`,
    `${tier} · ${xp} XP · ${points} poin`,
    event && `Bonus naik level +${event.bonus} poin`,
    `Butuh ${remaining} XP lagi untuk level ${level + 1}.`
  ]
    .filter(Boolean)
    .join('\n');
  try {
    const { Transformer } = require('@napi-rs/image');
    const svg = renderLevelSvg(profile, await avatar(ctx, profile), event);
    const image = await Transformer.fromSvg(svg).png();
    await ctx.sendMessage(ctx.chat, { image, caption });
  } catch {
    await ctx.reply(caption);
  }
  ctx.levelCardSent = true;
}

module.exports = { sendLevelCard, avatar };
