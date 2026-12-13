// State contract of the anvilos-settings panel ($.state values under 'anvilos-settings').
export type PanelModel = {
  tab: string
  preset: string | null
  original: Record<string, unknown>
  settings: Record<string, any>
  unknownKeys: string[]
  warnings: string[]
  invalid: string[]
  presets: Record<string, Record<string, unknown>>
  plugins: { name: string; local: boolean | null; project: boolean | null; user: boolean | null; effective: boolean }[]
  pending: Record<string, unknown>
  pluginPending: { scope: string; enable: string[]; disable: string[] }
}

export type PanelChange = { path: string; before?: unknown; after?: unknown }

export type PanelView = {
  mode: 'loading' | 'edit' | 'preview' | 'error'
  message: string | null
  errors: string[]
  preview: {
    changes: PanelChange[]
    fingerprint: string | null
    pluginChanges: PanelChange[]
    pluginFingerprint: string | null
    pluginFile: string | null
    pluginWarnings: string[]
  } | null
}

declare module 'claude-code' {
  interface PluginState {
    'anvilos-settings': { model: PanelModel | null; view: PanelView }
  }
}
