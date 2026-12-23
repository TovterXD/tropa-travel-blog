import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { Op } from 'sequelize'
import { User, Session, db } from './db/models.js'
import { fail } from './errors.js'

const secret = process.env.JWT_SECRET
if (!secret || secret.length < 32) throw Error('Для JWT_SECRET нужно не менее 32 символов')
const ttl = 7 * 86400
const cookie = {
  httpOnly: true,
  secure: process.env.SECURE_COOKIE === 'true',
  sameSite: 'strict',
  path: '/api/auth',
}
const credentials = z.object({
  email: z.string().trim().toLowerCase().email('Укажите корректную почту').max(254),
  password: z
    .string()
    .min(8, 'Нужно хотя бы 8 символов')
    .refine((v) => Buffer.byteLength(v) <= 72, 'Пароль длиннее 72 байт'),
})
const name = z.string().trim().min(2, 'Укажите имя от 2 символов').max(50)
const profile = (u) => ({ id: u.id, name: u.name, email: u.email, bio: u.bio })
const expired = () => fail(401, 'Войдите в аккаунт заново.')
function decode(token, type) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    return payload.type === type ? payload : null
  } catch {
    return null
  }
}
export function identify(req, res, next) {
  const header = req.get('authorization')
  if (header) {
    const token = decode(header.replace(/^Bearer /, ''), 'access')
    if (!token) expired()
    req.userId = token.sub
  }
  next()
}
export function required(req, res, next) {
  if (!req.userId) expired()
  next()
}
async function issue(user, transaction) {
  const id = randomUUID()
  await Session.create(
    { id, userId: user.id, expiresAt: new Date(Date.now() + ttl * 1000) },
    { transaction },
  )
  return {
    refresh: jwt.sign({ type: 'refresh', sub: user.id, jti: id }, secret, { expiresIn: ttl }),
    access: jwt.sign({ type: 'access', sub: user.id }, secret, { expiresIn: '15m' }),
    user: profile(user),
  }
}
function send(res, { refresh, ...payload }, status = 200) {
  res
    .cookie('refresh', refresh, { ...cookie, maxAge: ttl * 1000 })
    .status(status)
    .json(payload)
}
export const auth = Router()
const limit = rateLimit({
  windowMs: 60000,
  limit: 30,
  message: { message: 'Слишком много попыток. Подождите минуту.' },
})
auth.post('/register', limit, async (req, res) => {
  const data = credentials.extend({ name }).parse(req.body)
  const passwordHash = await bcrypt.hash(data.password, 12)
  const tokens = await db.transaction(async (transaction) =>
    issue(
      await User.create({ name: data.name, email: data.email, passwordHash }, { transaction }),
      transaction,
    ),
  )
  send(res, tokens, 201)
})
auth.post('/login', limit, async (req, res) => {
  const { email, password } = credentials.parse(req.body)
  const user = await User.findOne({ where: { email } })
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    fail(401, 'Почта или пароль неверны.')
  send(res, await issue(user))
})
auth.post('/refresh', async (req, res) => {
  const token = decode(req.cookies.refresh, 'refresh')
  if (!token) expired()
  const tokens = await db.transaction(async (transaction) => {
    const deleted = await Session.destroy({
      where: { id: token.jti, userId: token.sub, expiresAt: { [Op.gt]: new Date() } },
      transaction,
    })
    if (!deleted) expired()
    return issue(await User.findByPk(token.sub, { transaction }), transaction)
  })
  send(res, tokens)
})
auth.post('/logout', async (req, res) => {
  const token = decode(req.cookies.refresh, 'refresh')
  if (token) await Session.destroy({ where: { id: token.jti } })
  res.clearCookie('refresh', cookie).sendStatus(204)
})
export const me = Router()
me.use(required)
me.get('/', async (req, res) => res.json(profile(await User.findByPk(req.userId))))
me.patch('/', async (req, res) => {
  const fields = z.object({ name, bio: z.string().trim().max(400) }).parse(req.body)
  const [, users] = await User.update(fields, { where: { id: req.userId }, returning: true })
  res.json(profile(users[0]))
})
