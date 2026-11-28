const memory = new Map()
let redis = null

export async function initCache() {
  if (!process.env.REDIS_URL) return
  try {
    const { createClient } = await import('redis')
    const client = createClient({ url: process.env.REDIS_URL })
    client.on('error', (error) => console.error('Redis:', error.message))
    await client.connect()
    redis = client
    console.log('Redis пайваст шуд')
  } catch (error) {
    redis = null
    console.warn('Redis дастрас нест, кэш дар хотира мемонад:', error.message)
  }
}

export async function cacheGet(key) {
  const full = `mi:${key}`
  if (redis?.isReady) {
    const value = await redis.get(full)
    return value ? JSON.parse(value) : null
  }
  const hit = memory.get(full)
  if (!hit || hit.exp < Date.now()) {
    memory.delete(full)
    return null
  }
  return hit.value
}

export async function cacheSet(key, value, ttlMs = 10000) {
  const full = `mi:${key}`
  if (redis?.isReady) {
    await redis.set(full, JSON.stringify(value), { PX: ttlMs })
    return
  }
  memory.set(full, { value, exp: Date.now() + ttlMs })
}

export async function cacheClear() {
  memory.clear()
  if (redis?.isReady) {
    const keys = await redis.keys('mi:*')
    if (keys.length) await redis.del(keys)
  }
}
