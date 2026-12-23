import 'dotenv/config'
import { startDatabase } from './postgres.js'

if (process.env.EMBEDDED !== 'true')
  throw Error('Для внешней базы запуск встроенного PostgreSQL не нужен.')
await startDatabase(process.env.DATABASE_URL, 'postgres')
console.log('База запущена. Оставьте это окно открытым.')
