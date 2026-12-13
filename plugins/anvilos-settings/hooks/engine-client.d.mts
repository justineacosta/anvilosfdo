// Types for engine-client.mjs.
export type EngineResult = { ok: boolean; data?: any; code?: string; reasons?: string[] }
export type EngineDeps = {
  pluginRoot: string
  projectRoot: () => Promise<string>
  exists: (path: string) => Promise<boolean>
  readText: (path: string) => Promise<string>
  getEnv: (name: string) => Promise<string | undefined>
  run: (argv: string[], init: { cwd: string; stdin?: string; timeoutMs: number }) => Promise<{ exitCode: number; stdout: string; stderr: string }>
}
export function engineArgv(coreRoot: string, args: string[]): string[]
export function parseEngineResult(stdout: string, stderr: string, exitCode: number): EngineResult
export function coreRootCandidates(pluginRoot: string, version: string): string[]
export function coreRootFromInstalled(installed: any, projectRoot: string): string | null
export function createEngine(deps: EngineDeps): (args: string[], stdin?: string) => Promise<EngineResult>
