export type Role = 'user' | 'editor' | 'admin'

export interface User {
  id: number
  email: string
  username: string
  role: Role
  is_active: boolean
  must_change_password: boolean
  created_at: string
}

export interface Exhibition {
  id: number
  slug: string
  name: string
  tagline: string
  description: string
  color: string
  icon: string
  architecture: 'tower' | 'dome' | 'eco' | 'hangar' | 'observatory' | 'agora' | string
  position_x: number
  position_z: number
  order: number
  innovation_count: number
}

export interface Source { label: string; url: string }

export interface Innovation {
  id: number
  slug: string
  name: string
  year: number
  summary: string
  description: string
  how_it_works: string
  problem_solved: string
  impact: string
  inventor: string
  is_fictional: boolean
  sources: Source[]
  image_url: string | null
  video_url: string | null
  model_shape: string
  featured: boolean
  exhibition_id: number
  exhibition_slug: string
  exhibition_name: string
  exhibition_color: string
  category_id: number | null
  category_name: string | null
}

export interface InnovationDetail extends Innovation { related: Innovation[] }
export interface ExhibitionDetail extends Exhibition { innovations: Innovation[] }
export interface Category { id: number; slug: string; name: string; exhibition_id: number | null }

export interface QuizSummary {
  id: number
  slug: string
  title: string
  description: string
  difficulty: 'facile' | 'moyen' | 'difficile'
  time_limit_seconds: number | null
  exhibition_slug: string | null
  question_count: number
}
export interface QuizPublic extends QuizSummary {
  questions: { id: number; text: string; answers: { id: number; text: string }[] }[]
}
export interface Badge { code: string; name: string; description: string; icon: string }
export interface QuizResult {
  score: number
  total: number
  percent: number
  results: {
    question_id: number; question: string; chosen_answer_id: number | null; correct_answer_id: number
    correct_answer: string; is_correct: boolean; explanation: string
  }[]
  new_badges: Badge[]
}
export interface LeaderboardEntry {
  display_name: string; quiz_title: string; percent: number; score: number; total: number
  duration_seconds: number | null; created_at: string
}
export interface Passport {
  mode: 'guest' | 'account'
  username: string | null
  rooms_visited: string[]
  innovations_discovered: string[]
  total_rooms: number
  total_innovations: number
  progress_percent: number
  scores: LeaderboardEntry[]
  badges: Badge[]
  all_badges: Badge[]
  history: { kind: string; label: string | null; at: string }[]
}
export interface ChatMessage { role: 'user' | 'assistant'; content: string; links?: { label: string; to: string }[]; suggestions?: string[]; mode?: string }
export interface ChatResponse { reply: string; mode: 'local' | 'claude'; links: { label: string; to: string }[]; suggestions: string[] }

export interface Proposal {
  id: number; name: string; domain: string; problem: string; solution: string; impact: string
  image_url: string | null; author_name: string; status: 'pending' | 'approved' | 'rejected'
  featured: boolean; moderation_note: string; created_at: string
}

export interface TimelineYear { year: number; is_fiction_period: boolean; items: Innovation[] }
export interface PublicStats { innovations: number; historical: number; fictional: number; rooms: number; years: number }
