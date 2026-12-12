import type { Finding, Item, Parameters, PlotLayout, Result } from '../core/types'

const mm = (value: number) => value.toFixed(1) + ' mm'

function place(item: Item, parameters: Parameters) {
  const { cloth, cover, hooks, left, right } = item.values
  const { inset, minPleat, maxPleat, minPitch } = parameters
  const width = Number(cloth) - Number(left) - Number(right)
  const insetWidth = Number(inset)
  const hookCount = Number(hooks)
  const intervals = hookCount - 1
  const visibleSpan = Number(cover) - 2 * insetWidth
  if (!Number.isInteger(hookCount) || intervals < 1) return { issue: '挂钩数须为不少于两个的整数。' }
  if (visibleSpan <= 0 || width < Number(cover)) return { issue: '净布宽或首末钩内缩与覆盖宽冲突。' }
  const pleat = (width - Number(cover)) / intervals
  const pitch = visibleSpan / intervals
  const first = Number(left) + insetWidth
  const last = Number(cloth) - Number(right) - insetWidth
  const issues = []
  if (pleat < Number(minPleat) || pleat > Number(maxPleat)) issues.push('吃量超出方案范围')
  if (pitch < Number(minPitch)) issues.push('成品挂距偏密')
  return { pleat, pitch, first, last, intervals, issue: issues.join('，') }
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const validLimits = Number(parameters.minPleat) <= Number(parameters.maxPleat)
  const rows = validLimits ? items.map(item => ({ item, ...place(item, parameters) })) : []
  const planned = rows.filter(row => row.pleat !== undefined)
  const needs = rows.filter(row => row.issue).length
  const deepest = Math.max(0, ...planned.map(row => row.pleat ?? 0))
  const findings: Finding[] = rows.map(row => ({
    id: row.item.id,
    title: row.item.name,
    value: row.pleat === undefined ? '待复量' : mm(row.pleat) + '／褶',
    detail: row.pleat === undefined ? row.issue : [
      '成品挂距 ' + mm(row.pitch),
      '布面首末钩 ' + mm(row.first) + ' 和 ' + mm(row.last),
      row.issue || '可按本轮落点交缝',
    ].join('，') + '。',
    tone: row.issue ? 'warn' : 'good',
  }))

  let layout: PlotLayout | undefined
  const sample = planned[0]
  if (sample?.intervals !== undefined) {
    const length = Number(sample.item.values.cloth)
    const { first, last, intervals } = sample
    layout = {
      width: 280,
      height: 62,
      blocks: [{ x: 10, y: 21, width: 260, height: 20 }],
      paths: Array.from({ length: intervals + 1 }, (_, index) => {
        const position = first + index * (last - first) / intervals
        const x = 10 + 260 * position / length
        return { points: [[x, 16], [x, 46]], tone: 'good' }
      }),
    }
  }
  return {
    headline: !validLimits ? '请核对吃量上下限' : !items.length ? '等待帘幅数据' : needs ? needs + ' 幅需复量或调整褶数' : '挂点可按本轮方案下样',
    summary: '布面坐标从毛宽左边起算，首末点之间按间隔数分配等量布褶。',
    metrics: [
      { label: '可交缝幅数', value: rows.length - needs + ' / ' + items.length, detail: '吃量、内缩与挂距同时满足' },
      { label: '最深单褶', value: planned.length ? mm(deepest) : '暂无', detail: '单个相邻挂位间消耗的布宽' },
      { label: '挂点示意', value: sample?.item.name ?? '暂无', detail: '首条可排布记录的布面分布' },
    ],
    findings,
    plot: { title: '各窗位单褶吃量', unit: 'mm', variant: 'bars', layout, marks: planned.map(row => ({ label: row.item.name, value: row.pleat ?? 0, limit: Number(parameters.maxPleat) })) },
  }
}
