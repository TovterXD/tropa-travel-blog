import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
if (!existsSync('.env')) {
  const key = () => randomBytes(32).toString('hex')
  writeFileSync(
    '.env',
    [
      'DATABASE_URL=postgres://tropa:' + key() + '@127.0.0.1:15432/postgres',
      'JWT_SECRET=' + key(),
      'PORT=3100',
      'EMBEDDED=true',
      'SECURE_COOKIE=false',
      '',
    ].join('\n'),
    { flag: 'wx', mode: 0o600 },
  )
  console.log('Создан локальный .env')
}
