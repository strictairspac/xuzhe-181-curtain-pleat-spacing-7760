import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { legacyRole, readRole, readShared, storageKey, writeRole, writeShared } from './storage'
import type { SharedState } from './storage'
import { evaluate } from '../domain/analysis'
import { ensureHandoff } from './shift'
import { validateFields } from './validation'
import type { Item, Parameters, Role, Snapshot, State, TrialPanel } from './types'

export function createWorkspace() {
  const seeded: SharedState = { items: structuredClone(seedRecords), runs: [], handoffs: [] }
  const stored = readShared()
  const initial = stored ?? seeded
  if (!stored) writeShared(seeded)
  let current: State = { ...initial, role: readRole(legacyRole() ?? 'operator') }
  const observers = new Set<() => void>()

  function publish(next: State) {
    current = next
    for (const refresh of observers) refresh()
  }

  /** 每次写操作都以存储里的最新状态为底稿，避免并发标签页互相覆盖。 */
  function latest(): SharedState {
    return readShared() ?? { items: current.items, runs: current.runs, handoffs: current.handoffs }
  }

  function commit(next: SharedState, role: Role = current.role) {
    const error = writeShared(next)
    if (!error) publish({ ...next, role })
    return error
  }

  function reload() {
    const shared = readShared()
    if (shared) publish({ ...shared, role: current.role })
  }

  if (typeof window !== 'undefined') {
    // 别的标签页写入后同步到本页；身份保持本标签页的选择。
    window.addEventListener('storage', event => {
      if (event.key === null || event.key === storageKey) reload()
    })
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    /** 身份按标签页隔离：录入员和复核员可在不同标签页并发作业。 */
    role(role: Role) {
      writeRole(role)
      publish({ ...current, role })
      return ''
    },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      const shared = latest()
      const items = !item.id
        ? [...shared.items, { ...item, id: crypto.randomUUID() }]
        : shared.items.map(existing => existing.id === item.id ? item : existing)
      return commit({ ...shared, items })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const shared = latest()
      return commit({ ...shared, items: shared.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const shared = latest()
      const items = shared.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const panels: TrialPanel[] = items.map(item => ({ id: item.id, name: item.name, group: item.group, values: { ...item.values } }))
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
          panels,
        }
        return commit({ ...shared, runs: [run, ...shared.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    /**
     * 签发：以存储中的最新量尺与首签为准。
     * 重复签发只回显原样单，不新增、不改写首签的时间、说明和开工窗位。
     */
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      const shared = latest()
      const run = shared.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (shared.handoffs.some(handoff => handoff.runId === runId)) {
        reload()
        return ''
      }
      if (!note.trim()) return '请填写交接说明。'
      try {
        const next = ensureHandoff(shared.handoffs, run, shared.items, note.trim())
        return commit({ ...shared, handoffs: next.handoffs })
      } catch {
        return '签发未完成，请检查当前量尺和参数。'
      }
    },
  }
}

export const workspace = createWorkspace()
