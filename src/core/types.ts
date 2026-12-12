export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'

/** 试排当时冻结的量尺值，签发时用来发现试排之后又被复尺的帘幅。 */
export type TrialPanel = { id: string; name: string; group: string; values: Record<string, InputValue> }

export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  /** 形如「名称 · 记录 id」，保留既有凭证格式。 */
  inputs: string[]
  result: Result
  /** 本次试排实际参与的帘幅及其当时的量尺值。 */
  panels?: TrialPanel[]
}

/** 本班开工窗位：签发时冻结，重试不得改写。 */
export type ShiftPanel = {
  id: string
  name: string
  group: string
  cloth: number
  first: number
  last: number
  pleat: number
  pitch: number
}

/** 本班停缝窗位及原因；values 记录停缝时点的现行量尺，复尺后的毛宽不会被旧凭证覆盖。 */
export type PanelStop = { id: string; name: string; group: string; reason: string; values?: Record<string, InputValue> }

export type Handoff = {
  runId: string
  at: string
  note: string
  /** 本班开工窗位。 */
  panels?: ShiftPanel[]
  /** 本班停缝窗位。 */
  stopped?: PanelStop[]
  /** 只含本班开工帘幅的试排结果，保留各自核过的首末钩落点。 */
  result?: Result
}

export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role }
