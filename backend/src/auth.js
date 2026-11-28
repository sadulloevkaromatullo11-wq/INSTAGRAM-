import crypto from 'node:crypto'
import { db, n } from './db.js'

export function demoAllowed() {
  if (process.env.DEMO_LOGIN === 'false') return false
  if (process.env.DEMO_LOGIN === 'true') return true
  return !process.env.BOT_TOKEN
}

export function validateInitData(initData, botToken) {
  try {
    const pairs = []
    let hash = ''
    for (const part of String(initData).split('&')) {
      const eq = part.indexOf('=')
      if (eq < 0) continue
      const key = decodeURIComponent(part.slice(0, eq))
      const value = decodeURIComponent(part.slice(eq + 1).replace(/\+/g, '%2B'))
      if (key === 'hash') hash = value
      else pairs.push([key, value])
    }
    if (!hash || !botToken) return null
    pairs.sort((a, b) => a[0].localeCompare(b[0]))
    const dataCheckString = pairs.map(([key, value]) => `${key}=${value}`).join('\n')
    const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
    const check = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex')
    const left = Buffer.from(check, 'hex')
    const right = Buffer.from(hash, 'hex')
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null
    const authDate = Number(pairs.find(([key]) => key === 'auth_date')?.[1] || 0)
    if (!authDate || Date.now() / 1000 - authDate > 60 * 60 * 24) return null
    const rawUser = pairs.find(([key]) => key === 'user')?.[1]
    if (!rawUser) return null
    const user = JSON.parse(rawUser)
    if (!user?.id) return null
    return user
  } catch {
    return null
  }
}

function cleanUsername(username, telegramId) {
  const value = String(username || '').toLowerCase().replace(/[^a-z0-9_]/g, '')
  return (value || `user${telegramId}`).slice(0, 32)
}

export async function upsertTelegramUser(tg) {
  let row = (await db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(tg.id))
  if (!row) {
    let username = cleanUsername(tg.username, tg.id)
    const taken = (await db.prepare('SELECT id FROM users WHERE username = ?').get(username))
    if (taken) username = `${username}_${tg.id}`.slice(0, 32)
    const info = (await db.prepare(`
      INSERT INTO users (telegram_id, username, first_name, last_name, avatar_url, bio, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, '', 0, ?)
    `).run(
      tg.id,
      username,
      tg.first_name || '',
      tg.last_name || '',
      tg.photo_url || null,
      Date.now(),
    ))
    return (await db.prepare('SELECT * FROM users WHERE id = ?').get(n(info.lastInsertRowid)))
  }
  const avatar = tg.photo_url && (!row.avatar_url || String(row.avatar_url).startsWith('http'))
    ? tg.photo_url
    : row.avatar_url
  ;(await db.prepare('UPDATE users SET first_name = ?, last_name = ?, avatar_url = ? WHERE id = ?').run(
    tg.first_name || row.first_name,
    tg.last_name || '',
    avatar,
    n(row.id),
  ))
  return (await db.prepare('SELECT * FROM users WHERE id = ?').get(n(row.id)))
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex')
  ;(await db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, n(userId), Date.now()))
  return token
}

export async function auth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return res.status(401).json({ error: 'Ворид шавед' })
  const session = (await db.prepare('SELECT * FROM sessions WHERE token = ?').get(token))
  if (!session) return res.status(401).json({ error: 'Сессия нодуруст аст' })
  const user = (await db.prepare('SELECT * FROM users WHERE id = ?').get(n(session.user_id)))
  if (!user) return res.status(401).json({ error: 'Корбар ёфт нашуд' })
  req.user = user
  next()
}
