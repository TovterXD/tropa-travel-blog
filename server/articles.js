import { Router } from 'express'
import { Op } from 'sequelize'
import { z } from 'zod'
import multer from 'multer'
import sharp from 'sharp'
import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { Article, User, Favorite } from './db/models.js'
import { required } from './auth.js'
import { fail } from './errors.js'
import { categories, covers } from '../shared/content.js'

const input = z.object({
  title: z.string().trim().min(4, 'Заголовок слишком короткий').max(120),
  category: z.enum(categories),
  body: z.string().trim().min(30, 'Напишите хотя бы 30 символов').max(30000),
  cover: z.enum(covers).optional(),
})
const query = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  q: z.string().trim().max(80).optional(),
  category: z.enum(categories).optional(),
  scope: z.enum(['mine', 'saved', 'featured']).optional(),
  sort: z.enum(['new', 'old']).default('new'),
})
const upload = multer({ limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 4 } }).single('image')
const includeAuthor = { model: User, as: 'author', attributes: ['id', 'name', 'bio'] }

async function enrich(rows, userId) {
  const marks = userId
    ? await Favorite.findAll({ where: { userId, articleId: rows.map((r) => r.id) } })
    : []
  return rows.map((row) => ({ ...row.toJSON(), saved: marks.some((m) => m.articleId === row.id) }))
}
export const articles = Router()
articles.get('/', async (req, res) => {
  const { page, q, category, scope, sort } = query.parse(req.query)
  const where = {}
  const include = [includeAuthor]
  if (scope === 'mine' || scope === 'saved') {
    if (!req.userId) fail(401, 'Сначала войдите в аккаунт')
    if (scope === 'mine') where.authorId = req.userId
    else
      include.push({
        model: Favorite,
        as: 'marks',
        where: { userId: req.userId },
        attributes: [],
        required: true,
        duplicating: false,
      })
  }
  if (category) where.category = category
  if (q) {
    const pattern = '%' + q.replace(/[\\%_]/g, '\\$&') + '%'
    where[Op.or] = ['title', 'body'].map((field) => ({ [field]: { [Op.iLike]: pattern } }))
  }
  const featured = scope === 'featured'
  if (featured) where.featured = { [Op.ne]: null }
  const order = sort === 'old' ? 'ASC' : 'DESC'
  const limit = featured ? 3 : 6
  const { rows, count } = await Article.findAndCountAll({
    where,
    include,
    attributes: { exclude: ['body'] },
    limit,
    offset: (page - 1) * limit,
    order: featured
      ? [['featured', 'ASC']]
      : [
          ['createdAt', order],
          ['id', order],
        ],
  })
  res.json({
    items: await enrich(rows, req.userId),
    total: count,
    page,
    pages: Math.ceil(count / limit),
  })
})

articles.param('id', async (req, res, next, id) => {
  req.article = await Article.findByPk(z.coerce.number().int().positive().max(2147483647).parse(id), {
    include: includeAuthor,
  })
  if (!req.article) fail(404, 'Статья не найдена')
  next()
})
articles.get('/:id', async (req, res) => res.json((await enrich([req.article], req.userId))[0]))
articles.use(required)
function owner(req, res, next) {
  if (req.article.authorId !== req.userId) fail(403, 'Только автор может изменить или удалить статью')
  next()
}
async function removeUpload(url) {
  if (url?.startsWith('/uploads/')) await unlink('.' + url).catch((err) => console.warn(err.code))
}
async function save(req, res) {
  const data = input.parse(req.body)
  const previous = req.article?.cover
  let file
  if (req.file) {
    let image
    try {
      const processor = sharp(req.file.buffer, { limitInputPixels: 24000000 })
      const info = await processor.metadata()
      if (!['jpeg', 'webp', 'png'].includes(info.format)) throw Error()
      image = await processor
        .rotate()
        .resize({ width: 1800, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer()
    } catch {
      fail(400, 'Выберите корректное изображение JPG, PNG или WebP до 24 Мп')
    }
    await mkdir('uploads', { recursive: true })
    file = '/uploads/' + randomUUID() + '.webp'
    await writeFile('.' + file, image)
    data.cover = file
  }
  if (!data.cover) data.cover = previous || covers[0]
  let article
  try {
    article = req.article
      ? await req.article.update(data)
      : await Article.create({ ...data, authorId: req.userId })
  } catch (err) {
    await removeUpload(file)
    throw err
  }
  if (previous !== data.cover) await removeUpload(previous)
  res.status(req.article ? 200 : 201).json(article)
}
articles.post('/', upload, save)
articles.put('/:id', owner, upload, save)
articles.delete('/:id', owner, async (req, res) => {
  await req.article.destroy()
  await removeUpload(req.article.cover)
  res.sendStatus(204)
})
articles.put('/:id/favorite', async (req, res) => {
  await Favorite.findOrCreate({ where: { userId: req.userId, articleId: req.article.id } })
  res.sendStatus(204)
})
articles.delete('/:id/favorite', async (req, res) => {
  await Favorite.destroy({ where: { userId: req.userId, articleId: req.article.id } })
  res.sendStatus(204)
})
