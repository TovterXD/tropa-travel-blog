import { db } from './models.js'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export async function migrate() {
  await db.transaction(async (transaction) => {
    const query = (sql) => db.query(sql, { transaction })
    await query('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)')
    const [rows] = await query("SELECT 1 FROM migrations WHERE name='001'")
    if (!rows.length) {
      await query(await readFile(new URL('./001.sql', import.meta.url), 'utf8'))
      await query("INSERT INTO migrations VALUES ('001')")
    }
  })
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    await migrate()
  } finally {
    await db.close()
  }
}
