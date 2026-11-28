import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { db, n, purgeExpiredStories, uploadsDir } from './db.js'
import { parseTags } from './media.js'

function scene(kind, a, b, c) {
  const shapes = {
    mountains: `<circle cx="780" cy="250" r="78" fill="#ffe7c4"/><path d="M0 820 L300 470 L520 690 L760 380 L1080 860 V1350 H0 Z" fill="${c}"/><path d="M0 1040 L380 720 L700 1040 L1080 760 V1350 H0 Z" fill="${b}"/>`,
    food: `<ellipse cx="540" cy="760" rx="340" ry="70" fill="${c}" opacity=".35"/><circle cx="540" cy="640" r="250" fill="${b}"/><circle cx="540" cy="640" r="170" fill="${c}"/><circle cx="460" cy="600" r="26" fill="${a}"/><circle cx="600" cy="580" r="16" fill="#fff6"/><circle cx="540" cy="690" r="20" fill="#fff3"/>`,
    lake: `<rect y="700" width="1080" height="650" fill="${b}"/><path d="M0 700 Q270 640 540 710 T1080 680 V1350 H0 Z" fill="${c}"/><circle cx="250" cy="280" r="74" fill="#fff7"/><path d="M0 980 Q360 900 720 1000 T1080 940 V1350 H0 Z" fill="${b}" opacity=".45"/>`,
    city: `<rect x="80" y="560" width="150" height="790" fill="${c}"/><rect x="270" y="390" width="190" height="960" fill="${b}"/><rect x="500" y="480" width="150" height="870" fill="${c}"/><rect x="690" y="300" width="230" height="1050" fill="${b}"/><g fill="#ffe7a3" opacity=".8"><rect x="320" y="460" width="28" height="36"/><rect x="380" y="520" width="28" height="36"/><rect x="740" y="420" width="28" height="36"/><rect x="820" y="500" width="28" height="36"/></g>`,
    portrait: `<circle cx="540" cy="520" r="170" fill="#f3c7b0"/><path d="M250 1350 Q540 820 830 1350 Z" fill="${b}"/><path d="M310 460 Q540 200 790 450 Q700 300 540 270 Q390 300 310 460" fill="${c}"/>`,
    desert: `<circle cx="760" cy="280" r="86" fill="#ffe1a8"/><path d="M0 900 Q320 680 620 920 T1080 820 V1350 H0 Z" fill="${b}"/><path d="M0 1120 Q420 900 860 1140 T1080 1040 V1350 H0 Z" fill="${c}"/>`,
    coffee: `<rect x="340" y="560" width="360" height="250" rx="28" fill="${b}"/><path d="M700 610 h70 a80 80 0 0 1 0 160 h-70" fill="none" stroke="${c}" stroke-width="34"/><ellipse cx="520" cy="600" rx="120" ry="22" fill="${a}" opacity=".7"/><rect x="300" y="860" width="440" height="26" rx="8" fill="${c}"/>`,
    market: `<circle cx="390" cy="620" r="120" fill="${a}"/><circle cx="620" cy="560" r="150" fill="${b}"/><circle cx="760" cy="700" r="110" fill="${c}"/><path d="M180 860 h720 l-70 280 H250 Z" fill="#fff3"/>`,
    night: `<circle cx="820" cy="220" r="46" fill="#f8fafc"/><circle cx="180" cy="160" r="2" fill="#fff"/><circle cx="260" cy="240" r="2" fill="#fff"/><circle cx="640" cy="140" r="2" fill="#fff"/><rect x="120" y="640" width="140" height="710" fill="${c}"/><rect x="300" y="480" width="180" height="870" fill="${b}"/><rect x="520" y="560" width="130" height="790" fill="${c}"/><rect x="690" y="400" width="240" height="950" fill="${b}"/>`,
    fashion: `<rect x="360" y="360" width="360" height="760" rx="180" fill="${b}"/><circle cx="540" cy="430" r="90" fill="#f3c7b0"/><rect x="430" y="560" width="220" height="420" fill="${c}"/>`,
  }[kind]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1080" height="1350" fill="url(#g)"/>${shapes}</svg>`
}

function avatarSvg(c1, c2) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="256" height="256" fill="url(#g)"/><circle cx="128" cy="104" r="40" fill="rgba(255,255,255,.94)"/><path d="M52 230c14-54 38-78 76-78s62 24 76 78" fill="rgba(255,255,255,.94)"/></svg>`
}

async function ensureImage(name, svg, remote, width, height) {
  if (process.env.VERCEL || process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL) {
    return `/media/${name}`
  }
  const dest = path.join(uploadsDir, name)
  if (fs.existsSync(dest)) return `/uploads/${name}`
  if (remote) {
    try {
      const response = await fetch(remote, {
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': 'MiniInstagramSeed/1.0' },
      })
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer())
        await sharp(buffer).rotate().resize(width, height, { fit: 'cover' }).webp({ quality: 78 }).toFile(dest)
        return `/uploads/${name}`
      }
    } catch (error) {
      console.warn('Акси захиравӣ:', name, error.message)
    }
  }
  try {
    await sharp(Buffer.from(svg)).resize(width, height).webp({ quality: 82 }).toFile(dest)
  } catch (error) {
    console.warn('SVG:', name, error.message)
    const svgName = name.replace(/\.webp$/, '.svg')
    fs.writeFileSync(path.join(uploadsDir, svgName), svg)
    return `/uploads/${svgName}`
  }
  return `/uploads/${name}`
}

const people = [
  ['shumo', 'Шумо', '', 'Ин профили шумост. Bio, акс ва постҳоро аз ҳамин ҷо идора кунед.', '#833ab4', '#fd1d1d'],
  ['malika', 'Малика', 'Каримова', 'Суратгир аз Душанбе. Нур, кӯҳ ва одамон.', '#f77737', '#c13584'],
  ['nodir', 'Нодир', 'Раҳмонов', 'Ошпаз. Палов, самбуса ва дастурхони хона.', '#fcb045', '#e07a3d'],
  ['dilnoza', 'Дилноза', 'Саидова', 'Либос, ранг ва ҳунари дастӣ.', '#7c3aed', '#db2777'],
  ['samar', 'Самар', 'Юсупов', 'Саёҳат ба Помир, кӯлҳо ва роҳҳои дур.', '#0f766e', '#38bdf8'],
  ['studio', 'Mini', 'Studio', 'Ҷомеаи эҷодкорони тоҷик.', '#111827', '#4f46e5'],
]

const postSeeds = [
  ['p1.webp', 'malika', 'mountains', '#7ec8e3', '#f6b17a', '#243447', 'Субҳи барфӣ дар Варзоб. Ҳаво соф ва ором аст.\n#тоҷикистон #кӯҳ #варзоб', 'Варзоб', 2, 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p2.webp', 'nodir', 'food', '#f6d5a8', '#e07a3d', '#7a2e0e', 'Палови имрӯза барои дӯстон. Дам карда, бо алаф.\n#палов #ош #душанбе', 'Душанбе', 5, 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p3.webp', 'dilnoza', 'portrait', '#f7c6d0', '#6b3f69', '#1d1a2f', 'Либоси нав барои шом. Ранги анор беҳтарин аст.\n#мода #душанбе #ҳунар', 'Душанбе', 40, 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p4.webp', 'samar', 'lake', '#8fd3ff', '#1f6f8b', '#0b3a4a', 'Искандаркӯл имрӯз оина аст. Бо @malika.\n#искандаркӯл #саёҳат #тоҷикистон', 'Искандаркӯл', 8, 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p5.webp', 'studio', 'city', '#ffb347', '#2c2c54', '#141428', 'Шаби Душанбе аз болои бом.\n#шаҳр #зиндагӣ #душанбе', 'Душанбе', 30, 'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p6.webp', 'malika', 'coffee', '#e8d5c4', '#6f4e37', '#2b1d14', 'Қаҳва ва дафтари ёддошт пеш аз роҳ.\n#қаҳва #субҳ', 'Душанбе', 20, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p7.webp', 'nodir', 'market', '#f7e1a8', '#d97706', '#7c3e12', 'Бозори пагоҳӣ: анор, нахӯд ва нон.\n#бозор #хуҷанд #ош', 'Хуҷанд', 48, 'https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p8.webp', 'samar', 'desert', '#f6d7a8', '#c4845a', '#8a4b2f', 'Роҳ ба сӯи Помир. Чанг, нур ва хомӯшӣ.\n#помир #кӯҳ #саёҳат', 'Помир', 60, 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p9.webp', 'dilnoza', 'fashion', '#d8b4fe', '#7c3aed', '#1e1b4b', 'Либоси дастдӯз барои ид.\n#ҳунар #мода', 'Душанбе', 72, 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p10.webp', 'studio', 'night', '#1b2845', '#0f172a', '#1e293b', 'Чароғҳои шаҳр баъд аз борон.\n#шаҳр #шаб', 'Душанбе', 80, 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p11.webp', 'shumo', 'mountains', '#c4b5fd', '#818cf8', '#312e81', 'Салом! Ин аввалин пости ман дар Mini Instagram аст.\n#хушомадед #душанбе', 'Душанбе', 26, 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['p12.webp', 'malika', 'lake', '#99f6e4', '#0f766e', '#134e4a', 'Бегаҳӣ дар соҳил. Об хунук, ҳаво гарм.\n#саёҳат #тоҷикистон', 'Искандаркӯл', 90, 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1080&h=1350&q=70'],
]

const storySeeds = [
  ['st-malika.webp', 'malika', 'lake', '#67e8f9', '#0284c7', '#082f49', 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['st-nodir.webp', 'nodir', 'food', '#fed7aa', '#ea580c', '#7c2d12', 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['st-dilnoza.webp', 'dilnoza', 'fashion', '#fbcfe8', '#be185d', '#4a044e', 'https://images.unsplash.com/photo-1490481651871-ab68de524ec3?auto=format&fit=crop&w=1080&h=1350&q=70'],
  ['st-samar.webp', 'samar', 'mountains', '#bae6fd', '#0369a1', '#0c4a6e', 'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?auto=format&fit=crop&w=1080&h=1350&q=70'],
]

function hoursAgo(hours) {
  return Date.now() - hours * 60 * 60 * 1000
}

async function seedInitial() {
  const avatars = {}
  const media = {}
  await Promise.all([
    ...people.map(async (person) => {
      avatars[person[0]] = await ensureImage(`av-${person[0]}.webp`, avatarSvg(person[4], person[5]), null, 256, 256)
    }),
    ...postSeeds.map(async (post) => {
      media[post[0]] = await ensureImage(post[0], scene(post[2], post[3], post[4], post[5]), post[9], 1080, 1350)
    }),
  ])

  const ids = {}
  const insertUser = db.prepare(`
    INSERT INTO users (username, first_name, last_name, avatar_url, bio, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `)
  for (const person of people) {
    const info = (await insertUser.run(person[0], person[1], person[2], avatars[person[0]], person[3], Date.now()))
    ids[person[0]] = n(info.lastInsertRowid)
  }

  const follows = [
    ['shumo', 'malika'], ['shumo', 'nodir'], ['shumo', 'samar'],
    ['malika', 'shumo'], ['malika', 'dilnoza'], ['malika', 'samar'],
    ['nodir', 'shumo'], ['nodir', 'malika'],
    ['dilnoza', 'shumo'], ['dilnoza', 'malika'], ['dilnoza', 'studio'],
    ['samar', 'malika'], ['samar', 'nodir'], ['samar', 'studio'],
    ['studio', 'malika'], ['studio', 'dilnoza'], ['studio', 'samar'],
  ]
  const insertFollow = db.prepare('INSERT INTO follows (follower_id, following_id, created_at) VALUES (?, ?, ?)')
  for (const [from, to] of follows) (await insertFollow.run(ids[from], ids[to], hoursAgo(10)))

  const insertPost = db.prepare(`
    INSERT INTO posts (user_id, media_url, media_type, caption, location, created_at)
    VALUES (?, ?, 'image', ?, ?, ?)
  `)
  const insertTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES (?, ?)')
  const postIds = []
  for (const post of postSeeds) {
    const info = (await insertPost.run(ids[post[1]], media[post[0]], post[6], post[7], hoursAgo(post[8])))
    const postId = n(info.lastInsertRowid)
    postIds.push(postId)
    for (const tag of parseTags(post[6])) (await insertTag.run(postId, tag))
  }

  const likePairs = [
    ['nodir', 0], ['samar', 0], ['shumo', 0], ['studio', 0],
    ['malika', 1], ['shumo', 1], ['dilnoza', 1], ['samar', 1],
    ['malika', 2], ['nodir', 2],
    ['malika', 3], ['nodir', 3], ['dilnoza', 3], ['shumo', 3], ['studio', 3],
    ['malika', 4], ['samar', 4],
    ['nodir', 5], ['shumo', 5],
    ['malika', 6], ['samar', 6], ['studio', 6],
    ['nodir', 7], ['malika', 7], ['shumo', 7],
    ['studio', 8], ['malika', 8],
    ['samar', 9], ['dilnoza', 9],
    ['malika', 10], ['nodir', 10],
    ['samar', 11], ['nodir', 11], ['shumo', 11],
  ]
  const insertLike = db.prepare('INSERT OR IGNORE INTO likes (user_id, post_id, created_at) VALUES (?, ?, ?)')
  for (const [username, index] of likePairs) (await insertLike.run(ids[username], postIds[index], hoursAgo(1)))

  const commentSeeds = [
    [0, 'nodir', 'Зебо! Боз равед.', 1.5],
    [0, 'shumo', 'Ман ҳам мехоҳам ин ҷоро бинам.', 1.2],
    [1, 'malika', 'Лазиз менамояд, @nodir.', 3],
    [3, 'dilnoza', 'Об то чӣ андоза соф аст.', 6],
    [10, 'nodir', 'Офарин, хуш омадед!', 0.4],
    [10, 'malika', 'Пости аввалин ҳамеша хотирмон аст.', 0.3],
  ]
  const insertComment = db.prepare('INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?, ?, ?, ?)')
  for (const [index, username, text, hours] of commentSeeds) {
    ;(await insertComment.run(postIds[index], ids[username], text, hoursAgo(hours)))
  }

  const insertNote = db.prepare(`
    INSERT INTO notifications (user_id, actor_id, type, post_id, text, read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  ;(await insertNote.run(ids.shumo, ids.dilnoza, 'follow', null, 'ба шумо обуна шуд', 0, hoursAgo(2)))
  ;(await insertNote.run(ids.shumo, ids.malika, 'like', postIds[10], 'пости шуморо лайк кард', 0, hoursAgo(1)))
  ;(await insertNote.run(ids.shumo, ids.nodir, 'comment', postIds[10], 'шарҳ гузошт: Офарин, хуш омадед!', 0, hoursAgo(0.4)))
  console.log('Маълумоти намоишӣ сохта шуд')
}

async function ensureDemoStories() {
  const stories = []
  for (const story of storySeeds) {
    const url = await ensureImage(story[0], scene(story[2], story[3], story[4], story[5]), story[6], 1080, 1350)
    stories.push({ username: story[1], url })
  }
  const shumo = (await db.prepare('SELECT id FROM users WHERE username = ?').get('shumo'))
  const insert = db.prepare(`
    INSERT INTO stories (user_id, media_url, media_type, created_at, expires_at)
    VALUES (?, ?, 'image', ?, ?)
  `)
  const view = db.prepare('INSERT OR IGNORE INTO story_views (story_id, user_id, viewed_at) VALUES (?, ?, ?)')
  const now = Date.now()
  for (const story of stories) {
    const user = (await db.prepare('SELECT id FROM users WHERE username = ?').get(story.username))
    if (!user) continue
    const active = (await db.prepare('SELECT id FROM stories WHERE user_id = ? AND expires_at > ?').get(n(user.id), now))
    if (active) continue
    const info = (await insert.run(n(user.id), story.url, now, now + 24 * 60 * 60 * 1000))
    if (story.username === 'samar' && shumo) (await view.run(n(info.lastInsertRowid), n(shumo.id), now))
  }
}

export async function seed() {
  const users = n((await db.prepare('SELECT COUNT(*) AS c FROM users').get()).c)
  if (!users) await seedInitial()
  ;(await purgeExpiredStories())
  await ensureDemoStories()
}
