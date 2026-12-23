import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  ArrowDownWideNarrow,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Mountain,
  Map,
  Building2,
  Utensils,
  Backpack,
  Sparkles,
  X,
} from 'lucide-react'
import { categories } from '../shared/content'
import { api } from './api'
import { Notice, Card } from './ui'
import s from './style.module.css'

const icons = [Map, Building2, Mountain, Utensils, Backpack]
function Hero() {
  const { data } = useQuery({
    queryKey: ['articles', 'featured'],
    queryFn: () => api('/articles?scope=featured'),
  })
  const [slide, setSlide] = useState(0)
  const list = data?.items || []
  if (!list.length) return null
  const item = list[slide % list.length]
  return (
    <section className={s.hero} aria-label="Выбор редакции">
      <img className={s.background} src={item.cover} alt="" fetchPriority="high" />
      <div className={s.feature} aria-live="polite">
        <div className={s.label}>
          <Sparkles size={17} fill="currentColor" />
          Выбор редакции
        </div>
        <h1>{item.title}</h1>
        <Link className={s.read} to={'/article/' + item.id} state={{ from: true }}>
          Читать статью
          <ArrowRight size={19} />
        </Link>
      </div>
      <div className={s.slider}>
        <div className={s.dots}>
          {list.map((article, i) => (
            <button
              key={article.id}
              aria-label={'Слайд ' + (i + 1)}
              aria-pressed={slide === i}
              onClick={() => setSlide(i)}
            />
          ))}
        </div>
        <button aria-label="Назад" onClick={() => setSlide((slide + list.length - 1) % list.length)}>
          <ChevronLeft />
        </button>
        <button aria-label="Вперёд" onClick={() => setSlide((slide + 1) % list.length)}>
          <ChevronRight />
        </button>
      </div>
    </section>
  )
}
export default function Feed({ scope, user }) {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || '',
    cat = params.get('category') || '',
    sort = params.get('sort') || 'new'
  const [search, setSearch] = useState(q)
  useEffect(() => setSearch(q), [q])
  useEffect(() => {
    if (search.trim() === q) return
    const t = setTimeout(() => {
      const p = new URLSearchParams(params)
      p.delete('page')
      if (search.trim()) p.set('q', search.trim())
      else p.delete('q')
      setParams(p, { replace: true })
    }, 350)
    return () => clearTimeout(t)
  }, [search, q, params, setParams])
  function update(key, value) {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
    if (key === 'page') document.getElementById('feed')?.scrollIntoView()
  }
  const query = new URLSearchParams(params)
  query.delete('scope')
  if (scope) query.set('scope', scope)
  const { data, error, refetch } = useQuery({
    queryKey: ['articles', user?.id, query.toString()],
    queryFn: () => api('/articles?' + query),
  })
  const reset = () => {
    setSearch('')
    setParams({})
  }
  return (
    <>
      {!scope && <Hero />}
      <section className={s.feed} id="feed">
        <div className={s.line}>
          <h2>{scope === 'saved' ? 'Избранное' : scope === 'mine' ? 'Мои статьи' : 'Лента статей'}</h2>
          <div className={s.search}>
            <Search size={20} />
            <input
              aria-label="Поиск по статьям"
              maxLength={80}
              placeholder="Поиск по статьям"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch('')} aria-label="Очистить">
                <X size={17} />
              </button>
            )}
          </div>
        </div>
        <div className={s.tools}>
          <div className={s.chips}>
            {['Все', ...categories].map((name, i) => {
              const Icon = icons[i - 1]
              return (
                <button
                  key={name}
                  onClick={() => update('category', i ? name : '')}
                  aria-pressed={i ? name === cat : !cat}
                >
                  {Icon && <Icon size={17} />}
                  {name}
                </button>
              )
            })}
          </div>
          <label className={s.sort}>
            <ArrowDownWideNarrow size={18} />
            {sort === 'new' ? 'Сначала новые' : 'Сначала старые'}
            <ChevronDown size={16} />
            <select
              aria-label="Сортировка"
              value={sort}
              onChange={(e) => update('sort', e.target.value)}
            >
              <option value="new">Сначала новые</option>
              <option value="old">Сначала старые</option>
            </select>
          </label>
        </div>
        {error ? (
          <>
            <Notice error={error} retry={refetch} />
            <button className={s.link} onClick={reset}>
              Сбросить фильтры
            </button>
          </>
        ) : !data ? (
          <Notice>Загружаем статьи…</Notice>
        ) : !data.items.length ? (
          <div className={s.notice}>
            {q || cat || params.has('page') ? (
              <>
                <p>По вашему запросу ничего не нашлось</p>
                <button className={s.outline} onClick={reset}>
                  Сбросить фильтры
                </button>
              </>
            ) : scope === 'mine' ? (
              <>
                <p>У вас пока нет публикаций</p>
                <Link className={s.primary} to="/new">
                  Написать статью
                </Link>
              </>
            ) : (
              <>
                <p>
                  {scope ? 'Сохраняйте статьи с помощью закладки на обложке' : 'Здесь пока нет статей'}
                </p>
                <Link className={s.link} to="/">
                  К ленте
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className={s.grid}>
            {data.items.map((item) => (
              <Card key={item.id} item={item} user={user} />
            ))}
          </div>
        )}
        {data?.pages > 1 && (
          <nav className={s.pages} aria-label="Страницы">
            <button
              disabled={data.page === 1}
              onClick={() => update('page', data.page - 1)}
              aria-label="Предыдущая страница"
            >
              <ChevronLeft />
            </button>
            {Array.from(
              { length: Math.min(data.pages, 5) },
              (_, i) => Math.max(1, Math.min(data.page - 2, data.pages - 4)) + i,
            ).map((n) => (
              <button key={n} aria-pressed={n === data.page} onClick={() => update('page', n)}>
                {n}
              </button>
            ))}
            <button
              disabled={data.page === data.pages}
              onClick={() => update('page', data.page + 1)}
              aria-label="Следующая страница"
            >
              <ChevronRight />
            </button>
          </nav>
        )}
      </section>
    </>
  )
}
