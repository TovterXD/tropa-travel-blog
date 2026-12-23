import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Bookmark, ArrowLeft, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api, cache } from './api'
import s from './style.module.css'

export function Notice({ error, retry, children }) {
  return (
    <section className={s.notice} role={error ? 'alert' : 'status'}>
      {error && <TriangleAlert />}
      <p>{error?.message || children}</p>
      {retry && (
        <button className={s.outline} onClick={retry}>
          Повторить
        </button>
      )}
    </section>
  )
}
export function Back() {
  const nav = useNavigate(),
    loc = useLocation()
  return (
    <button className={s.link} onClick={() => (loc.state?.from ? nav(-1) : nav('/'))}>
      <ArrowLeft size={18} />
      {loc.state?.from ? 'Назад' : 'В ленту'}
    </button>
  )
}
export function Meta({ item }) {
  return (
    <div className={s.meta}>
      {item.author.name}
      <i />
      {new Date(item.createdAt).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}
    </div>
  )
}
export function Save({ item, user }) {
  const nav = useNavigate(),
    loc = useLocation()
  const [busy, setBusy] = useState(false)
  const change = useMutation({
    mutationFn: () => api('/articles/' + item.id + '/favorite', item.saved ? 'DELETE' : 'PUT'),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['articles'] }),
  })
  const label = item.saved ? 'Убрать из избранного' : 'В избранное'
  return (
    <div className={s.saveBox}>
      <button
        className={s.save}
        aria-label={label}
        title={label}
        aria-pressed={item.saved}
        disabled={busy}
        onClick={async () => {
          if (!user) return nav('/login', { state: { next: loc.pathname + loc.search } })
          setBusy(true)
          try {
            await change.mutateAsync()
          } catch {
            /* Ошибку выводим рядом с кнопкой. */
          } finally {
            setBusy(false)
          }
        }}
      >
        <Bookmark size={20} fill={item.saved ? 'currentColor' : 'none'} />
      </button>
      {change.error && (
        <button className={s.tip} onClick={() => change.reset()}>
          {change.error.message} ×
        </button>
      )}
    </div>
  )
}
export function Card({ item, user }) {
  return (
    <article className={s.card}>
      <Link to={'/article/' + item.id} state={{ from: true }}>
        <div className={s.photo}>
          <img loading="lazy" src={item.cover} alt="" />
          <span>{item.category}</span>
        </div>
        <h3>{item.title}</h3>
        <Meta item={item} />
      </Link>
      <Save item={item} user={user} />
    </article>
  )
}
