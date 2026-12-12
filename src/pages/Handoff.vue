<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const busy = ref(false)
const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
/** 签发后凭证以首签冻结的结果为准，页面与导出保持一致。 */
const result = computed(() => signed.value?.result ?? run.value?.result)
const panels = computed(() => signed.value?.panels ?? [])
const stopped = computed(() => signed.value?.stopped ?? [])
function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
function sign() {
  if (busy.value || !run.value) return
  busy.value = true
  error.value = workspace.sign(run.value.id, note.value)
  busy.value = false
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="检查输入快照和演算结论，签发并导出交接凭证。" />
    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong><small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入</small>
          </button>
        </div></section>
        <section class="panel">
          <div class="actions"><h2>交接凭证</h2><StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill></div>
          <p v-if="signed" class="signed-note">{{ signed.note }}<br /><small>{{ rowTime(signed.at) }}</small></p>
          <label v-else class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer'" /></label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary :disabled="app.state.role !== 'reviewer' || busy" @click="sign">{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || app.state.role === 'reader'" @click="exportHandoff(run, signed)">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert">{{ error }}</p>
          <p v-if="!signed && app.state.role !== 'reviewer'">请切换到复核员签发。</p>
        </section>
        <section v-if="signed" class="panel shift-panel">
          <h2>本班开工窗位</h2>
          <p v-if="!panels.length" class="feedback">本班没有可开工的窗位。</p>
          <table v-else aria-label="本班开工窗位">
            <thead><tr><th scope="col">窗位</th><th scope="col">毛宽</th><th scope="col">首钩落点</th><th scope="col">末钩落点</th><th scope="col">单褶吃量</th></tr></thead>
            <tbody><tr v-for="panel in panels" :key="panel.id">
              <th scope="row">{{ panel.name }}</th>
              <td>{{ panel.cloth }} mm</td><td>{{ panel.first.toFixed(1) }} mm</td><td>{{ panel.last.toFixed(1) }} mm</td><td>{{ panel.pleat.toFixed(1) }} mm</td>
            </tr></tbody>
          </table>
          <div v-if="stopped.length" class="stop-list">
            <h3>本班停缝</h3>
            <ul><li v-for="panel in stopped" :key="panel.id"><strong>{{ panel.name }}</strong><span>{{ panel.reason }}</span></li></ul>
          </div>
        </section>
      </div>
      <ResultPanel v-if="result" :result="result" />
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>
