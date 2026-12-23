import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, NavLink, Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { PencilLine, UserRound, Bookmark } from 'lucide-react'
import '@fontsource-variable/manrope'
import { cache, refresh } from './api'
import { Notice } from './ui'
import Feed from './Feed'
import { Login, Profile, ArticlePage, Editor } from './Pages'
import s from './style.module.css'

function Header({ user }) {
  return (
    <header className={s.header}>
      <div className={s.bar}>
        <Link className={s.logo} to="/">
          <img src="/mark.svg" alt="" />
          Тропа
        </Link>
        <nav>
          <NavLink end to="/">
            Лента
          </NavLink>
          <NavLink to="/saved">
            <Bookmark size={18} />
            Избранное
          </NavLink>
        </nav>
        <div className={s.actions}>
          <Link to="/new" className={s.primary}>
            <PencilLine size={18} />
            Написать
          </Link>
          <Link
            to={user ? '/profile' : '/login'}
            className={s.outline}
            aria-label={user ? 'Профиль' : 'Войти'}
          >
            <UserRound size={18} />
            <span>{user ? user.name : 'Войти'}</span>
          </Link>
        </div>
      </div>
    </header>
  )
}
function App() {
  const loc = useLocation()
  const {
    data: user,
    isPending,
    error,
    refetch,
  } = useQuery({ queryKey: ['session'], queryFn: refresh, staleTime: Infinity })
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  const protect = (page) =>
    user ? page : <Navigate replace to="/login" state={{ next: loc.pathname + loc.search }} />
  return (
    <>
      <Header user={user} />
      <main className={s.main}>
        {error ? (
          <Notice error={error} retry={refetch} />
        ) : isPending ? (
          <Notice>Загрузка…</Notice>
        ) : (
          <Routes>
            <Route path="/" element={<Feed user={user} />} />
            <Route
              path="/login"
              element={user ? <Navigate replace to={loc.state?.next || '/'} /> : <Login />}
            />
            <Route path="/saved" element={protect(<Feed scope="saved" user={user} />)} />
            <Route path="/profile" element={protect(<Profile user={user} />)} />
            <Route path="/new" element={protect(<Editor />)} />
            <Route path="/article/:id" element={<ArticlePage user={user} />} />
            <Route path="/article/:id/edit" element={protect(<ArticlePage user={user} editing />)} />
            <Route
              path="*"
              element={
                <Notice>
                  Страница не найдена. <Link to="/">Вернуться в ленту</Link>
                </Notice>
              }
            />
          </Routes>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={cache}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
)
