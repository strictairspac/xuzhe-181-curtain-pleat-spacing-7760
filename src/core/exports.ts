import type { Handoff, Snapshot } from './types'
import { meta } from './workspace'

/**
 * 交接凭证：试排结果只列本班开工的帘幅，保留各自核过的首末钩落点。
 * 已签发样单以首签冻结的内容为准；量尺后来再被复尺，凭证数字也不再变化。
 */
export function handoffPayload(run: Snapshot, handoff?: Handoff) {
  const panels = handoff?.panels ?? []
  const started = panels.length ? panels : null
  return {
    workspace: meta.title,
    run: {
      id: run.id,
      at: run.at,
      scenario: run.scenario,
      parameters: run.parameters,
      // 凭证里的输入与试排结果都只列本班开工的帘幅。
      inputs: started ? started.map(panel => panel.name + ' · ' + panel.id) : run.inputs,
      result: handoff?.result ?? run.result,
    },
    handoff: handoff
      ? { runId: handoff.runId, at: handoff.at, note: handoff.note, panels: handoff.panels ?? [], stopped: handoff.stopped ?? [] }
      : null,
    shift: { panels: handoff?.panels ?? [], stopped: handoff?.stopped ?? [] },
  }
}

export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  const text = JSON.stringify(handoffPayload(run, handoff), null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
