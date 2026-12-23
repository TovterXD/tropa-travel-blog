import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import request from 'supertest'
import { startDatabase } from '../scripts/postgres.js'

let app, db, pg
const folder = 'test-' + randomUUID()
const credentials = { name: 'Маша', email: 'masha@example.org', password: 'test-password' }
const story = {
  title: 'Река и горы',
  body: 'Всю дорогу от города до реки мы шли пешком.',
  category: 'Природа',
}
const register = async (email) =>
  (
    await request(app)
      .post('/api/auth/register')
      .send({ ...credentials, email })
      .expect(201)
  ).body.access
before(async () => {
  process.env.JWT_SECRET = randomUUID()
  process.env.SECURE_COOKIE = 'false'
  process.env.DATABASE_URL = 'postgres://tester:' + randomUUID() + '@127.0.0.1:15433/postgres'
  pg = await startDatabase(process.env.DATABASE_URL, folder)
  ;({ db } = await import('../server/db/models.js'))
  const { migrate } = await import('../server/db/migrate.js')
  await migrate()
  await migrate()
  ;({ app } = await import('../server/app.js'))
})
after(async () => {
  await db?.close()
  await pg?.stop()
  if (pg) await rm('.local/' + folder, { recursive: true, maxRetries: 5 })
})
test('Регистрация, дубликат, пароль и редактирование профиля', async () => {
  await register(credentials.email)
  await request(app).post('/api/auth/register').send(credentials).expect(409)
  await request(app)
    .post('/api/auth/login')
    .send({ ...credentials, password: 'wrong-pass' })
    .expect(401)
  const { body } = await request(app).post('/api/auth/login').send(credentials).expect(200)
  assert.equal(body.user.passwordHash, undefined)
  await request(app)
    .patch('/api/me')
    .auth(body.access, { type: 'bearer' })
    .send({ name: 'Мария', bio: 'Казань' })
    .expect(200)
  assert.equal(
    (await request(app).get('/api/me').auth(body.access, { type: 'bearer' })).body.name,
    'Мария',
  )
})
test('Одноразовый refresh и отзыв при выходе', async () => {
  const agent = request.agent(app)
  const response = await agent
    .post('/api/auth/register')
    .send({ ...credentials, email: 'cookie@test.ru' })
    .expect(201)
  const cookie = response.headers['set-cookie'][0]
  assert.match(cookie, /HttpOnly/)
  await agent.post('/api/auth/refresh').expect(200)
  await request(app).post('/api/auth/refresh').set('Cookie', cookie.split(';')[0]).expect(401)
  await agent.post('/api/auth/logout').expect(204)
  await agent.post('/api/auth/refresh').expect(401)
})
test('CRUD, права автора и избранное', async () => {
  const a = 'Bearer ' + (await register('a@test.ru')),
    b = 'Bearer ' + (await register('b@test.ru'))
  const url = '/api/articles'
  await request(app).post(url).send(story).expect(401)
  await request(app).post(url).set('Authorization', a).send({}).expect(400)
  const { body } = await request(app).post(url).set('Authorization', a).send(story).expect(201)
  const path = url + '/' + body.id
  await request(app).put(path).set('Authorization', b).send(story).expect(403)
  await request(app).delete(path).set('Authorization', b).expect(403)
  await request(app)
    .put(path)
    .set('Authorization', a)
    .send({ ...story, title: 'Долина' })
    .expect(200)
  assert.equal((await request(app).get(path)).body.title, 'Долина')
  await request(app)
    .put(path + '/favorite')
    .set('Authorization', b)
    .expect(204)
  assert.equal(
    (
      await request(app)
        .get(url + '?scope=saved')
        .set('Authorization', b)
    ).body.total,
    1,
  )
  await request(app).delete(path).set('Authorization', a).expect(204)
  await request(app).get(path).expect(404)
  assert.equal(
    (
      await request(app)
        .get(url + '?scope=saved')
        .set('Authorization', b)
    ).body.total,
    0,
  )
})
test('Пагинация, поиск и фильтр', async () => {
  const token = await register('reader@test.ru')
  for (let i = 0; i < 7; i++)
    await request(app).post('/api/articles').auth(token, { type: 'bearer' }).send(story).expect(201)
  const list = async (category) =>
    (await request(app).get('/api/articles').query({ page: 2, q: 'ГОРЫ', category }).expect(200)).body
  assert.equal((await list('Природа')).items.length, 1)
  assert.equal((await list('Города')).total, 0)
  await request(app).get('/api/articles?page=-1').expect(400)
})
test('Невалидная картинка и загрузка JPEG', async () => {
  const auth = 'Bearer ' + (await register('image@test.ru'))
  const post = (file) =>
    request(app)
      .post('/api/articles')
      .set('Authorization', auth)
      .field(story)
      .attach('image', file, 'cover.jpg')
  await post(Buffer.from('not a jpeg')).expect(400)
  const { body } = await post('public/covers/lake1.jpg').expect(201)
  await request(app).get(body.cover).expect('Content-Type', /webp/).expect(200)
  await request(app)
    .delete('/api/articles/' + body.id)
    .set('Authorization', auth)
    .expect(204)
  await request(app).get(body.cover).expect(404)
})
