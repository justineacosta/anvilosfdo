// Anvilos settings panel: a pane beside the chat over anvilos-core's `config` command.
// Drawing and wiring only; panel state lives in model.mjs and engine calls go through engine-client.mjs.
import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { PanelModel, PanelView } from '../types'
import {
  TABS, GATE_ORDER, createModel, setValue, choosePreset, togglePlugin, setPluginScope, isLocked,
  pendingConfigChange, pendingPluginChange, pendingCount, formatChange,
} from './model.mjs'
import { engineArgv, parseEngineResult, coreRootCandidates, coreRootFromInstalled } from './engine-client.mjs'

const PANE = 'anvilos-settings'
const SIZES = ['small', 'standard', 'large']
const SCOPES = ['local', 'project', 'user']
const IDLE: PanelView = { mode: 'loading', message: null, errors: [], preview: null }

const model = atom({ plugin: 'anvilos-settings', key: 'model' } as const, null as PanelModel | null)
const view = atom({ plugin: 'anvilos-settings', key: 'view' } as const, IDLE)

type Engine = { ok: boolean; data?: any; code?: string; reasons?: string[] }

export const register: Register = on => {
  let coreRoot: string | null = null

  async function findCore($: any): Promise<string | null> {
    if (coreRoot) return coreRoot
    let version = ''
    try { version = JSON.parse(String(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`))).version } catch { version = '' }
    for (const c of coreRootCandidates($.plugin.root, version)) {
      if (await $.fs.exists(`${c}/engine/cli.mjs`)) return (coreRoot = c)
    }
    try {
      const home = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME'))
      const config = (await $.env.get('CLAUDE_CONFIG_DIR')) || (home ? `${home}/.claude` : null)
      if (config) {
        const installed = JSON.parse(String(await $.fs.read(`${config}/plugins/installed_plugins.json`)))
        const c = coreRootFromInstalled(installed, await $.session.root())
        if (c && (await $.fs.exists(`${c}/engine/cli.mjs`))) return (coreRoot = c)
      }
    } catch { /* fall through: not found */ }
    return null
  }

  async function engine($: any, args: string[], stdin?: string): Promise<Engine> {
    const core = await findCore($)
    if (!core) return { ok: false, code: 'NO_CORE', reasons: ["can't find anvilos-core's engine; use /anvilos-core:settings instead"] }
    const r = await $.process.run(engineArgv(core, args), { cwd: await $.session.root(), stdin })
    return parseEngineResult(r.stdout, r.stderr, r.exitCode)
  }

  async function load($: any, message: string | null = null) {
    const [show, presets, plugins] = await Promise.all([
      engine($, ['config', 'show']), engine($, ['config', 'presets']), engine($, ['config', 'plugins']),
    ])
    const failed = [show, presets, plugins].find(r => !r.ok)
    if (failed) {
      await update($, view, () => ({ ...IDLE, mode: 'error', errors: failed.reasons ?? [] }))
      return
    }
    await update($, model, () => createModel({ show: show.data, presets: presets.data.presets, plugins: plugins.data }) as PanelModel)
    await update($, view, () => ({ ...IDLE, mode: 'edit', message }))
  }

  async function openPanel($: any) {
    const opened = await $.ui.open({ id: PANE, title: 'Anvilos settings' })
    void load($)
    return opened
  }

  async function preview($: any) {
    const m = await read($, model)
    if (!m) return
    const change = pendingConfigChange(m)
    const plug = pendingPluginChange(m)
    const out: NonNullable<PanelView['preview']> = { changes: [], fingerprint: null, pluginChanges: [], pluginFingerprint: null, pluginFile: null }
    if (Object.keys(change).length) {
      const r = await engine($, ['config', 'preview', '--input', '-'], JSON.stringify(change))
      if (!r.ok) return update($, view, v => ({ ...v, mode: 'edit', errors: r.reasons ?? [], message: null }))
      out.changes = r.data.changes
      out.fingerprint = r.data.fingerprint
    }
    if (plug) {
      const args = ['config', 'plugins', 'preview', '--scope', plug.scope]
      if (plug.enable.length) args.push('--enable', plug.enable.join(','))
      if (plug.disable.length) args.push('--disable', plug.disable.join(','))
      const r = await engine($, args)
      if (!r.ok) return update($, view, v => ({ ...v, mode: 'edit', errors: r.reasons ?? [], message: null }))
      out.pluginChanges = r.data.changes
      out.pluginFingerprint = r.data.fingerprint
      out.pluginFile = r.data.file
    }
    await update($, view, () => ({ mode: 'preview', message: null, errors: [], preview: out }))
  }

  async function save($: any) {
    const m = await read($, model)
    const v = await read($, view)
    if (!m || !v.preview) return
    const notes: string[] = []
    if (v.preview.fingerprint) {
      const r = await engine($, ['config', 'apply', '--input', '-', '--expect', v.preview.fingerprint], JSON.stringify(pendingConfigChange(m)))
      if (!r.ok) return stale($, r)
      notes.push(`Saved .anvilos/config.json (${r.data.changes.length} change(s)).`)
    }
    const plug = pendingPluginChange(m)
    if (plug && v.preview.pluginFingerprint) {
      const args = ['config', 'plugins', 'apply', '--scope', plug.scope, '--expect', v.preview.pluginFingerprint]
      if (plug.enable.length) args.push('--enable', plug.enable.join(','))
      if (plug.disable.length) args.push('--disable', plug.disable.join(','))
      const r = await engine($, args)
      if (!r.ok) return stale($, r)
      notes.push(`Saved ${plug.scope} plugin settings. Run /reload-plugins to apply them.`)
    }
    $.ui.toast(notes.join(' ') || 'Nothing to save.')
    await load($, notes.join(' ') || null)
  }

  async function stale($: any, r: Engine) {
    const reasons = r.code === 'STALE' ? ['The file changed since you opened it; review again.'] : (r.reasons ?? [])
    await load($)
    await update($, view, v => ({ ...v, errors: reasons }))
  }

  const change = ($: any, fn: (m: PanelModel) => PanelModel) =>
    update($, model, m => (m ? fn(m) : m)).then(() => update($, view, v => ({ ...v, errors: [], message: null })))

  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'open_panel',
      description: 'Opens the Anvilos settings panel beside the chat (for /anvilos-settings:panel).',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    })
    try {
      const root = await $.session.root()
      const key = `hinted:${root}`
      if (!(await $.fs.exists(`${root}/.anvilos/config.json`)) && !(await $.store.get(key))) {
        $.ui.toast('Anvilos settings: run /anvilos-settings:panel to set up presets, gates and budgets.')
        await $.store.set(key, true)
      }
    } catch { /* the hint is optional */ }
    return next(e)
  })

  on('command.run', { command: 'anvilos-settings:panel' }, async $ => {
    await openPanel($)
    return { text: 'Anvilos settings panel opened. Nothing is saved until you press Preview, then Save.' }
  })

  on('tool.run', { tool: 'mcp__anvilos-settings__open_panel' }, async $ => {
    const opened = await openPanel($)
    return { result: opened.isPlaced ? 'Anvilos settings panel opened.' : `Panel waiting to be shown: ${opened.reason ?? 'no room'}` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input, Select } = $.ui.resolve(e)
    const m = await read($, model)
    const v = await read($, view)

    if (v.mode === 'loading' || (!m && v.mode !== 'error')) return <Text dimColor>Loading Anvilos settings…</Text>
    if (v.mode === 'error' || !m) {
      return (
        <Box flexDirection="column">
          {v.errors.map(err => <Text color="red">{err}</Text>)}
          <Button key="retry" label="Retry" onPress={() => load($)} />
        </Box>
      )
    }

    const errors = v.errors.map(err => <Text color="red">{err}</Text>)

    if (v.mode === 'preview' && v.preview) {
      const p = v.preview
      return (
        <Box flexDirection="column">
          <Text bold>Preview: nothing is saved yet</Text>
          {p.changes.length > 0 && <Text>.anvilos/config.json</Text>}
          {p.changes.map(c => <Text>  {formatChange(c)}</Text>)}
          {p.pluginChanges.length > 0 && <Text>{p.pluginFile}</Text>}
          {p.pluginChanges.map(c => <Text>  {formatChange(c)}</Text>)}
          {p.changes.length + p.pluginChanges.length === 0 && <Text dimColor>No changes.</Text>}
          {errors}
          <Box>
            <Button key="save" label="Save" hotkey="s" onPress={() => save($)} />
            <Button key="back" label="Back" hotkey="b" onPress={() => update($, view, x => ({ ...x, mode: 'edit', preview: null }))} />
          </Box>
        </Box>
      )
    }

    const s = m.settings
    const num = (path: string) => (value: string) => {
      const t = value.trim()
      const n = Number(t)
      if (t === '') return change($, x => setValue(x, path, null) as PanelModel)
      if (!Number.isFinite(n) || n <= 0) return update($, view, x => ({ ...x, errors: [`${path}: enter a positive number, or leave it empty for none`] }))
      return change($, x => setValue(x, path, n) as PanelModel)
    }

    const body = (() => {
      if (m.tab === 'Preset') {
        return (
          <Box flexDirection="column">
            <Text dimColor>A preset fills in values you can still adjust; Preview shows every change.</Text>
            {['balanced', 'lean', 'strict'].map(name => (
              <Button key={`preset-${name}`} label={`${m.preset === name ? '(*)' : '( )'} ${name[0].toUpperCase()}${name.slice(1)}`} onPress={() => change($, x => choosePreset(x, name) as PanelModel)} />
            ))}
          </Box>
        )
      }
      if (m.tab === 'General') {
        return (
          <Box flexDirection="column">
            <Select key="autonomy" label="Autonomy" value={String(s.autonomy)} options={[1, 2, 3, 4].map(n => ({ value: String(n), label: n === 3 ? '3 supervised (default)' : ['1 advisory', '2 planning', '', '4 controlled autonomy'][n - 1] }))} onSelect={val => change($, x => setValue(x, 'autonomy', Number(val)) as PanelModel)} />
            <Select key="a11y" label="Accessibility review for UI changes" value={s.quality?.requireAccessibilityReviewForUiChanges ? 'on' : 'off'} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} onSelect={val => change($, x => setValue(x, 'quality.requireAccessibilityReviewForUiChanges', val === 'on') as PanelModel)} />
            <Input key="projectId" label="Project ID" value={s.projectId ?? ''} placeholder="(none)" onSubmit={val => change($, x => setValue(x, 'projectId', val.trim() || null) as PanelModel)} />
            <Text dimColor>Capability preference: {(s.capabilityPreference ?? []).join(' → ')}</Text>
            <Text dimColor>Guarded commands (read-only, edit by hand): {(s.sensitiveOperations?.extraPatterns ?? []).join(', ') || 'none'}</Text>
            {m.unknownKeys.length > 0 && <Text dimColor>Other keys kept as they are: {m.unknownKeys.join(', ')}</Text>}
            {m.warnings.map(w => <Text color="yellow">Warning: {w}</Text>)}
          </Box>
        )
      }
      if (m.tab === 'Gates') {
        return (
          <Box flexDirection="column">
            <Text dimColor>Scope and release are always on.</Text>
            {SIZES.map(size => {
              const list: string[] = s.gates?.bySize?.[size] ?? []
              return (
                <Box>
                  <Text>{size.padEnd(9)}</Text>
                  {GATE_ORDER.map(g => isLocked(g)
                    ? <Text dimColor>[x] {g} </Text>
                    : <Button key={`gate-${size}-${g}`} label={`[${list.includes(g) ? 'x' : ' '}] ${g}`} onPress={() => change($, x => setValue(x, `gates.bySize.${size}`, list.includes(g) ? list.filter(y => y !== g) : [...list, g]) as PanelModel)} />)}
                </Box>
              )
            })}
          </Box>
        )
      }
      if (m.tab === 'Budgets') {
        return (
          <Box flexDirection="column">
            <Text dimColor>Empty means no limit. Cost is an API list-price equivalent. A breach pauses the delivery.</Text>
            {SIZES.map(size => (
              <Box flexDirection="column">
                <Text bold>{size}</Text>
                <Input key={`b-${size}-d`} label="Agent dispatches" value={String(s.budgets?.[size]?.agentDispatches ?? '')} onSubmit={num(`budgets.${size}.agentDispatches`)} />
                <Input key={`b-${size}-t`} label="Token limit" value={String(s.budgets?.[size]?.estimatedTokens ?? '')} onSubmit={num(`budgets.${size}.estimatedTokens`)} />
                <Input key={`b-${size}-c`} label="Cost limit (USD)" value={String(s.budgets?.[size]?.estimatedCostUsd ?? '')} onSubmit={num(`budgets.${size}.estimatedCostUsd`)} />
              </Box>
            ))}
            <Input key="b-retries" label="Retries per task" value={String(s.budgets?.retriesPerTask ?? '')} onSubmit={num('budgets.retriesPerTask')} />
            <Input key="b-writers" label="Parallel writers" value={String(s.budgets?.parallelWriters ?? '')} onSubmit={num('budgets.parallelWriters')} />
          </Box>
        )
      }
      const pp = m.pluginPending
      return (
        <Box flexDirection="column">
          <Select key="scope" label="Save plugin changes in" value={pp.scope} options={SCOPES.map(x => ({ value: x, label: x }))} onSelect={val => change($, x => setPluginScope(x, val) as PanelModel)} />
          {m.plugins.map(p => {
            const on = pp.enable.includes(p.name) || (p.effective && !pp.disable.includes(p.name))
            return p.name === 'anvilos-core'
              ? <Text dimColor>[x] anvilos-core (required)</Text>
              : <Button key={`plugin-${p.name}`} label={`[${on ? 'x' : ' '}] ${p.name}`} onPress={() => change($, x => togglePlugin(x, p.name, !on) as PanelModel)} />
          })}
        </Box>
      )
    })()

    const count = pendingCount(m)
    return (
      <Box flexDirection="column">
        <Box>
          {TABS.map(t => <Button key={`tab-${t}`} label={m.tab === t ? `[${t}]` : t} onPress={() => update($, model, x => (x ? { ...x, tab: t } : x))} />)}
        </Box>
        {body}
        {errors}
        {v.message && <Text color="green">{v.message}</Text>}
        <Box>
          <Text>{count} pending change{count === 1 ? '' : 's'} </Text>
          <Button key="preview" label="Preview" hotkey="p" onPress={() => preview($)} />
          <Button key="cancel" label="Cancel" hotkey="c" onPress={() => load($)} />
        </Box>
      </Box>
    )
  })
}
