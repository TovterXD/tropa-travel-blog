import { QueryClient } from '@tanstack/react-query'
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 20000, refetchOnWindowFocus: false } },
})
let token, refreshing

async function request(path, method, data, access) {
  const headers = {}
  if (access) headers.Authorization = 'Bearer ' + access
  const form = data instanceof FormData
  if (data && !form) headers['Content-Type'] = 'application/json'
  let response
  try {
    response = await fetch('/api' + path, { method, headers, body: form ? data : JSON.stringify(data) })
  } catch {
    throw Error('Нет связи с сервером. Проверьте подключение.')
  }
  if (response.status === 204) return
  const result = await response.json().catch(() => ({}))
  if (!response.ok)
    throw Object.assign(Error(result.message || 'Не удалось выполнить запрос'), {
      status: response.status,
    })
  return result
}
function remember(result) {
  token = result?.access
  cache.setQueryData(['session'], result?.user || null)
  return result?.user || null
}
export function refresh() {
  if (!refreshing)
    refreshing = request('/auth/refresh', 'POST')
      .then(remember)
      .catch((error) => {
        if (error.status === 401) return remember(null)
        throw error
      })
      .finally(() => {
        refreshing = null
      })
  return refreshing
}
export async function auth(action, data) {
  const result = await request('/auth/' + action, 'POST', data)
  cache.removeQueries({ queryKey: ['articles'] })
  return remember(result)
}
export async function api(path, method = 'GET', data) {
  const access = token
  try {
    return await request(path, method, data, access)
  } catch (error) {
    if (!access || error.status !== 401) throw error
    if (access === token) await refresh()
    if (!token) throw error
    return request(path, method, data, token)
  }
}
