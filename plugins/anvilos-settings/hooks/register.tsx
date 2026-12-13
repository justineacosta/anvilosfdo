// Anvilos settings panel: a pane beside the chat over anvilos-core's `config` command.
// Drawing and wiring only; panel state lives in model.mjs and engine calls go through engine-client.mjs.
import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { PanelModel, PanelView, PanelError } from '../types'
import {
  TABS, GATE_ORDER, CAPABILITY_ORDERS, createModel, setValue, choosePreset, togglePlugin, setPluginScope, isLocked,
  pendingConfigChange, pendingPluginChange, pendingCount, formatChange, refreshFromShow,
  missingLockedGates, matchPreset, toErrors, errorsFor,
} from './model.mjs'
import { createEngine } from './engine-client.mjs'

const PANE = 'anvilos-settings'
const SIZES = ['small', 'standard', 'large']
const SCOPES = ['local', 'project', 'user']
const IDLE: PanelView = { mode: 'loading', message: null, errors: [], preview: null }

// The shape tags decline values an earlier version stored (0.7.0 kept errors as plain strings and had no `broken`).
const model = atom({ plugin: 'anvilos-settings', key: 'model' } as const, null as PanelModel | null, { shape: 'model-2' })
const view = atom({ plugin: 'anvilos-settings', key: 'view' } as const, IDLE, { shape: 'view-2' })

type Engine = { ok: boolean; data?: any; code?: string; reasons?: string[] }

// The engine is found again on each call (a few file checks), so no hook's $ outlives its hook.
function engine($: any, args: string[], stdin?: string): Promise<Engine> {
  return createEngine({
    pluginRoot: $.plugin.root,
    projectRoot: () => $.session.root(),
    exists: (path: string) => $.fs.exists(path),
    readText: async (path: string) => String(await $.fs.read(path)),
    // $.env.get takes literal names only: these are the three engine-client reads.
    getEnv: (name: string) =>
      name === 'USERPROFILE' ? $.env.get('USERPROFILE')
        : name === 'HOME' ? $.env.get('HOME')
          : name === 'CLAUDE_CONFIG_DIR' ? $.env.get('CLAUDE_CONFIG_DIR')
            : Promise.resolve(undefined),
    run: (argv: string[], init: { cwd: string; stdin?: string; timeoutMs: number }) => $.process.run(argv, init),
  })(args, stdin)
}

async function load($: any, message: string | null = null) {
  const [show, presets, plugins] = await Promise.all([
    engine($, ['config', 'show']), engine($, ['config', 'presets']), engine($, ['config', 'plugins']),
  ])
  const bad = [show, presets, plugins].find(r => !r.ok)
  if (bad) {
    await update($, view, () => ({ ...IDLE, mode: 'error', errors: toErrors(bad.reasons) as PanelError[] }))
    return
  }
  await update($, model, () => createModel({ show: show.data, presets: presets.data.presets, plugins: plugins.data }) as PanelModel)
  await update($, view, () => ({ ...IDLE, mode: 'edit', message }))
}

async function openPanel($: any) {
  const opened = await $.ui.open({ id: PANE, title: 'Anvilos settings' })
  load($).catch(() => { /* the pane shows its loading or error view; nothing to report from here */ })
  return opened
}

async function preview($: any) {
  // Re-read the file first, so the change is worked out against what is saved now (edits stay on top).
  const show = await engine($, ['config', 'show'])
  if (show.ok) await update($, model, x => (x ? refreshFromShow(x, show.data) as PanelModel : x))
  const m = await read($, model)
  if (!m) return
  const cfg = pendingConfigChange(m)
  const plug = pendingPluginChange(m)
  const out: NonNullable<PanelView['preview']> = { changes: [], fingerprint: null, pluginChanges: [], pluginFingerprint: null, pluginFile: null, pluginWarnings: [] }
  if (Object.keys(cfg).length) {
    const r = await engine($, ['config', 'preview', '--input', '-'], JSON.stringify(cfg))
    if (!r.ok) return update($, view, v => ({ ...v, mode: 'edit', errors: toErrors(r.reasons) as PanelError[], message: null }))
    out.changes = r.data.changes
    out.fingerprint = r.data.fingerprint
  }
  if (plug) {
    const args = ['config', 'plugins', 'preview', '--scope', plug.scope]
    if (plug.enable.length) args.push('--enable', plug.enable.join(','))
    if (plug.disable.length) args.push('--disable', plug.disable.join(','))
    const r = await engine($, args)
    if (!r.ok) return update($, view, v => ({ ...v, mode: 'edit', errors: toErrors(r.reasons, 'Plugins') as PanelError[], message: null }))
    out.pluginChanges = r.data.changes
    out.pluginFingerprint = r.data.fingerprint
    out.pluginFile = r.data.file
    out.pluginWarnings = r.data.warnings ?? []
  }
  await update($, view, () => ({ mode: 'preview', message: null, errors: [], preview: out }))
}

async function save($: any) {
  let m = await read($, model)
  const v = await read($, view)
  if (!m || !v.preview) return
  const notes: string[] = []
  if (v.preview.fingerprint) {
    const r = await engine($, ['config', 'apply', '--input', '-', '--expect', v.preview.fingerprint], JSON.stringify(pendingConfigChange(m)))
    if (!r.ok) return failed($, m, r, notes, null)
    if (r.data.written) notes.push(`Saved .anvilos/config.json (${r.data.changes.length} change(s)).`)
    m = { ...m, pending: {} } // saved: only the plugin part (if any) is still pending
    const saved = m
    await update($, model, () => saved)
  }
  const plug = pendingPluginChange(m)
  if (plug && v.preview.pluginFingerprint) {
    const args = ['config', 'plugins', 'apply', '--scope', plug.scope, '--expect', v.preview.pluginFingerprint]
    if (plug.enable.length) args.push('--enable', plug.enable.join(','))
    if (plug.disable.length) args.push('--disable', plug.disable.join(','))
    const r = await engine($, args)
    if (!r.ok) return failed($, m, r, notes, 'Plugins')
    notes.push(`Saved ${plug.scope} plugin settings. Run /reload-plugins to apply them.`)
  }
  $.ui.toast(notes.join(' ') || 'Nothing to save.')
  await load($, notes.join(' ') || null)
}

/** A save step failed: re-read the files, keep the unsaved edits, and say what was already saved. */
async function failed($: any, m: PanelModel, r: Engine, notes: string[], tab: string | null) {
  const reasons = r.code === 'STALE' ? ['The file changed since you opened the panel. Your edits are kept; review them and preview again.'] : (r.reasons ?? [])
  const [show, plugins] = await Promise.all([engine($, ['config', 'show']), engine($, ['config', 'plugins'])])
  let fresh: PanelModel = m
  if (show.ok) fresh = refreshFromShow(fresh, show.data) as PanelModel
  if (plugins.ok) fresh = { ...fresh, plugins: plugins.data.plugins }
  const kept = fresh
  await update($, model, () => kept)
  await update($, view, () => ({ ...IDLE, mode: 'edit', message: notes.join(' ') || null, errors: (r.code === 'STALE' ? toErrors(reasons) : toErrors(reasons, tab)) as PanelError[] }))
}

function change($: any, fn: (m: PanelModel) => PanelModel) {
  return update($, model, m => (m ? fn(m) : m)).then(() => update($, view, v => ({ ...v, errors: [], message: null })))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // A command the module registers is answered by its own hook, from the person's keystroke, so the pane opens
    // without a model turn. /anvilos-settings:panel (commands/panel.md) reaches the model and uses the tool below.
    await $.command.register({
      name: 'anvilos-settings',
      description: 'Open the Anvilos settings panel beside the chat (presets, autonomy, gates, budgets, plugins).',
    })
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

  on('command.run', { command: 'anvilos-settings' }, $ =>
    openPanel($)
      .then(() => ({ text: 'Anvilos settings panel opened. Nothing is saved until you press Preview, then Save.' }))
      .catch(err => ({ text: `The Anvilos settings panel could not open (${err?.message ?? String(err)}). Use /anvilos-core:settings instead.` })))

  on('tool.run', { tool: 'mcp__anvilos-settings__open_panel' }, $ =>
    openPanel($)
      .then(opened => ({ result: opened.isPlaced ? 'Anvilos settings panel opened.' : `Panel waiting to be shown: ${opened.reason ?? 'no room'}` }))
      .catch(err => ({ result: `The Anvilos settings panel could not open: ${err?.message ?? String(err)}` })))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input, Select } = $.ui.resolve(e)
    const m = await read($, model)
    const v = await read($, view)

    if (v.mode === 'loading' || (!m && v.mode !== 'error')) return <Text dimColor>Loading Anvilos settings…</Text>
    if (v.mode === 'error' || !m) {
      return (
        <Box flexDirection="column">
          {v.errors.map(err => <Text color="red">{err.text}</Text>)}
          <Button key="retry" label="Retry" onPress={() => load($)} />
        </Box>
      )
    }

    const allErrors = v.errors.map(err => <Text color="red">{err.text}</Text>)

    if (v.mode === 'preview' && v.preview) {
      const p = v.preview
      return (
        <Box flexDirection="column">
          <Text bold>Preview: nothing is saved yet</Text>
          {p.changes.length > 0 && <Text>.anvilos/config.json</Text>}
          {p.changes.map(c => <Text>  {formatChange(c)}</Text>)}
          {p.pluginChanges.length > 0 && <Text>{p.pluginFile}</Text>}
          {p.pluginChanges.map(c => <Text>  {formatChange(c)}</Text>)}
          {p.pluginWarnings.map(w => <Text color="yellow">Warning: {w}</Text>)}
          {p.changes.length + p.pluginChanges.length === 0 && <Text dimColor>No changes.</Text>}
          {allErrors}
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
      if (!Number.isFinite(n) || n <= 0) return update($, view, x => ({ ...x, errors: toErrors([`${path}: enter a positive number, or leave it empty for none`]) as PanelError[] }))
      return change($, x => setValue(x, path, n) as PanelModel)
    }

    const body = (() => {
      if (m.tab === 'Preset') {
        const current = matchPreset(s, m.presets)
        return (
          <Box flexDirection="column">
            <Text dimColor>A preset fills in values you can still adjust; Preview shows every change.</Text>
            <Text dimColor>{current ? `Your settings match ${current[0].toUpperCase()}${current.slice(1)}.` : 'Your settings match no preset.'}</Text>
            {['balanced', 'lean', 'strict'].map(name => (
              <Button key={`preset-${name}`} label={`${current === name ? '(*)' : '( )'} ${name[0].toUpperCase()}${name.slice(1)}`} onPress={() => change($, x => choosePreset(x, name) as PanelModel)} />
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
            <Select key="capabilityPreference" label="Capability preference (first wins)" value={(s.capabilityPreference ?? []).join(',')} options={CAPABILITY_ORDERS.map(o => ({ value: o.join(','), label: o.join(' → ') }))} onSelect={val => change($, x => setValue(x, 'capabilityPreference', val.split(',')) as PanelModel)} />
            <Text dimColor>Guarded commands (read-only, edit by hand): {(s.sensitiveOperations?.extraPatterns ?? []).join(', ') || 'none'}</Text>
            {m.unknownKeys.length > 0 && <Text dimColor>Other keys kept as they are: {m.unknownKeys.join(', ')}</Text>}
            {m.warnings.map(w => <Text color="yellow">Warning: {w}</Text>)}
            {m.invalid.map(w => <Text color="red">Invalid: {w} (delivery commands refuse this config until it is fixed)</Text>)}
          </Box>
        )
      }
      if (m.tab === 'Gates') {
        const missing: Record<string, string[]> = missingLockedGates(m)
        return (
          <Box flexDirection="column">
            <Text dimColor>Scope and release are always on.</Text>
            {Object.keys(missing).length > 0 && <Text color="yellow">Your file dropped a required gate; saving puts it back (marked below).</Text>}
            {SIZES.map(size => {
              const list: string[] = s.gates?.bySize?.[size] ?? []
              const restoring: string[] = missing[size] ?? []
              return (
                <Box>
                  <Text>{size.padEnd(9)}</Text>
                  {GATE_ORDER.map(g => isLocked(g)
                    ? (restoring.includes(g) ? <Text color="yellow">[+] {g} (restored on save) </Text> : <Text dimColor>[x] {g} </Text>)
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
          {m.broken.map(b => <Text color="yellow">Can't read {b.scope} settings ({b.reason}); its values aren't counted.</Text>)}
          <Select key="scope" label="Save plugin changes in" value={pp.scope} options={SCOPES.map(x => ({ value: x, label: x }))} onSelect={val => change($, x => setPluginScope(x, val) as PanelModel)} />
          {m.plugins.map(p => {
            const enabled = pp.enable.includes(p.name) || (p.effective && !pp.disable.includes(p.name))
            return p.name === 'anvilos-core'
              ? <Text dimColor>[x] anvilos-core (required)</Text>
              : <Button key={`plugin-${p.name}`} label={`[${enabled ? 'x' : ' '}] ${p.name}`} onPress={() => change($, x => togglePlugin(x, p.name, !enabled) as PanelModel)} />
          })}
        </Box>
      )
    })()

    const count = pendingCount(m)
    const tabErrors = errorsFor(v.errors, m.tab).map(err => <Text color="red">{err.text}</Text>)
    const flagged = (t: string) => v.errors.some(err => err.tab === t)
    return (
      <Box flexDirection="column">
        <Box>
          {TABS.map(t => <Button key={`tab-${t}`} label={`${m.tab === t ? `[${t}]` : t}${flagged(t) ? ' !' : ''}`} onPress={() => update($, model, x => (x ? { ...x, tab: t } : x))} />)}
        </Box>
        {body}
        {tabErrors}
        {v.message && <Text color="green">{v.message}</Text>}
        <Box>
          <Text>{count} pending change{count === 1 ? '' : 's'} </Text>
          {/* No hotkeys here: this view has text inputs, and a typed letter must never press Cancel. */}
          <Button key="preview" label="Preview" onPress={() => preview($)} />
          <Button key="cancel" label="Cancel" onPress={() => load($)} />
        </Box>
      </Box>
    )
  })
}
