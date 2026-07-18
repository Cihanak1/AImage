import { Telegraf, Markup } from 'telegraf';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchImageBuffer } from './services/imageService.js';
import { checkRateLimit, sanitizePrompt } from './utils/security.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const AVATAR_PATH = path.join(__dirname, '../assets/avatar.png');

// ── Pre-defined Quick Templates ───────────────────────────────────────────────
const TEMPLATES = {
  cosmic_cat: 'uzayda kaykay kayan kozmik kedi, galaksi arka planı, 8k, son derece detaylı',
  cyberpunk:  'siberpunk temalı fütüristik şehir, neon ışıklar, uçan arabalar, yağmurlu gece',
  dragon:     'gizemli sisli dağların tepesinde duran görkemli altın ejderha, epik fantastik sanat',
  robot:      'doğanın içinde çiçekleri inceleyen sevimli retro robot, gün batımı ışığı, sinematik',
};

// userId → last sanitized prompt  (powers the "Regenerate" button)
const lastPrompts = new Map();

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Safely edit a message text without throwing on stale/already-deleted messages.
 */
async function safeEdit(ctx, messageId, text) {
  try {
    await ctx.telegram.editMessageText(ctx.chat.id, messageId, null, text, {
      parse_mode: 'Markdown',
    });
  } catch {
    // Ignore "message is not modified" / "message to edit not found"
  }
}

/**
 * Delete a message silently (ignores errors if it was already removed).
 */
async function safeDelete(ctx, messageId) {
  try {
    await ctx.deleteMessage(messageId);
  } catch {
    // Ignore
  }
}

// ── Welcome Panel ─────────────────────────────────────────────────────────────

async function sendWelcomePanel(ctx) {
  const text =
    '🤖 *Yapay Zeka Görsel Üretim Botuna Hoş Geldiniz!*\n\n' +
    'Bana hayalinizdeki görseli yazın, saniyeler içinde sizin için çizeyim! 🎨\n\n' +
    '🌟 *Kullanım Şekli:*\n' +
    '• Doğrudan bir metin yazıp gönderebilirsiniz. (Örn: `uzayda kahve içen astronot`)\n' +
    '• Veya `/resim [istek]` ya da `/kodla [istek]` komutlarını kullanabilirsiniz.\n\n' +
    '🔒 *Güvenlik & Sınırlar:*\n' +
    '• Maksimum prompt uzunluğu *400 karakterdir*.\n' +
    '• Spam koruması nedeniyle *8 saniyede bir* görsel üretebilirsiniz.\n\n' +
    '👇 *Hazır şablonlardan birine tıklayarak hemen deneyin:*';

  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('Kozmik Kedi 🐱',   'tpl_cosmic_cat'),
      Markup.button.callback('Siberpunk Şehir 🏙️', 'tpl_cyberpunk'),
    ],
    [
      Markup.button.callback('Gizemli Ejderha 🐉', 'tpl_dragon'),
      Markup.button.callback('Sevimli Robot 🤖',   'tpl_robot'),
    ],
  ]);

  // When triggered from a button, clean up the old message first
  if (ctx.callbackQuery) {
    await safeDelete(ctx, ctx.callbackQuery.message?.message_id);
  }

  if (fs.existsSync(AVATAR_PATH)) {
    await ctx.replyWithPhoto(
      { source: AVATAR_PATH },
      { caption: text, parse_mode: 'Markdown', ...keyboard }
    );
  } else {
    await ctx.reply(text, { parse_mode: 'Markdown', ...keyboard });
  }
}

// ── Core Image Generation Pipeline ───────────────────────────────────────────

async function processImageGeneration(ctx, rawPrompt) {
  const userId   = ctx.from?.id;
  const username = ctx.from?.username || ctx.from?.first_name || 'Kullanıcı';

  // 1 ── Rate Limiting ────────────────────────────────────────────────────────
  const rateStatus = checkRateLimit(userId);
  if (rateStatus.limited) {
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery('Lütfen bekleyin...', { show_alert: true });
    }
    return ctx.reply(
      `⚠️ *Spam Koruması:* Çok hızlı istek gönderiyorsunuz.\nLütfen *${rateStatus.retryAfter} saniye* bekleyin.`,
      { parse_mode: 'Markdown' }
    );
  }

  // 2 ── Input Sanitization ───────────────────────────────────────────────────
  let prompt;
  try {
    prompt = sanitizePrompt(rawPrompt);
  } catch (err) {
    if (ctx.callbackQuery) await ctx.answerCbQuery();
    return ctx.reply(`⚠️ *Güvenlik Uyarısı:* ${err.message}`, { parse_mode: 'Markdown' });
  }

  // Persist for the "Regenerate" button
  if (userId) lastPrompts.set(userId, prompt);

  // 3 ── Progress Animation ───────────────────────────────────────────────────
  if (ctx.callbackQuery) {
    await ctx.answerCbQuery('Görseliniz hazırlanıyor...');
  }

  let statusMsg = await ctx.reply(
    '⏳ *Yapay Zeka Çiziyor:*\nGörsel hazırlanıyor...\n`░░░░░░░░░░ 0%`',
    { parse_mode: 'Markdown' }
  );

  const steps = [
    { text: '🧠 Fikir tasarlanıyor...',        bar: '▓░░░░░░░░░ 10%' },
    { text: '🎨 Renk paleti seçiliyor...',      bar: '▓▓▓░░░░░░░ 30%' },
    { text: '📐 Fırça darbeleri vuruluyor...',  bar: '▓▓▓▓▓░░░░░ 50%' },
    { text: '✨ Gölgelendirme yapılıyor...',    bar: '▓▓▓▓▓▓▓░░░ 70%' },
    { text: '🔍 İnce detaylar ekleniyor...',    bar: '▓▓▓▓▓▓▓▓▓░ 90%' },
    { text: '🚀 Telegram\'a aktarılıyor...',   bar: '▓▓▓▓▓▓▓▓▓▓ 100%' },
  ];

  let stepIndex = 0;
  const progressTimer = setInterval(async () => {
    if (stepIndex < steps.length) {
      await safeEdit(
        ctx,
        statusMsg.message_id,
        `⏳ *Yapay Zeka Çiziyor:*\n${steps[stepIndex].text}\n\`${steps[stepIndex].bar}\``
      );
      stepIndex++;
    } else {
      clearInterval(progressTimer);
    }
  }, 1300);

  // 4 ── Fetch Image from Pollinations ───────────────────────────────────────
  try {
    const imageBuffer = await fetchImageBuffer(prompt);

    // Stop animation before delivering
    clearInterval(progressTimer);
    await safeDelete(ctx, statusMsg.message_id);

    // 5 ── Send image with action buttons ────────────────────────────────────
    const actionButtons = Markup.inlineKeyboard([
      [
        Markup.button.callback('Yeniden Üret 🔄', 'regen'),
        Markup.button.callback('🏠 Ana Menü',     'main_menu'),
      ],
    ]);

    await ctx.replyWithPhoto(
      { source: imageBuffer },
      {
        caption:
          `🎨 *Görseliniz Hazır!*\n\n` +
          `📝 *İstek:* \`${prompt}\`\n` +
          `👤 *Oluşturan:* @${username}`,
        parse_mode: 'Markdown',
        ...actionButtons,
      }
    );

  } catch (error) {
    // Cleanup on error
    clearInterval(progressTimer);
    await safeDelete(ctx, statusMsg.message_id);

    console.error('[ImagePipeline] Error:', error.message);

    await ctx.reply(
      '⚠️ *Görsel üretilemedi.*\n' +
      'Pollinations AI şu an yanıt vermiyor olabilir. ' +
      'Lütfen birkaç saniye bekleyip tekrar deneyin.',
      { parse_mode: 'Markdown' }
    );
  }
}

// ── Bot Factory ───────────────────────────────────────────────────────────────

/**
 * Initializes and returns a fully configured Telegraf bot instance.
 *
 * @param {string} token  Telegram Bot Token from BotFather.
 * @returns {Telegraf}
 */
export function createBot(token) {
  if (!token) throw new Error('Bot token is required.');

  const bot = new Telegraf(token);

  // Commands
  bot.start(async (ctx) => sendWelcomePanel(ctx));
  bot.help(async  (ctx) => sendWelcomePanel(ctx));

  const handleCommand = async (ctx) => {
    const match  = (ctx.message?.text || '').match(/^\/(?:resim|kodla)(?:@\w+)?\s*(.*)$/i);
    const prompt = match?.[1]?.trim() ?? '';
    if (!prompt) {
      return ctx.reply(
        '📝 Lütfen üretmek istediğiniz görseli belirtin.\n*Örnek:* `/resim uzayda koşan kedi`',
        { parse_mode: 'Markdown' }
      );
    }
    await processImageGeneration(ctx, prompt);
  };

  bot.command('resim', handleCommand);
  bot.command('kodla', handleCommand);

  // Template buttons
  bot.action('tpl_cosmic_cat', (ctx) => processImageGeneration(ctx, TEMPLATES.cosmic_cat));
  bot.action('tpl_cyberpunk',  (ctx) => processImageGeneration(ctx, TEMPLATES.cyberpunk));
  bot.action('tpl_dragon',     (ctx) => processImageGeneration(ctx, TEMPLATES.dragon));
  bot.action('tpl_robot',      (ctx) => processImageGeneration(ctx, TEMPLATES.robot));

  // Regenerate button
  bot.action('regen', async (ctx) => {
    const lastPrompt = lastPrompts.get(ctx.from?.id);
    if (!lastPrompt) {
      await ctx.answerCbQuery('Son isteğiniz bulunamadı.', { show_alert: true });
      return ctx.reply('⚠️ Son isteğiniz bulunamadı. Lütfen yeni bir görsel tanımı yazın.');
    }
    await processImageGeneration(ctx, lastPrompt);
  });

  // Main menu button
  bot.action('main_menu', async (ctx) => {
    await ctx.answerCbQuery();
    await sendWelcomePanel(ctx);
  });

  // Free-text prompt (no slash command needed)
  bot.on('message', async (ctx, next) => {
    if (!ctx.message?.text || ctx.message.text.startsWith('/')) return next();
    await processImageGeneration(ctx, ctx.message.text);
  });

  return bot;
}
