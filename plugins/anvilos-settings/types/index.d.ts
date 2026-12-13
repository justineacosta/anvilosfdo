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
  broken: { scope: string; file: string; reason: string }[]
  pending: Record<string, unknown>
  pluginPending: { scope: string; enable: string[]; disable: string[] }
}

/** An engine refusal or input error, filed under the tab it is about (null: every tab). */
export type PanelError = { text: string; tab: string | null }

export type PanelChange = { path: string; before?: unknown; after?: unknown }

export type PanelView = {
  mode: 'loading' | 'edit' | 'preview' | 'error'
  message: string | null
  errors: PanelError[]
  preview: {
    changes: PanelChange[]
    fingerprint: string | null
    pluginChanges: PanelChange[]
    pluginFingerprint: string | null
    pluginFile: string | null
    pluginWarnings: string[]
  } | null
}

// Each value is stored with a shape tag ({ shape, value }, Claude Code's Shaped<T>), so a reload declines what an
// older version kept. Written out here because the contract must be self-contained.
declare module 'claude-code' {
  interface PluginState {
    'anvilos-settings': { model: { shape: string; value: PanelModel | null }; view: { shape: string; value: PanelView } }
  }
}
