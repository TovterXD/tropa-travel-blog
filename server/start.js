import { app } from './app.js'
import { db } from './db/models.js'
const port = Number(process.env.PORT || 3100)
await db.authenticate()
app.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Тропа • http://127.0.0.1:' + port))
