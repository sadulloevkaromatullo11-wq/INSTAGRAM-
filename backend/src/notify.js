import { db, n } from './db.js'
import { cacheClear } from './cache.js'

export async function pushNotification({ userId, actorId, type, postId = null, text = '' }) {
  if (n(userId) === n(actorId)) return
  ;(await db.prepare(`
    INSERT INTO notifications (user_id, actor_id, type, post_id, text, read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(n(userId), n(actorId), type, postId ? n(postId) : null, text, Date.now()))
  cacheClear().catch(() => {})
  const actor = (await db.prepare('SELECT * FROM users WHERE id = ?').get(n(actorId)))
  const target = (await db.prepare('SELECT * FROM users WHERE id = ?').get(n(userId)))
  if (target?.telegram_id) {
    const name = actor?.username ? `@${actor.username}` : actor?.first_name || 'Касе'
    sendTelegram(target.telegram_id, `${name} ${text}`)
  }
}

export function sendTelegram(chatId, text) {
  const token = process.env.BOT_TOKEN
  if (!token || !chatId) return
  fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: String(text).slice(0, 500) }),
  }).catch((error) => console.error('Огоҳии Telegram:', error.message))
}
