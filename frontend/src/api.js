const TOKEN_KEY = 'mi_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

function queryString(query) {
  if (!query) return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value)
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

export async function api(path, options = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let body
  if (options.form) body = options.form
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }
  let response
  try {
    response = await fetch(`/api${path}${queryString(options.query)}`, {
      method: options.method || 'GET',
      headers,
      body,
    })
  } catch {
    throw new Error('Пайвастшавӣ ба сервер нашуд')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth')) {
      setToken('')
      window.dispatchEvent(new Event('mi-unauthorized'))
    }
    throw new Error(data.error || 'Хатогӣ')
  }
  return data
}
