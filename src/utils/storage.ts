import type { CategoriaInsumo, InsumoSecoDTO, TanqueDTO, User } from '../types'

const TOKEN_STORAGE_KEY = 'finca314_token'
const USER_STORAGE_KEY = 'finca314_user'
const INSUMOS_CACHE_KEY = 'finca314_cache_insumos'
const TANQUES_CACHE_KEY = 'finca314_cache_tanques'

function readJsonArray<T>(key: string): T[] {
  const raw = localStorage.getItem(key)
  if (!raw) return []

  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    localStorage.removeItem(key)
    return []
  }
}

export function getCachedInsumos(): InsumoSecoDTO[] {
  return readJsonArray<InsumoSecoDTO>(INSUMOS_CACHE_KEY)
}

export function saveCachedInsumos(insumos: InsumoSecoDTO[]): void {
  localStorage.setItem(INSUMOS_CACHE_KEY, JSON.stringify(insumos))
}

export function mergeCachedInsumosCategory(
  categoria: CategoriaInsumo,
  categoryItems: InsumoSecoDTO[]
): InsumoSecoDTO[] {
  const existing = getCachedInsumos()
  const withoutCategory = existing.filter((item) => item.categoria !== categoria)
  const merged = [...withoutCategory, ...categoryItems]
  saveCachedInsumos(merged)
  return merged
}

export function getCachedTanques(): TanqueDTO[] {
  return readJsonArray<TanqueDTO>(TANQUES_CACHE_KEY)
}

export function saveCachedTanques(tanques: TanqueDTO[]): void {
  localStorage.setItem(TANQUES_CACHE_KEY, JSON.stringify(tanques))
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_STORAGE_KEY)
  if (!raw) return null

  try {
    return JSON.parse(raw) as User
  } catch {
    localStorage.removeItem(USER_STORAGE_KEY)
    return null
  }
}

export function saveAuthSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token)
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY)
  localStorage.removeItem(USER_STORAGE_KEY)
}
