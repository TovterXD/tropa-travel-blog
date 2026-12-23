import 'dotenv/config'
import { startDatabase } from './postgres.js'
if (process.env.EMBEDDED === 'true') await startDatabase(process.env.DATABASE_URL, 'postgres')
const { migrate } = await import('../server/db/migrate.js')
const { seed } = await import('../server/db/seed.js')
await migrate()
await seed()
await import('../server/start.js')
