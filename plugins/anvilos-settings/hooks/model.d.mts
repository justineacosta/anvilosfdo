// Types for model.mjs, so the hooks module type-checks against the panel's state contract.
import type { PanelModel, PanelChange, PanelError } from '../types'

export const TABS: readonly string[]
export const GATE_ORDER: readonly string[]
export const CAPABILITY_ORDERS: readonly (readonly string[])[]
export function isLocked(gate: string): boolean
export function createModel(input: { show: any; presets: Record<string, any>; plugins: any }): PanelModel
export function refreshFromShow(model: PanelModel, show: any): PanelModel
export function setValue(model: PanelModel, path: string, value: unknown): PanelModel
export function choosePreset(model: PanelModel, name: string): PanelModel
export function togglePlugin(model: PanelModel, name: string, on: boolean): PanelModel
export function setPluginScope(model: PanelModel, scope: string): PanelModel
export function pendingConfigChange(model: PanelModel): Record<string, unknown>
export function pendingPluginChange(model: PanelModel): { scope: string; enable: string[]; disable: string[] } | null
export function pendingCount(model: PanelModel): number
export function formatChange(change: PanelChange): string
export function missingLockedGates(model: PanelModel): Record<string, string[]>
export function matchPreset(settings: Record<string, unknown>, presets: Record<string, any>): string | null
export function errorTab(reason: string): string | null
export function toErrors(reasons: readonly string[] | undefined, fallback?: string | null): PanelError[]
export function errorsFor(errors: readonly PanelError[], tab: string): PanelError[]
