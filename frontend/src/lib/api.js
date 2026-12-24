
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'
).replace(/\/+$/, '')

let accessToken = null
let csrfToken = null
let sessionRestorePromise = null

async function parseResponse(response) {
  const text = await response.text()

  let data = {}

  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { detail: text }
    }
  }

  if (!response.ok) {
    const firstError = Object.values(data).flat(Infinity).find(
      (value) => typeof value === 'string'
    )

    throw new Error(
      data.detail || firstError || `Request failed (${response.status})`
    )
  }

  return data
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const headers = new Headers(options.headers || {})

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) {
    headers.set('X-CSRFToken', csrfToken)
  }

  if (options.authenticated && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: options.body === undefined
      ? undefined
      : JSON.stringify(options.body),
  })

  return parseResponse(response)
}

async function ensureCsrfToken() {
  if (csrfToken) return

  const data = await request('/auth/csrf/')
  csrfToken = data.csrfToken

  if (!csrfToken) {
    throw new Error('Unable to initialize CSRF protection.')
  }
}

async function authenticate(endpoint, credentials) {
  await ensureCsrfToken()

  const data = await request(`/auth/${endpoint}/`, {
    method: 'POST',
    body: credentials,
  })

  accessToken = data.access

  return {
    access: data.access,
    user: data.user,
  }
}

export const authApi = {
  login(credentials) {
    return authenticate('login', credentials)
  },

  register(userData) {
    return authenticate('register', userData)
  },

  async getMe() {
    return request('/auth/me/', {
      authenticated: true,
    })
  },

  async refresh() {
    await ensureCsrfToken()

    const data = await request('/auth/refresh/', {
      method: 'POST',
      body: {},
    })

    accessToken = data.access
    return data.access
  },

  async logout() {
    try {
      await ensureCsrfToken()

      await request('/auth/logout/', {
        method: 'POST',
        body: {},
      })
    } finally {
      accessToken = null
      sessionRestorePromise = null
    }
  },
}

// Restore a previous login after the browser reloads.
// The refresh token remains inside the backend's HttpOnly cookie.
export function restoreSession() {
  if (!sessionRestorePromise) {
    sessionRestorePromise = (async () => {
      try {
        await ensureCsrfToken()

        const access = await authApi.refresh()
        const profile = await authApi.getMe()

        return {
          access,
          user: profile.user,
        }
      } catch {
        accessToken = null
        return null
      }
    })()
  }

  return sessionRestorePromise
}
