import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'inset', label: '首末钩内缩', type: 'number', unit: 'mm', min: 0, max: 400 },
  { key: 'minPleat', label: '最小单褶吃量', type: 'number', unit: 'mm', min: 0, max: 200 },
  { key: 'maxPleat', label: '最大单褶吃量', type: 'number', unit: 'mm', min: 0, max: 350 },
  { key: 'minPitch', label: '成品最小挂距', type: 'number', unit: 'mm', min: 0, max: 300 },
]

export const scenarios: Scenario[] = [
  { name: '常规浅褶', description: '两端各缩进 25 mm，使用活动室的常规吃量。', values: { inset: 25, minPleat: 30, maxPleat: 65, minPitch: 100 } },
  { name: '薄布窄褶', description: '薄布要求更窄的单褶吃量，提前筛出不合窗位。', values: { inset: 25, minPleat: 28, maxPleat: 47, minPitch: 95 } },
  { name: '加宽边回', description: '两端各缩进 80 mm，核对角窗密集挂钩。', values: { inset: 80, minPleat: 25, maxPleat: 75, minPitch: 125 } },
]
