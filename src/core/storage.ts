import { meta } from './workspace'
import type { Role, State } from './types'

const key = meta.slug + ':workspace:v1'
const roleKey = meta.slug + ':role:v1'

/** 跨标签页共享的部分；身份（role）按标签页隔离，不写进这里。 */
export type SharedState = Omit<State, 'role'>

const roles: Role[] = ['operator', 'reviewer', 'reader']

export function readShared(): SharedState | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    return { items: data.items, runs: data.runs, handoffs: data.handoffs }
  } catch {
    return undefined
  }
}

export function writeShared(state: SharedState) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

/** 首次载入时允许沿用旧版共享状态里的身份；之后每个标签页各自保存。 */
export function legacyRole(): Role | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    return roles.includes(data?.role) ? data.role : undefined
  } catch {
    return undefined
  }
}

export function readRole(fallback: Role = 'operator'): Role {
  try {
    const role = sessionStorage.getItem(roleKey)
    if (roles.includes(role as Role)) return role as Role
  } catch {
    /* 会话存储不可用时退回默认身份 */
  }
  return fallback
}

export function writeRole(role: Role) {
  try {
    sessionStorage.setItem(roleKey, role)
  } catch {
    /* 会话存储不可用时不阻塞演示 */
  }
}

export { key as storageKey }
