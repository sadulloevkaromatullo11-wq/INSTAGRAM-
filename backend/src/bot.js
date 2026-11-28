import crypto from 'node:crypto'

let botPromise

export function appUrl() {
  const explicit = String(process.env.WEBAPP_URL || '').trim()
  if (explicit.startsWith('https://')) return explicit.replace(/\/$/, '')
  if (process.env.VERCEL_ENV === 'production') {
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
    if (host) return `https://${host}`.replace(/\/$/, '')
  }
  return ''
}

export function webhookSecret() {
  if (!process.env.BOT_TOKEN) return ''
  return crypto.createHmac('sha256', process.env.BOT_TOKEN).update('mini-instagram-webhook').digest('hex')
}

export function webhookAuthorized(header) {
  const expected = webhookSecret()
  const given = String(header || '')
  if (!expected || given.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}

async function createBot() {
  const { Telegraf } = await import('telegraf')
  const bot = new Telegraf(process.env.BOT_TOKEN)
  const url = appUrl()
  bot.start(async (ctx) => {
    if (url.startsWith('https://')) {
      await ctx.reply('Хуш омадед ба Mini Instagram. Лента, сториз ва профилро дар дохили Telegram кушоед.', {
        reply_markup: {
          inline_keyboard: [[{ text: 'Кушодани барнома', web_app: { url } }]],
        },
      })
      return
    }
    await ctx.reply('Бот фаъол аст. WEBAPP_URL-ро бо суроғаи HTTPS танзим кунед, то тугмаи Mini App пайдо шавад.')
  })
  bot.catch((error) => console.error('Бот:', error))
  return bot
}

function getBot() {
  if (!process.env.BOT_TOKEN) return null
  if (!botPromise) botPromise = createBot()
  return botPromise
}

export async function handleUpdate(update) {
  const bot = await getBot()
  if (!bot || !update) return
  await bot.handleUpdate(update)
}

async function telegram(method, body) {
  const response = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return response.json().catch(() => ({}))
}

export async function ensureTelegram() {
  if (!process.env.VERCEL || process.env.VERCEL_ENV !== 'production' || !process.env.BOT_TOKEN) return
  const url = appUrl()
  if (!url.startsWith('https://')) return
  const hook = await telegram('setWebhook', {
    url: `${url}/api/telegram/webhook`,
    secret_token: webhookSecret(),
    allowed_updates: ['message'],
  })
  if (!hook.ok) console.error('setWebhook:', hook.description || 'хато')
  const menu = await telegram('setChatMenuButton', {
    menu_button: { type: 'web_app', text: 'Instagram', web_app: { url } },
  })
  if (!menu.ok) console.error('setChatMenuButton:', menu.description || 'хато')
}

export async function startBot() {
  if (process.env.VERCEL) return
  if (!process.env.BOT_TOKEN) {
    console.log('BOT_TOKEN нест — бот хомӯш аст. Вуруд аз ҳисоби намоишӣ фаъол аст.')
    return
  }
  try {
    const bot = await getBot()
    const url = appUrl()
    const info = await telegram('getWebhookInfo', {})
    if (info.result?.url) {
      console.log('Webhook аллакай фаъол аст — polling оғоз нашуд.')
      return
    }
    if (url.startsWith('https://')) {
      const menu = await telegram('setChatMenuButton', {
        menu_button: { type: 'web_app', text: 'Instagram', web_app: { url } },
      })
      if (!menu.ok) console.error('setChatMenuButton:', menu.description || 'хато')
    }
    bot.launch().catch((error) => console.error('Бот оғоз нашуд:', error.message))
    process.once('SIGINT', () => bot.stop('SIGINT'))
    process.once('SIGTERM', () => bot.stop('SIGTERM'))
    console.log('Боти Telegram фаъол шуд')
  } catch (error) {
    console.error('Бот оғоз нашуд:', error.message)
  }
}
