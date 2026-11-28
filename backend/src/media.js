import crypto from 'node:crypto'
import fs from 'node:fs'
import sharp from 'sharp'
import { uploadsDir } from './db.js'

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])

export function parseTags(caption, extra) {
  const tags = new Set()
  for (const match of String(caption || '').matchAll(/#([\p{L}\p{N}_]{1,40})/gu)) {
    tags.add(match[1].toLowerCase())
  }
  for (const part of String(extra || '').split(/[,#\s]+/)) {
    const tag = part.trim().toLowerCase()
    if (/^[\p{L}\p{N}_]{1,40}$/u.test(tag)) tags.add(tag)
  }
  return [...tags].slice(0, 20)
}

async function storeBuffer(name, buffer, contentType) {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import('@vercel/blob')
    const blob = await put(`instagram/${name}`, buffer, {
      access: 'public',
      contentType,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    })
    return blob.url
  }
  if (process.env.VERCEL) {
    const error = new Error('Боргузорӣ танзим нашудааст. Дар Vercel → Storage → Blob созед.')
    error.status = 503
    throw error
  }
  fs.mkdirSync(uploadsDir, { recursive: true })
  fs.writeFileSync(path.join(uploadsDir, name), buffer)
  return `/uploads/${name}`
}

export async function saveUpload(file) {
  if (!file?.buffer?.length) {
    const error = new Error('Файл интихоб нашудааст')
    error.status = 400
    throw error
  }
  const id = crypto.randomUUID()
  if (VIDEO_TYPES.has(file.mimetype)) {
    const ext = file.mimetype === 'video/webm' ? 'webm' : file.mimetype === 'video/quicktime' ? 'mov' : 'mp4'
    const name = `${id}.${ext}`
    const url = await storeBuffer(name, file.buffer, file.mimetype)
    return { url, type: 'video' }
  }
  if (!IMAGE_TYPES.has(file.mimetype)) {
    const error = new Error('Формати файл дастгирӣ намешавад')
    error.status = 400
    throw error
  }
  let buffer
  try {
    buffer = await sharp(file.buffer, { animated: false })
      .rotate()
      .resize(1080, 1350, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
  } catch {
    const error = new Error('Акс коркард нашуд. JPEG, PNG ё WebP фиристед')
    error.status = 400
    throw error
  }
  const url = await storeBuffer(`${id}.webp`, buffer, 'image/webp')
  return { url, type: 'image' }
}

export async function saveAvatar(file, userId) {
  if (!IMAGE_TYPES.has(file?.mimetype)) {
    const error = new Error('Аватар бояд акс бошад')
    error.status = 400
    throw error
  }
  let buffer
  try {
    buffer = await sharp(file.buffer, { animated: false })
      .rotate()
      .resize(256, 256, { fit: 'cover' })
      .webp({ quality: 80 })
      .toBuffer()
  } catch {
    const error = new Error('Акс коркард нашуд. JPEG, PNG ё WebP фиристед')
    error.status = 400
    throw error
  }
  return storeBuffer(`av-${userId}-${crypto.randomUUID()}.webp`, buffer, 'image/webp')
}
