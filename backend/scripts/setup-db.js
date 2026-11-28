import '../src/env.js'
import { closeDb, dbName, initDb, usePostgres } from '../src/db.js'
import { seed } from '../src/seed.js'

if (!usePostgres) {
  console.error('POSTGRES_URL холӣ аст. Сатри pooled-и Neon-ро дар .env гузоред.')
  process.exit(1)
}

try {
  await initDb()
  await seed()
  console.log(`Ҷадвалҳо дар ${dbName} омодаанд.`)
} finally {
  await closeDb()
}
