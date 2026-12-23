import EmbeddedPostgres from 'embedded-postgres'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

export async function startDatabase(url, folder) {
  const { username, password, port } = new URL(url)
  mkdirSync('.local', { recursive: true })
  const databaseDir = resolve('.local', folder)
  const pg = new EmbeddedPostgres({
    databaseDir,
    port: Number(port),
    user: username,
    password,
    authMethod: 'scram-sha-256',
    persistent: true,
    initdbFlags: [
      '--encoding=UTF8',
      '--locale=C',
      '--locale-provider=builtin',
      '--builtin-locale=C.UTF-8',
    ],
    postgresFlags: ['-h', '127.0.0.1'],
    onLog: (message) => {
      if (/FATAL/.test(message)) console.error(message)
    },
  })
  if (!existsSync(resolve(databaseDir, 'PG_VERSION'))) await pg.initialise()
  await pg.start().catch(() => {
    throw new Error('Не удалось запустить PostgreSQL. Проверьте, свободен ли порт ' + port)
  })
  return pg
}
