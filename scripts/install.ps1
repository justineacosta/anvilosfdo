[CmdletBinding()]
param(
  [ValidateSet('user','project','local')][string]$Scope = 'user',
  [string[]]$Plugins = @('all'),
  [switch]$Apply
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$argsList = @('install','--scope',$Scope,'--plugins',($Plugins -join ','))
if ($Apply) { $argsList += '--apply' }
& node (Join-Path $PSScriptRoot 'anvilos.mjs') @argsList
exit $LASTEXITCODE
