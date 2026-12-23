import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { resolve } from 'node:path'
import { auth, identify, me } from './auth.js'
import { articles } from './articles.js'
import { errors, fail } from './errors.js'

export const app = express()
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { 'img-src': ["'self'", 'blob:', 'data:'], 'upgrade-insecure-requests': null },
    },
  }),
)
app.use(express.json({ limit: '160kb' }), cookieParser())
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method !== 'GET' && req.get('sec-fetch-site') === 'cross-site')
    fail(403, 'Недопустимый источник запроса')
  next()
})
app.use('/api/auth', auth)
app.use('/api/me', identify, me)
app.use('/api/articles', identify, articles)
app.use('/api', () => fail(404, 'Ресурс не найден'))
app.use('/uploads', express.static('uploads'), (req, res) => res.sendStatus(404))
app.use(express.static('dist'))
app.get('/{*path}', (req, res) => res.sendFile(resolve('dist/index.html')))
app.use(errors)
