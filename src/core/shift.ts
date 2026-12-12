import type { Handoff, Item, PanelStop, Parameters, Result, ShiftPanel, Snapshot } from './types'
import { evaluate, place } from '../domain/analysis'
import { sharesJig } from '../domain/records'

type TrialRow = {
  id: string
  name: string
  group: string
  /** 试排时冻结的量尺值；旧版快照没有保存时用现行量尺并改由落点比对。 */
  values?: Record<string, string | number>
  /** 旧版快照里能读到的落点，用来判断试排后是否复尺。 */
  recorded?: { first?: number; last?: number; pitch?: number; pleat?: number }
}

const number = (text: string) => Number(text)
const close = (a: number, b: number) => Math.abs(a - b) < 0.06

/** 从旧版快照的 inputs（「名称 · 记录 id」）和发现行里还原参与试排的帘幅。 */
function legacyRows(run: Snapshot, items: Item[]): TrialRow[] {
  const byId = new Map(items.map(item => [item.id, item]))
  const byName = new Map(items.map(item => [item.name, item]))
  return run.inputs.map(input => {
    const split = input.lastIndexOf(' · ')
    const name = split >= 0 ? input.slice(0, split) : input
    const id = split >= 0 ? input.slice(split + 3) : input
    const item = byId.get(id) ?? byName.get(name)
    const finding = item ? run.result.findings.find(row => row.id === item.id) : undefined
    const hooks = finding?.detail.match(/布面首末钩 ([\d.]+) mm 和 ([\d.]+) mm/)
    return {
      id: item?.id ?? id,
      name: item?.name ?? name,
      group: item?.group ?? '',
      recorded: hooks ? { first: number(hooks[1]), last: number(hooks[2]) } : undefined,
    }
  })
}

function trialRows(run: Snapshot, items: Item[]): TrialRow[] {
  if (run.panels?.length) return run.panels.map(panel => ({ ...panel, values: panel.values as Record<string, string | number> }))
  return legacyRows(run, items)
}

/** 试排后是否被复尺：新版比量尺值，旧版比当时记录的布面落点。 */
function remeasured(row: TrialRow, item: Item, parameters: Parameters) {
  if (row.values) {
    return Object.keys(item.values).some(key => String(item.values[key]) !== String(row.values?.[key]))
  }
  if (!row.recorded?.first || !row.recorded?.last) return false
  const current = place(item, parameters)
  if (current.first === undefined || current.last === undefined) return false
  return !close(current.first, row.recorded.first) || !close(current.last, row.recorded.last)
}

/** 只保留本班开工帘幅的试排结果，行文格式与完整试排一致。 */
export function resultFor(items: Item[], parameters: Parameters): Result {
  return evaluate(items, parameters)
}

export type Plan = { panels: ShiftPanel[]; stopped: PanelStop[]; result: Result }

/**
 * 根据签样时点的现行量尺和试排参数，决定本班能缝哪几幅。
 *
 * 规则：
 * - 试排后被复尺的帘幅，旧凭证落点已经失效；本班不再试排，停缝。
 * - 量尺没变、仍满足方案的帘幅开工，落点按现行量尺复核。
 * - 排练室两幅帘共用一套定位靠模：只开其中一幅就要另拆装一次，
 *   因此同组帘幅必须一起开工；同组有一幅停缝，另一幅也停缝待同批。
 */
export function planShift(run: Snapshot, items: Item[]): Plan {
  const byId = new Map(items.map(item => [item.id, item]))
  const rows = trialRows(run, items)
  const stopped: PanelStop[] = []
  const ready: { row: TrialRow; item: Item; located: ReturnType<typeof place> }[] = []

  for (const row of rows) {
    const item = byId.get(row.id)
    if (!item) {
      stopped.push({ id: row.id, name: row.name, group: row.group, reason: '量尺记录已删除，原落点无法复核。' })
      continue
    }
    if (remeasured(row, item, run.parameters)) {
      stopped.push({
        id: item.id,
        name: item.name,
        group: item.group,
        reason: '试排后被复尺，原凭证落点作废；本班不再试排，停缝待下批。',
        values: { ...item.values },
      })
      continue
    }
    const located = place(item, run.parameters)
    if (located.pleat === undefined || located.issue) {
      stopped.push({
        id: item.id, name: item.name, group: item.group,
        reason: located.issue + (located.pleat === undefined ? '' : '，本班停缝。'),
        values: { ...item.values },
      })
      continue
    }
    ready.push({ row, item, located })
  }

  // 共用定位靠模的组：任一帘幅停缝，同组其余帘幅也不能单独拆装，整组停缝。
  const stoppedGroups = new Set(stopped.filter(panel => sharesJig(panel.group)).map(panel => panel.group))
  if (stoppedGroups.size) {
    for (const entry of ready.filter(entry => stoppedGroups.has(entry.item.group))) {
      const siblings = stopped.filter(panel => panel.group === entry.item.group).map(panel => panel.name)
      stopped.push({
        id: entry.item.id,
        name: entry.item.name,
        group: entry.item.group,
        reason: siblings.join('、') + '本班停缝；两幅共用定位靠模，单独做要拆装两次、接缝褶线容易错位，'
          + '改为与同组同批对花。',
        values: { ...entry.item.values },
      })
    }
  }

  const started = ready.filter(entry => !stoppedGroups.has(entry.item.group))
  const panels: ShiftPanel[] = started.map(entry => ({
    id: entry.item.id,
    name: entry.item.name,
    group: entry.item.group,
    cloth: Number(entry.item.values.cloth),
    first: entry.located.first as number,
    last: entry.located.last as number,
    pleat: entry.located.pleat as number,
    pitch: entry.located.pitch as number,
  }))
  stopped.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  return { panels, stopped, result: resultFor(started.map(entry => entry.item), run.parameters) }
}

/** 签发与重试共用：已有首签原样返回，不新增样单、不改换首签内容。 */
export function ensureHandoff(handoffs: Handoff[], run: Snapshot, items: Item[], note: string) {
  const existing = handoffs.find(handoff => handoff.runId === run.id)
  if (existing) return { handoffs, created: existing }
  const plan = planShift(run, items)
  const handoff: Handoff = {
    runId: run.id,
    at: new Date().toISOString(),
    note,
    panels: plan.panels,
    stopped: plan.stopped,
    result: plan.result,
  }
  return { handoffs: [handoff, ...handoffs], created: handoff }
}
