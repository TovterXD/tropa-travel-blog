import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { LogOut, PencilLine, Trash2, ImagePlus, Settings2 } from 'lucide-react'
import { auth, api, cache } from './api'
import { Back, Meta, Save, Notice } from './ui'
import { categories, covers } from '../shared/content'
import Feed from './Feed'
import s from './style.module.css'

function Submit({ mutation, children }) {
  return (
    <>
      {mutation.error && (
        <p role="alert" className={s.error}>
          {mutation.error.message}
        </p>
      )}
      <button className={s.primary} disabled={mutation.isPending}>
        {mutation.isPending ? 'Подождите…' : children}
      </button>
    </>
  )
}
function field(event) {
  event.preventDefault()
  return new FormData(event.currentTarget)
}

export function Login() {
  const [register, setRegister] = useState(false)
  const { state } = useLocation()
  const login = useMutation({
    mutationFn: (data) => auth(register ? 'register' : 'login', Object.fromEntries(data)),
  })
  return (
    <div className={s.auth}>
      <Back />
      <form className={s.form} onSubmit={(e) => login.mutate(field(e))}>
        <h2>{register ? 'Регистрация' : 'Вход в Тропу'}</h2>
        {state?.next && (
          <p>
            {state.next === '/saved'
              ? 'Войдите, чтобы открыть избранное.'
              : state.next === '/new'
                ? 'Войдите, чтобы написать статью.'
                : 'Войдите, чтобы продолжить.'}
          </p>
        )}
        {register && (
          <label>
            Имя
            <input required name="name" autoComplete="name" minLength={2} maxLength={50} />
          </label>
        )}
        <label>
          Электронная почта
          <input
            type="email"
            placeholder="name@example.com"
            autoComplete="email"
            name="email"
            required
            maxLength={254}
          />
        </label>
        <label>
          Пароль
          <input
            placeholder="Не менее 8 символов"
            name="password"
            autoComplete={register ? 'new-password' : 'current-password'}
            type="password"
            required
            minLength={8}
            maxLength={72}
          />
        </label>
        <Submit mutation={login}>{register ? 'Создать аккаунт' : 'Войти'}</Submit>
        <button
          type="button"
          className={s.link}
          onClick={() => {
            setRegister(!register)
            login.reset()
          }}
        >
          {register ? 'Уже есть аккаунт? Войти' : 'Зарегистрироваться'}
        </button>
      </form>
    </div>
  )
}
export function Profile({ user }) {
  const [edit, setEdit] = useState(false)
  const save = useMutation({
    mutationFn: (data) => api('/me', 'PATCH', Object.fromEntries(data)),
    onSuccess: (data) => {
      cache.setQueryData(['session'], data)
      cache.invalidateQueries({ queryKey: ['articles'] })
      setEdit(false)
    },
  })
  const logout = useMutation({ mutationFn: () => auth('logout') })
  return (
    <>
      <section className={s.profile}>
        <div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          {user.bio && <p>{user.bio}</p>}
        </div>
        <div className={s.actions}>
          <button className={s.outline} onClick={() => setEdit(!edit)}>
            <Settings2 size={18} />
            {edit ? 'Закрыть' : 'Настройки'}
          </button>
          <button className={s.link} onClick={() => logout.mutate()}>
            <LogOut size={17} />
            Выйти
          </button>
        </div>
        {logout.error && <p role="alert">{logout.error.message}</p>}
      </section>
      {edit && (
        <form className={s.form} onSubmit={(e) => save.mutate(field(e))}>
          <label>
            Имя
            <input required name="name" defaultValue={user.name} minLength={2} maxLength={50} />
          </label>
          <label>
            О себе
            <textarea name="bio" defaultValue={user.bio} rows={3} maxLength={400} />
          </label>
          <Submit mutation={save}>Сохранить</Submit>
        </form>
      )}
      <Feed scope="mine" user={user} />
    </>
  )
}
export function ArticlePage({ user, editing }) {
  const { id } = useParams()
  const nav = useNavigate()
  const [confirm, setConfirm] = useState(false)
  const path = '/articles/' + id
  const {
    data: item,
    error,
    refetch,
  } = useQuery({ queryKey: ['articles', user?.id, 'detail', id], queryFn: () => api(path) })
  const remove = useMutation({
    mutationFn: () => api(path, 'DELETE'),
    onSuccess: () => {
      nav('/profile', { replace: true })
      cache.invalidateQueries({ queryKey: ['articles'] })
    },
  })
  if (error || !item)
    return (
      <>
        <Back />
        <Notice error={error} retry={error && refetch}>
          Загружаем статью…
        </Notice>
      </>
    )
  const owner = item.authorId === user?.id
  if (editing)
    return owner ? <Editor item={item} /> : <Notice>Редактировать статью может только автор.</Notice>
  return (
    <article className={s.article}>
      <Back />
      <p className={s.category}>{item.category}</p>
      <h1>{item.title}</h1>
      <Meta item={item} />
      {owner && (
        <div className={s.editBar}>
          {confirm ? (
            <>
              <span>Удалить статью безвозвратно?</span>
              <button className={s.danger} disabled={remove.isPending} onClick={() => remove.mutate()}>
                Да, удалить
              </button>
              <button onClick={() => setConfirm(false)}>Отмена</button>
            </>
          ) : (
            <>
              <Link className={s.link} to={'/article/' + id + '/edit'} state={{ from: true }}>
                <PencilLine size={17} />
                Редактировать
              </Link>
              <button className={s.danger} onClick={() => setConfirm(true)}>
                <Trash2 size={17} />
                Удалить
              </button>
            </>
          )}
          {remove.error && <p role="alert">{remove.error.message}</p>}
        </div>
      )}
      <div className={s.cover}>
        <img src={item.cover} alt="" />
        <Save item={item} user={user} />
      </div>
      <div className={s.story}>
        {item.body.split(/\n\s*\n/).map((text, i) => (
          <p key={i}>{text}</p>
        ))}
      </div>
      {item.author.bio && (
        <aside className={s.profile}>
          <b>{item.author.name}</b> {item.author.bio}
        </aside>
      )}
      <Link to="/" className={s.link}>
        Вернуться в ленту
      </Link>
    </article>
  )
}

export function Editor({ item }) {
  const nav = useNavigate()
  const [cover, setCover] = useState(item?.cover || covers[0])
  const [file, setFile] = useState()
  const [warning, setWarning] = useState('')
  useEffect(
    () => () => {
      if (cover.startsWith('blob:')) URL.revokeObjectURL(cover)
    },
    [cover],
  )
  const save = useMutation({
    mutationFn: async (data) => {
      if (file) data.set('image', file)
      else if (covers.includes(cover)) data.set('cover', cover)
      return api(item ? '/articles/' + item.id : '/articles', item ? 'PUT' : 'POST', data)
    },
    onSuccess: (data) => {
      cache.invalidateQueries({ queryKey: ['articles'] })
      nav('/article/' + data.id, { replace: true })
    },
  })
  function upload(e) {
    const image = e.target.files[0]
    if (!image) return
    e.target.value = ''
    if (image.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/webp', 'image/png'].includes(image.type))
      return setWarning('Выберите JPG, PNG или WebP до 5 МБ.')
    setFile(image)
    setCover(URL.createObjectURL(image))
    setWarning('')
  }
  return (
    <div className={s.editor}>
      <Back />
      <form
        className={s.form}
        onSubmit={(e) => {
          const data = field(e)
          if (!warning) save.mutate(data)
        }}
      >
        <h2>{item ? 'Редактирование' : 'Новая статья'}</h2>
        <label>
          Заголовок
          <input
            name="title"
            placeholder="Как назовём историю?"
            required
            minLength={4}
            maxLength={120}
            defaultValue={item?.title}
          />
        </label>
        <label>
          Категория
          <select name="category" defaultValue={item?.category}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className={s.picker}>
          <img src={cover} alt="Обложка" />
          <label className={s.outline}>
            <ImagePlus size={18} />
            Загрузить обложку
            <input type="file" accept="image/jpeg,image/webp,image/png" onChange={upload} />
          </label>
        </div>
        {warning && (
          <div className={s.error} role="alert">
            {warning}
          </div>
        )}
        <div className={s.thumbs}>
          {covers.map((src, i) => (
            <button
              type="button"
              key={src}
              onClick={() => {
                setCover(src)
                setFile(null)
                setWarning('')
              }}
              aria-pressed={cover === src}
            >
              <img src={src} alt={'Обложка ' + (i + 1)} />
            </button>
          ))}
        </div>
        <label>
          Текст статьи
          <textarea
            rows={10}
            name="body"
            placeholder="Расскажите о поездке. Минимум 30 символов."
            minLength={30}
            maxLength={30000}
            required
            defaultValue={item?.body}
          />
        </label>
        <Submit mutation={save}>{item ? 'Сохранить изменения' : 'Опубликовать'}</Submit>
      </form>
    </div>
  )
}
