/**
 * Client HTTP de l'API HUMANITY 2046.
 * - Cookies httpOnly (session) envoyés automatiquement (même origine via le proxy Vite).
 * - En-tête X-Requested-With : protection CSRF exigée par le backend.
 * - En-tête X-Visitor-Token : identifiant anonyme du mode visiteur sans inscription.
 * Aucune clé secrète n'est présente côté frontend.
 */
import type {
  Category, ChatMessage, ChatResponse, Exhibition, ExhibitionDetail, Innovation, InnovationDetail,
  LeaderboardEntry, Passport, Proposal, PublicStats, QuizPublic, QuizResult, QuizSummary, TimelineYear, User,
} from './types'

const BASE = import.meta.env.VITE_API_URL ?? ''
const TOKEN_KEY = 'h2046-visitor-token'

export function getVisitorToken(): string {
  let token = localStorage.getItem(TOKEN_KEY)
  if (!token || !/^[0-9a-f-]{36}$/i.test(token)) {
    token = crypto.randomUUID()
    localStorage.setItem(TOKEN_KEY, token)
  }
  return token
}

export class ApiError extends Error {
  status: number
  errors?: { field: string; message: string }[]
  constructor(status: number, message: string, errors?: { field: string; message: string }[]) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('X-Requested-With', 'humanity2046')
  headers.set('X-Visitor-Token', getVisitorToken())
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers, credentials: 'include' })
  } catch {
    throw new ApiError(0, "Impossible de joindre le serveur. Vérifiez que l'API est démarrée.")
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : 'Une erreur est survenue.'
    const extra = data.errors?.length ? ` (${data.errors.map((e: { field: string; message: string }) => e.field || e.message).join(', ')})` : ''
    throw new ApiError(res.status, detail + extra, data.errors)
  }
  return data as T
}

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) })

export const api = {
  // Musée
  stats: () => request<PublicStats>('/api/stats/public'),
  exhibitions: () => request<Exhibition[]>('/api/exhibitions'),
  exhibition: (slug: string) => request<ExhibitionDetail>(`/api/exhibitions/${encodeURIComponent(slug)}`),
  categories: () => request<Category[]>('/api/categories'),
  innovations: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') qs.set(k, String(v)) })
    return request<{ items: Innovation[]; total: number }>(`/api/innovations?${qs}`)
  },
  innovation: (slug: string) => request<InnovationDetail>(`/api/innovations/${encodeURIComponent(slug)}`),
  timeline: () => request<TimelineYear[]>('/api/timeline'),

  // Authentification
  me: () => request<User>('/api/auth/me'),
  login: (email: string, password: string) => request<User>('/api/auth/login', json('POST', { email, password })),
  register: (email: string, username: string, password: string) =>
    request<User>('/api/auth/register', json('POST', { email, username, password })),
  logout: () => request<void>('/api/auth/logout', json('POST')),
  changePassword: (current_password: string, new_password: string) =>
    request<User>('/api/auth/change-password', json('POST', { current_password, new_password })),

  // Quiz
  quizzes: () => request<QuizSummary[]>('/api/quizzes'),
  quiz: (slug: string) => request<QuizPublic>(`/api/quizzes/${encodeURIComponent(slug)}`),
  submitQuiz: (slug: string, answers: Record<number, number>, duration_seconds: number | null, display_name: string) =>
    request<QuizResult>(`/api/quizzes/${encodeURIComponent(slug)}/submit`, json('POST', { answers, duration_seconds, display_name })),
  leaderboard: (quiz?: string) => request<LeaderboardEntry[]>(`/api/leaderboard${quiz ? `?quiz=${encodeURIComponent(quiz)}` : ''}`),

  // Passeport
  passport: () => request<Passport>('/api/passport'),
  visit: (kind: 'room' | 'innovation', slug: string) =>
    request<{ ok: boolean; new_badges: { code: string; name: string }[] }>('/api/passport/visit', json('POST', { kind, slug })),

  // AURA
  assistantStatus: () => request<{ mode: 'local' | 'claude'; label: string }>('/api/assistant/status'),
  chat: (message: string, history: ChatMessage[]) =>
    request<ChatResponse>('/api/assistant/chat', json('POST', {
      message, history: history.slice(-8).map(({ role, content }) => ({ role, content: content.slice(0, 2000) })),
    })),

  // Propositions 2050
  proposals: () => request<Proposal[]>('/api/proposals'),
  submitProposal: (form: FormData) => request<Proposal>('/api/proposals', { method: 'POST', body: form }),
}

export const adminApi = {
  stats: () => request<Record<string, any>>('/api/admin/stats'),
  createInnovation: (data: unknown) => request<Innovation>('/api/admin/innovations', json('POST', data)),
  updateInnovation: (id: number, data: unknown) => request<Innovation>(`/api/admin/innovations/${id}`, json('PUT', data)),
  deleteInnovation: (id: number) => request<void>(`/api/admin/innovations/${id}`, json('DELETE')),
  upload: (file: File) => { const f = new FormData(); f.append('file', file); return request<{ url: string }>('/api/admin/uploads', { method: 'POST', body: f }) },
  updateExhibition: (id: number, data: unknown) => request<Exhibition>(`/api/admin/exhibitions/${id}`, json('PUT', data)),
  createCategory: (data: unknown) => request<Category>('/api/admin/categories', json('POST', data)),
  updateCategory: (id: number, data: unknown) => request<Category>(`/api/admin/categories/${id}`, json('PUT', data)),
  deleteCategory: (id: number) => request<void>(`/api/admin/categories/${id}`, json('DELETE')),
  quizzes: () => request<any[]>('/api/admin/quizzes'),
  createQuiz: (data: unknown) => request<any>('/api/admin/quizzes', json('POST', data)),
  updateQuiz: (id: number, data: unknown) => request<any>(`/api/admin/quizzes/${id}`, json('PUT', data)),
  deleteQuiz: (id: number) => request<void>(`/api/admin/quizzes/${id}`, json('DELETE')),
  proposals: (status?: string) => request<Proposal[]>(`/api/admin/proposals${status ? `?status=${status}` : ''}`),
  moderate: (id: number, data: { status: string; moderation_note: string; featured: boolean }) =>
    request<Proposal>(`/api/admin/proposals/${id}`, json('PUT', data)),
  deleteProposal: (id: number) => request<void>(`/api/admin/proposals/${id}`, json('DELETE')),
  users: () => request<User[]>('/api/admin/users'),
  updateUser: (id: number, data: { role?: string; is_active?: boolean }) => request<User>(`/api/admin/users/${id}`, json('PUT', data)),
  audit: () => request<any[]>('/api/admin/audit'),
}
