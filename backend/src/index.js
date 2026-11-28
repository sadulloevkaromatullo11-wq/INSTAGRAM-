import './env.js'
import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express from 'express'
import 'express-async-errors'
import rateLimit from 'express-rate-limit'
import multer from 'multer'
import { cacheClear, cacheGet, cacheSet, initCache } from './cache.js'
import { auth, createSession, demoAllowed, upsertTelegramUser, validateInitData } from './auth.js'
import { db, dbName, findUser, initDb, mapPost, n, publicUser, purgeExpiredStories, rootDir, unlinkUpload, uploadsDir, userBrief } from './db.js'
import { parseTags, saveAvatar, saveUpload } from './media.js'
import { pushNotification } from './notify.js'
import { seed } from './seed.js'
import { ensureTelegram, handleUpdate, startBot, webhookAuthorized } from './bot.js'

const app = express()
const maxUpload = process.env.VERCEL ? 4 * 1024 * 1024 : 40 * 1024 * 1024
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxUpload },
})

function limit(max) {
  return rateLimit({
    windowMs: 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ error: 'Дархостҳо зиёданд. Каме интизор шавед.' }),
  })
}

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

function bad(res, status, error) {
  return res.status(status).json({ error })
}

function intId(value) {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) return null
  return id
}

app.set('trust proxy', 1)
app.use(cors())
app.use(express.json({ limit: '1mb' }))
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  next()
})

let ready
function bootstrap() {
  if (!ready) {
    ready = (async () => {
      await initDb()
      await initCache()
      await seed()
      await ensureTelegram()
    })()
  }
  return ready
}

app.use(async (req, res, next) => {
  try {
    await bootstrap()
    next()
  } catch (error) {
    next(error)
  }
})
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }))
app.use('/api', limit(180))

app.get('/api/health', async (_req, res) => {
  await db.prepare('SELECT 1 AS ok').get()
  res.json({ ok: true, name: 'mini-instagram', db: dbName })
})

app.post('/api/auth', asyncHandler(async (req, res) => {
  const { initData, demoUsername } = req.body || {}
  if (initData) {
    if (!process.env.BOT_TOKEN) return bad(res, 400, 'BOT_TOKEN танзим нашудааст')
    const telegramUser = validateInitData(initData, process.env.BOT_TOKEN)
    if (!telegramUser) return bad(res, 401, 'initData нодуруст аст')
    const user = (await upsertTelegramUser(telegramUser))
    return res.json({ token: (await createSession(user.id)), user: (await publicUser(user, user.id)), demo: false })
  }
  if (!demoAllowed()) return bad(res, 403, 'Вуруди намоишӣ хомӯш аст')
  const username = String(demoUsername || 'shumo').slice(0, 32)
  const user = (await db.prepare('SELECT * FROM users WHERE username = ? AND is_demo = 1').get(username))
  if (!user) return bad(res, 404, 'Корбар ёфт нашуд')
  res.json({ token: (await createSession(user.id)), user: (await publicUser(user, user.id)), demo: true })
}))

app.get('/api/me', auth, async (req, res) => {
  const unread = n((await db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read = 0').get(n(req.user.id))).c)
  res.json({ user: (await publicUser(req.user, req.user.id)), unread })
})

app.patch('/api/me', auth, async (req, res) => {
  const bio = String(req.body?.bio ?? '').trim().slice(0, 150)
  ;(await db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(bio, n(req.user.id)))
  const user = (await db.prepare('SELECT * FROM users WHERE id = ?').get(n(req.user.id)))
  res.json({ user: (await publicUser(user, user.id)) })
})

app.post('/api/me/avatar', auth, upload.single('file'), asyncHandler(async (req, res) => {
  const previous = req.user.avatar_url
  const url = await saveAvatar(req.file, n(req.user.id))
  ;(await db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(url, n(req.user.id)))
  if (previous?.includes(`/av-${n(req.user.id)}-`)) (await unlinkUpload(previous))
  const user = (await db.prepare('SELECT * FROM users WHERE id = ?').get(n(req.user.id)))
  res.json({ user: (await publicUser(user, user.id)) })
}))

app.get('/api/demo/accounts', auth, async (req, res) => {
  if (!demoAllowed()) return bad(res, 404, 'Ёфт нашуд')
  const rows = (await db.prepare('SELECT * FROM users WHERE is_demo = 1 ORDER BY id').all())
  res.json({
    accounts: rows.map((row) => ({
      id: n(row.id),
      username: row.username,
      firstName: row.first_name,
      lastName: row.last_name,
      avatarUrl: row.avatar_url,
    })),
  })
})

app.get('/api/feed', auth, async (req, res) => {
  const offset = Math.max(0, Number(req.query.offset) || 0)
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 6))
  const me = n(req.user.id)
  const rows = (await db.prepare(`
    SELECT p.*,
      CASE
        WHEN p.user_id = ? THEN 0
        WHEN EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = p.user_id) THEN 0
        ELSE 1
      END AS recommended
    FROM posts p
    ORDER BY recommended ASC, p.created_at DESC
    LIMIT ? OFFSET ?
  `).all(me, me, limit, offset))
  res.json({
    posts: await Promise.all(rows.map((row) => mapPost(row, me))),
    nextOffset: rows.length < limit ? null : offset + rows.length,
  })
})

app.get('/api/explore', auth, asyncHandler(async (req, res) => {
  const offset = Math.max(0, Number(req.query.offset) || 0)
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12))
  const key = `explore:${offset}:${limit}`
  let ids = await cacheGet(key)
  if (!ids) {
    ids = (await db.prepare(`
      SELECT p.id
      FROM posts p
      ORDER BY (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) DESC, p.created_at DESC
      LIMIT ? OFFSET ?
    `).all(limit, offset)).map((row) => n(row.id))
    await cacheSet(key, ids, 10000)
  }
  const posts = await Promise.all(ids.map(async (id) => mapPost(await db.prepare('SELECT * FROM posts WHERE id = ?').get(id), req.user.id)))
  res.json({ posts, nextOffset: ids.length < limit ? null : offset + ids.length })
}))

app.get('/api/search', auth, async (req, res) => {
  const q = String(req.query.q || '').trim().replace(/^[@#]/, '').slice(0, 40)
  if (!q) return res.json({ users: [], tags: [] })
  const like = `%${q}%`
  const users = (await db.prepare(`
    SELECT * FROM users
    WHERE username LIKE ? COLLATE NOCASE OR first_name LIKE ? OR last_name LIKE ?
    ORDER BY username
    LIMIT 20
  `).all(like, like, like))
  const tags = (await db.prepare(`
    SELECT tag, COUNT(*) AS count FROM post_tags
    WHERE tag LIKE ?
    GROUP BY tag ORDER BY count DESC LIMIT 20
  `).all(`%${q.toLowerCase()}%`))
  res.json({
    users: await Promise.all(users.map((user) => publicUser(user, req.user.id))),
    tags: tags.map((tag) => ({ tag: tag.tag, count: n(tag.count) })),
  })
})

app.get('/api/tags', auth, asyncHandler(async (req, res) => {
  let tags = await cacheGet('tags:top')
  if (!tags) {
    tags = (await db.prepare(`
      SELECT tag, COUNT(*) AS count FROM post_tags
      GROUP BY tag ORDER BY count DESC LIMIT 12
    `).all()).map((tag) => ({ tag: tag.tag, count: n(tag.count) }))
    await cacheSet('tags:top', tags, 20000)
  }
  res.json({ tags })
}))

app.get('/api/tags/:tag', auth, async (req, res) => {
  const tag = String(req.params.tag || '').toLowerCase().slice(0, 40)
  const offset = Math.max(0, Number(req.query.offset) || 0)
  const limit = 12
  const rows = (await db.prepare(`
    SELECT p.* FROM posts p
    JOIN post_tags t ON t.post_id = p.id
    WHERE t.tag = ?
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `).all(tag, limit, offset))
  res.json({
    tag,
    posts: await Promise.all(rows.map((row) => mapPost(row, req.user.id))),
    nextOffset: rows.length < limit ? null : offset + rows.length,
  })
})

app.get('/api/users/:key', auth, async (req, res) => {
  const user = (await findUser(req.params.key))
  if (!user) return bad(res, 404, 'Корбар ёфт нашуд')
  res.json({ user: (await publicUser(user, req.user.id)) })
})

app.get('/api/users/:key/posts', auth, async (req, res) => {
  const user = (await findUser(req.params.key))
  if (!user) return bad(res, 404, 'Корбар ёфт нашуд')
  const offset = Math.max(0, Number(req.query.offset) || 0)
  const limit = 18
  const rows = (await db.prepare(`
    SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?
  `).all(n(user.id), limit, offset))
  res.json({
    posts: await Promise.all(rows.map((row) => mapPost(row, req.user.id))),
    nextOffset: rows.length < limit ? null : offset + rows.length,
  })
})

function relation(kind) {
  return async (req, res) => {
    const user = (await findUser(req.params.key))
    if (!user) return bad(res, 404, 'Корбар ёфт нашуд')
    const column = kind === 'followers' ? 'follower_id' : 'following_id'
    const match = kind === 'followers' ? 'following_id' : 'follower_id'
    const rows = (await db.prepare(`
      SELECT u.* FROM follows f
      JOIN users u ON u.id = f.${column}
      WHERE f.${match} = ?
      ORDER BY f.created_at DESC
      LIMIT 100
    `).all(n(user.id)))
    res.json({ users: await Promise.all(rows.map((row) => publicUser(row, req.user.id))) })
  }
}

app.get('/api/users/:key/followers', auth, relation('followers'))
app.get('/api/users/:key/following', auth, relation('following'))

app.post('/api/users/:key/follow', auth, async (req, res) => {
  const target = (await findUser(req.params.key))
  if (!target) return bad(res, 404, 'Корбар ёфт нашуд')
  if (n(target.id) === n(req.user.id)) return bad(res, 400, 'Ба худ обуна шудан мумкин нест')
  const result = (await db.prepare('INSERT OR IGNORE INTO follows (follower_id, following_id, created_at) VALUES (?, ?, ?)').run(
    n(req.user.id),
    n(target.id),
    Date.now(),
  ))
  if (n(result.changes) > 0) {
    ;(await pushNotification({
      userId: target.id,
      actorId: req.user.id,
      type: 'follow',
      text: 'ба шумо обуна шуд',
    }))
  }
  res.json({ user: (await publicUser(target, req.user.id)) })
})

app.delete('/api/users/:key/follow', auth, async (req, res) => {
  const target = (await findUser(req.params.key))
  if (!target) return bad(res, 404, 'Корбар ёфт нашуд')
  ;(await db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(n(req.user.id), n(target.id)))
  res.json({ user: (await publicUser(target, req.user.id)) })
})

app.post('/api/posts', auth, limit(12), upload.single('file'), asyncHandler(async (req, res) => {
  const saved = await saveUpload(req.file)
  const caption = String(req.body?.caption || '').trim().slice(0, 2200)
  const location = String(req.body?.location || '').trim().slice(0, 80)
  const info = (await db.prepare(`
    INSERT INTO posts (user_id, media_url, media_type, caption, location, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(n(req.user.id), saved.url, saved.type, caption, location, Date.now()))
  const postId = n(info.lastInsertRowid)
  const insertTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES (?, ?)')
  for (const tag of parseTags(caption, req.body?.hashtags)) (await insertTag.run(postId, tag))
  await cacheClear()
  const post = await mapPost(await db.prepare('SELECT * FROM posts WHERE id = ?').get(postId), req.user.id)
  res.status(201).json({ post })
}))

app.get('/api/posts/:id', auth, async (req, res) => {
  const id = intId(req.params.id)
  const row = id && (await db.prepare('SELECT * FROM posts WHERE id = ?').get(id))
  if (!row) return bad(res, 404, 'Пост ёфт нашуд')
  res.json({ post: (await mapPost(row, req.user.id)) })
})

app.delete('/api/posts/:id', auth, asyncHandler(async (req, res) => {
  const id = intId(req.params.id)
  const row = id && (await db.prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?').get(id, n(req.user.id)))
  if (!row) return bad(res, 404, 'Пост ёфт нашуд')
  ;(await db.prepare('DELETE FROM posts WHERE id = ?').run(id))
  ;(await unlinkUpload(row.media_url))
  await cacheClear()
  res.json({ ok: true })
}))

async function likePayload(postId, meId) {
  return {
    likedByMe: Boolean((await db.prepare('SELECT 1 AS x FROM likes WHERE post_id = ? AND user_id = ?').get(postId, meId))),
    likeCount: n((await db.prepare('SELECT COUNT(*) AS c FROM likes WHERE post_id = ?').get(postId)).c),
  }
}

app.post('/api/posts/:id/like', auth, async (req, res) => {
  const id = intId(req.params.id)
  const post = id && (await db.prepare('SELECT * FROM posts WHERE id = ?').get(id))
  if (!post) return bad(res, 404, 'Пост ёфт нашуд')
  const result = (await db.prepare('INSERT OR IGNORE INTO likes (user_id, post_id, created_at) VALUES (?, ?, ?)').run(n(req.user.id), id, Date.now()))
  if (n(result.changes) > 0) {
    ;(await pushNotification({
      userId: post.user_id,
      actorId: req.user.id,
      type: 'like',
      postId: id,
      text: 'пости шуморо лайк кард',
    }))
  }
  res.json((await likePayload(id, n(req.user.id))))
})

app.delete('/api/posts/:id/like', auth, asyncHandler(async (req, res) => {
  const id = intId(req.params.id)
  if (!id || !(await db.prepare('SELECT id FROM posts WHERE id = ?').get(id))) return bad(res, 404, 'Пост ёфт нашуд')
  ;(await db.prepare('DELETE FROM likes WHERE user_id = ? AND post_id = ?').run(n(req.user.id), id))
  await cacheClear()
  res.json((await likePayload(id, n(req.user.id))))
}))

app.get('/api/posts/:id/comments', auth, async (req, res) => {
  const id = intId(req.params.id)
  if (!id || !(await db.prepare('SELECT id FROM posts WHERE id = ?').get(id))) return bad(res, 404, 'Пост ёфт нашуд')
  const rows = (await db.prepare(`
    SELECT c.*, u.username, u.first_name, u.last_name, u.avatar_url, u.id AS author_id
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ?
    ORDER BY c.created_at ASC
    LIMIT 200
  `).all(id))
  res.json({
    comments: rows.map((row) => ({
      id: n(row.id),
      text: row.text,
      createdAt: n(row.created_at),
      author: userBrief({
        id: row.author_id,
        username: row.username,
        first_name: row.first_name,
        last_name: row.last_name,
        avatar_url: row.avatar_url,
      }, req.user.id),
    })),
  })
})

app.post('/api/posts/:id/comments', auth, async (req, res) => {
  const id = intId(req.params.id)
  const post = id && (await db.prepare('SELECT * FROM posts WHERE id = ?').get(id))
  if (!post) return bad(res, 404, 'Пост ёфт нашуд')
  const text = String(req.body?.text || '').trim().slice(0, 500)
  if (!text) return bad(res, 400, 'Шарҳ холист')
  const info = (await db.prepare('INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?, ?, ?, ?)').run(id, n(req.user.id), text, Date.now()))
  ;(await pushNotification({
    userId: post.user_id,
    actorId: req.user.id,
    type: 'comment',
    postId: id,
    text: `шарҳ гузошт: ${text.slice(0, 80)}`,
  }))
  const row = (await db.prepare(`
    SELECT c.*, u.username, u.first_name, u.last_name, u.avatar_url, u.id AS author_id
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.id = ?
  `).get(n(info.lastInsertRowid)))
  res.status(201).json({
    comment: {
      id: n(row.id),
      text: row.text,
      createdAt: n(row.created_at),
      author: userBrief({
        id: row.author_id,
        username: row.username,
        first_name: row.first_name,
        last_name: row.last_name,
        avatar_url: row.avatar_url,
      }, req.user.id),
    },
    commentCount: n((await db.prepare('SELECT COUNT(*) AS c FROM comments WHERE post_id = ?').get(id)).c),
  })
})

app.delete('/api/comments/:id', auth, async (req, res) => {
  const id = intId(req.params.id)
  const row = id && (await db.prepare('SELECT * FROM comments WHERE id = ?').get(id))
  if (!row) return bad(res, 404, 'Шарҳ ёфт нашуд')
  const post = (await db.prepare('SELECT user_id FROM posts WHERE id = ?').get(n(row.post_id)))
  if (n(row.user_id) !== n(req.user.id) && n(post?.user_id) !== n(req.user.id)) {
    return bad(res, 403, 'Ин шарҳро нест карда наметавонед')
  }
  ;(await db.prepare('DELETE FROM comments WHERE id = ?').run(id))
  res.json({ ok: true, commentCount: n((await db.prepare('SELECT COUNT(*) AS c FROM comments WHERE post_id = ?').get(n(row.post_id))).c) })
})

app.get('/api/stories', auth, async (req, res) => {
  ;(await purgeExpiredStories())
  const now = Date.now()
  const me = n(req.user.id)
  const rows = (await db.prepare(`
    SELECT s.*, u.username, u.first_name, u.last_name, u.avatar_url,
      EXISTS(SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?) AS seen,
      (SELECT COUNT(*) FROM story_views v WHERE v.story_id = s.id) AS viewers
    FROM stories s JOIN users u ON u.id = s.user_id
    WHERE s.expires_at > ?
    ORDER BY s.created_at ASC
  `).all(me, now))
  const groups = new Map()
  for (const row of rows) {
    const userId = n(row.user_id)
    if (!groups.has(userId)) {
      groups.set(userId, {
        user: userBrief({
          id: row.user_id,
          username: row.username,
          first_name: row.first_name,
          last_name: row.last_name,
          avatar_url: row.avatar_url,
        }, me),
        stories: [],
        mine: userId === me,
      })
    }
    groups.get(userId).stories.push({
      id: n(row.id),
      mediaUrl: row.media_url,
      mediaType: row.media_type,
      createdAt: n(row.created_at),
      seen: Boolean(row.seen),
      viewersCount: userId === me ? n(row.viewers) : undefined,
    })
  }
  const list = [...groups.values()].map((group) => ({
    ...group,
    allSeen: group.stories.every((story) => story.seen),
  }))
  list.sort((a, b) => {
    if (a.mine) return -1
    if (b.mine) return 1
    return Number(a.allSeen) - Number(b.allSeen)
  })
  res.json({ groups: list })
})

app.post('/api/stories', auth, limit(12), upload.single('file'), asyncHandler(async (req, res) => {
  const saved = await saveUpload(req.file)
  const now = Date.now()
  const info = (await db.prepare(`
    INSERT INTO stories (user_id, media_url, media_type, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(n(req.user.id), saved.url, saved.type, now, now + 24 * 60 * 60 * 1000))
  res.status(201).json({ id: n(info.lastInsertRowid), mediaUrl: saved.url, mediaType: saved.type, createdAt: now })
}))

app.post('/api/stories/:id/view', auth, async (req, res) => {
  const id = intId(req.params.id)
  const story = id && (await db.prepare('SELECT * FROM stories WHERE id = ? AND expires_at > ?').get(id, Date.now()))
  if (!story) return bad(res, 404, 'Сториз ёфт нашуд')
  ;(await db.prepare('INSERT OR IGNORE INTO story_views (story_id, user_id, viewed_at) VALUES (?, ?, ?)').run(id, n(req.user.id), Date.now()))
  res.json({ ok: true })
})

app.get('/api/stories/:id/viewers', auth, async (req, res) => {
  const id = intId(req.params.id)
  const story = id && (await db.prepare('SELECT * FROM stories WHERE id = ?').get(id))
  if (!story) return bad(res, 404, 'Сториз ёфт нашуд')
  if (n(story.user_id) !== n(req.user.id)) return bad(res, 403, 'Танҳо соҳиби сториз мебинанд')
  const rows = (await db.prepare(`
    SELECT u.* FROM story_views v
    JOIN users u ON u.id = v.user_id
    WHERE v.story_id = ?
    ORDER BY v.viewed_at DESC
  `).all(id))
  res.json({ users: await Promise.all(rows.map((row) => publicUser(row, req.user.id))) })
})

app.get('/api/notifications', auth, async (req, res) => {
  const rows = (await db.prepare(`
    SELECT n.*, u.username, u.first_name, u.last_name, u.avatar_url, u.id AS author_id, p.media_url
    FROM notifications n
    JOIN users u ON u.id = n.actor_id
    LEFT JOIN posts p ON p.id = n.post_id
    WHERE n.user_id = ?
    ORDER BY n.created_at DESC
    LIMIT 50
  `).all(n(req.user.id)))
  res.json({
    notifications: rows.map((row) => ({
      id: n(row.id),
      type: row.type,
      text: row.text,
      read: Boolean(row.read),
      createdAt: n(row.created_at),
      postId: row.post_id ? n(row.post_id) : null,
      postThumb: row.media_url || null,
      actor: userBrief({
        id: row.author_id,
        username: row.username,
        first_name: row.first_name,
        last_name: row.last_name,
        avatar_url: row.avatar_url,
      }, req.user.id),
    })),
  })
})

app.get('/api/notifications/unread', auth, async (req, res) => {
  const count = n((await db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read = 0').get(n(req.user.id))).c)
  res.json({ count })
})

app.post('/api/notifications/read', auth, async (req, res) => {
  ;(await db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0').run(n(req.user.id)))
  res.json({ ok: true })
})

app.post('/api/telegram/webhook', async (req, res) => {
  if (!webhookAuthorized(req.get('x-telegram-bot-api-secret-token'))) return res.sendStatus(401)
  await handleUpdate(req.body)
  res.sendStatus(200)
})

app.use('/api', async (req, res) => {
  res.status(404).json({ error: 'Ёфт нашуд' })
})

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    const mb = Math.round(maxUpload / (1024 * 1024))
    return res.status(400).json({ error: `Файл калонтар аз ${mb} МБ аст` })
  }
  const status = error.status || 500
  if (status >= 500) console.error(error)
  res.status(status).json({ error: status >= 500 ? 'Хатои дохилии сервер' : error.message })
})

const dist = path.join(rootDir, '..', 'frontend', 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next()
    res.sendFile(path.join(dist, 'index.html'))
  })
}

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 4000)
  await bootstrap()
  const users = n((await db.prepare('SELECT COUNT(*) AS c FROM users').get()).c)
  const posts = n((await db.prepare('SELECT COUNT(*) AS c FROM posts').get()).c)
  app.listen(port, () => {
    console.log(`API http://localhost:${port} · ${dbName} · корбарон ${users} · постҳо ${posts}`)
  })
  startBot()
}

export default app
