import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'cloth', label: '裁后毛宽', type: 'number', unit: 'mm', min: 80, max: 15000 },
  { key: 'cover', label: '成品覆盖宽', type: 'number', unit: 'mm', min: 80, max: 10000 },
  { key: 'hooks', label: '挂钩数量', type: 'number', min: 2, max: 100, step: 1 },
  { key: 'left', label: '左边回折', type: 'number', unit: 'mm', min: 0, max: 400 },
  { key: 'right', label: '右边回折', type: 'number', unit: 'mm', min: 0, max: 400 },
]

const panels = [
  ['recital', '排练室南窗', '排练室', 2150, 1530, 12, 24, 24, '留出窗侧安全回折。'],
  ['recital-small', '排练室角窗', '排练室', 1620, 1200, 9, 20, 20, '连续短轨单向开合。'],
  ['reading-a', '阅览间甲窗', '阅览间', 2200, 1610, 13, 22, 22, '薄斜纹布。'],
  ['reading-b', '阅览间乙窗', '阅览间', 2360, 1750, 13, 25, 25, '用于遮住门侧小缝。'],
  ['hall-a', '门厅西窗', '门厅', 1840, 1300, 11, 26, 22, '回折不等，按左边起算。'],
  ['hall-b', '门厅北窗', '门厅', 1730, 1340, 10, 20, 20, '以实测轨长计算。'],
] as const

export const seedRecords: Item[] = panels.map(([id, name, group, cloth, cover, hooks, left, right, note]) => ({
  id, name, group, note, values: { cloth, cover, hooks, left, right },
}))

/**
 * 共用一套定位靠模的帘幅分组。
 * 排练室两幅帘同轨同靠模：分开做要拆装两次，接缝褶线容易错位，必须同批对花。
 */
export const sharedJigGroups: string[] = ['排练室']

export function sharesJig(group: string) {
  return sharedJigGroups.includes(group)
}
