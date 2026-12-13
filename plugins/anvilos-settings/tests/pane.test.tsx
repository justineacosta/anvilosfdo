import { expect, test } from 'claude-code/testing'
import { createModel } from '../hooks/model.mjs'
import { SHOW, PRESETS, PLUGINS } from './fixture'

const PANE = {
  plugin: 'anvilos-settings', component: 'Pane', requestId: 'anvilos-settings',
  props: { title: 'Anvilos settings', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

const model = createModel({ show: SHOW, presets: PRESETS.presets, plugins: PLUGINS })

for (const tab of ['Preset', 'General', 'Gates', 'Budgets', 'Plugins']) {
  test(`the ${tab} tab draws on every surface`, async ($, on) => {
    on('state.get', (_: any, e: any) => ({ value: e.key === 'model' ? { value: { shape: 'model-2', value: { ...model, tab } }, version: 1 } : { value: { shape: 'view-2', value: { mode: 'edit', message: null, errors: [], preview: null } }, version: 1 } }))
    for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      expect((await ui.find({ type: 'Button', key: 'tab-General' })) != null).toBe(true)
      await ui.unmount()
    }
  })
}

test('the open_panel tool opens the pane and loads the settings', async ($, on) => {
  const opened: any[] = []
  on('ui.open', (_: any, e: any) => { opened.push(e); return { value: { isPlaced: true } } })
  on('tool.register', (_: any, e: any) => ({ value: { tool: 'mcp__anvilos-settings__open_panel' } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('fs.exists', () => ({ value: true }))
  on('fs.read', () => ({ value: '{"version":"0.7.0"}' }))
  on('session.root', () => ({ value: '/proj' }))
  on('process.run', (_: any, e: any) => {
    const a = e.argv.join(' ')
    const out = a.includes('presets') ? PRESETS : a.includes('plugins') ? PLUGINS : SHOW
    return { value: { exitCode: 0, stdout: JSON.stringify(out), stderr: '' } }
  })
  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  const r = await $.tool.call({ tool: 'mcp__anvilos-settings__open_panel' } as any)
  expect(opened.length).toBe(1)
  for (let i = 0; i < 20; i++) await new Promise(res => setTimeout(res, 10))
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Button', key: 'tab-General' })) != null).toBe(true)
  await ui.unmount()
})

test('/anvilos-settings is registered and opens the pane itself', async ($, on) => {
  const commands: string[] = []
  const opened: any[] = []
  on('command.register', (_: any, e: any) => { commands.push(e.name); return { value: { command: e.name } } })
  on('tool.register', () => ({ value: { tool: 'mcp__anvilos-settings__open_panel' } }))
  on('ui.open', (_: any, e: any) => { opened.push(e); return { value: { isPlaced: true } } })
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('fs.exists', () => ({ value: true }))
  on('fs.read', () => ({ value: '{"version":"0.7.0"}' }))
  on('session.root', () => ({ value: '/proj' }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: JSON.stringify(SHOW), stderr: '' } }))
  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  expect(commands).toContain('anvilos-settings')
  const r: any = await $.command.run({ command: 'anvilos-settings' } as any)
  expect(opened.length).toBe(1)
  expect(String(r?.text)).toContain('Preview')
  for (let i = 0; i < 20; i++) await new Promise(res => setTimeout(res, 10))
})

const seed = (on: any, m: any, v: any = { mode: 'edit', message: null, errors: [], preview: null }) =>
  on('state.get', (_: any, e: any) => ({ value: { value: e.key === 'model' ? { shape: 'model-2', value: m } : { shape: 'view-2', value: v }, version: 1 } }))

test('a dropped required gate is marked as restored on save', async ($, on) => {
  const dropped = { ...SHOW, settings: { ...SHOW.settings, gates: { bySize: { ...SHOW.settings.gates.bySize, small: ['scope'] } } } }
  seed(on, { ...createModel({ show: dropped, presets: PRESETS.presets, plugins: PLUGINS }), tab: 'Gates' })
  for (const surface of ['terminal', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /release \(restored on save\)/ })) != null).toBe(true)
    expect((await ui.find({ type: 'Text', text: /^1 pending change/ })) != null).toBe(true)
    await ui.unmount()
  }
})

test('an error shows on its own tab and flags that tab elsewhere', async ($, on) => {
  const err = { text: 'budgets.small.agentDispatches: must be a positive integer', tab: 'Budgets' }
  seed(on, { ...model, tab: 'Gates' }, { mode: 'edit', message: null, errors: [err], preview: null })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /must be a positive integer/ })).toBe(undefined)
  expect((await ui.find({ type: 'Button', key: 'tab-Budgets' }))?.props.label).toBe('Budgets !')
  await ui.unmount()
})

test('the Preset tab marks the preset the settings match', async ($, on) => {
  seed(on, { ...model, tab: 'Preset' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Button', key: 'preset-balanced' }))?.props.label).toBe('(*) Balanced')
  await ui.unmount()
})
