import { ZodError } from 'zod'
import multer from 'multer'
import { UniqueConstraintError, ForeignKeyConstraintError } from 'sequelize'
export function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}
export function errors(err, req, res, next) {
  if (res.headersSent) return next(err)
  let { status, message } = err
  if (err instanceof ZodError) {
    status = 400
    message = err.issues[0]?.message
    if (/[a-z]{4}/i.test(message)) message = 'Проверьте поля и параметры запроса.'
  } else if (err instanceof UniqueConstraintError) {
    status = 409
    message = 'Этот адрес уже зарегистрирован.'
  } else if (err instanceof ForeignKeyConstraintError) {
    status = 404
    message = 'Запись не найдена.'
  } else if (err instanceof multer.MulterError || err.type === 'entity.too.large') {
    status = 400
    message = 'Проверьте размер файла или текста.'
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'Ошибка в формате JSON.'
  }
  if (!status || status >= 500) {
    console.error(err.name, err.message)
    status = 500
    message = 'Внутренняя ошибка сервера.'
  }
  res.status(status).json({ message })
}
