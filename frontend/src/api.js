const BASE = '/api'

let authToken = localStorage.getItem('sn_token') || ''

export function setToken(token) {
  authToken = token || ''
  if (token) localStorage.setItem('sn_token', token)
  else localStorage.removeItem('sn_token')
}

export function getToken() {
  return authToken
}

async function request(path, { method = 'GET', body, formData } = {}) {
  const headers = {}
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`
  let payload
  if (formData) {
    payload = formData
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload })
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = data?.detail
    throw new Error(typeof msg === 'string' ? msg : msg?.[0]?.msg || `Request failed (${res.status})`)
  }
  return data
}

export const api = {
  // auth
  register: (b) => request('/auth/register', { method: 'POST', body: b }),
  login: (b) => request('/auth/login', { method: 'POST', body: b }),
  me: () => request('/auth/me'),
  changePassword: (b) => request('/auth/change-password', { method: 'POST', body: b }),
  forgotPassword: (b) => request('/auth/forgot-password', { method: 'POST', body: b }),
  resetPassword: (b) => request('/auth/reset-password', { method: 'POST', body: b }),
  deleteAccount: () => request('/auth/account', { method: 'DELETE' }),

  // sermons
  listSermons: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString()
    return request(`/sermons${qs ? `?${qs}` : ''}`)
  },
  createSermon: (b) => request('/sermons', { method: 'POST', body: b }),
  getSermon: (id) => request(`/sermons/${id}`),
  updateSermon: (id, b) => request(`/sermons/${id}`, { method: 'PATCH', body: b }),
  deleteSermon: (id) => request(`/sermons/${id}`, { method: 'DELETE' }),
  uploadAudio: (id, file) => {
    const fd = new FormData()
    fd.append('file', file)
    return request(`/sermons/${id}/audio`, { method: 'POST', formData: fd })
  },
  audioUrl: (id) => `${BASE}/sermons/${id}/audio?token=${getToken()}`,

  // transcription
  getSegments: (id) => request(`/sermons/${id}/segments`),
  addSegments: (id, segments) => request(`/sermons/${id}/segments`, { method: 'POST', body: { segments } }),
  updateSegment: (segId, b) => request(`/segments/${segId}`, { method: 'PATCH', body: b }),
  deleteSegment: (segId) => request(`/segments/${segId}`, { method: 'DELETE' }),
  getTranscript: (id) => request(`/sermons/${id}/transcript`),
  transcribeChunk: (id, blob, filename = 'chunk.webm') => {
    const fd = new FormData()
    fd.append('file', new File([blob], filename, { type: blob.type || 'audio/webm' }))
    return request(`/sermons/${id}/transcribe-chunk`, { method: 'POST', formData: fd })
  },
  sttStatus: () => request('/stt/status'),

  // notes
  listNotes: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString()
    return request(`/notes${qs ? `?${qs}` : ''}`)
  },
  listSermonNotes: (id) => request(`/sermons/${id}/notes`),
  createNote: (sermonId, b) => request(`/sermons/${sermonId}/notes`, { method: 'POST', body: b }),
  updateNote: (id, b) => request(`/notes/${id}`, { method: 'PATCH', body: b }),
  deleteNote: (id) => request(`/notes/${id}`, { method: 'DELETE' }),

  // bookmarks
  listBookmarks: () => request('/bookmarks'),
  listSermonBookmarks: (id) => request(`/sermons/${id}/bookmarks`),
  createBookmark: (sermonId, b) => request(`/sermons/${sermonId}/bookmarks`, { method: 'POST', body: b }),
  updateBookmark: (id, b) => request(`/bookmarks/${id}`, { method: 'PATCH', body: b }),
  deleteBookmark: (id) => request(`/bookmarks/${id}`, { method: 'DELETE' }),

  // bible references
  listReferences: (id) => request(`/sermons/${id}/references`),
  createReference: (id, b) => request(`/sermons/${id}/references`, { method: 'POST', body: b }),
  detectReferences: (id) => request(`/sermons/${id}/references/detect`, { method: 'POST' }),
  deleteReference: (id) => request(`/references/${id}`, { method: 'DELETE' }),

  // bible
  bibleBooks: () => request('/bible/books'),
  bibleChapter: (book, chapter) => request(`/bible/${encodeURIComponent(book)}/${chapter}`),
  bibleSearch: (q, book, chapter) => request(`/bible/search?q=${encodeURIComponent(q)}&book=${encodeURIComponent(book)}&chapter=${chapter}`),
  listFavorites: () => request('/bible/favorites'),
  addFavorite: (b) => request('/bible/favorites', { method: 'POST', body: b }),
  removeFavorite: (id) => request(`/bible/favorites/${id}`, { method: 'DELETE' }),

  // insights
  getInsights: (id) => request(`/sermons/${id}/insights`),
  generateInsights: (id) => request(`/sermons/${id}/insights`, { method: 'POST' }),
  updateInsights: (id, payload) => request(`/sermons/${id}/insights`, { method: 'PATCH', body: { payload } }),
  aiStatus: () => request('/ai/status'),

  // reports & settings
  reports: () => request('/reports/overview'),
  getSettings: () => request('/settings'),
  updateSettings: (b) => request('/settings', { method: 'PUT', body: b }),
  updateProfile: (b) => request('/profile', { method: 'PATCH', body: b }),
}
