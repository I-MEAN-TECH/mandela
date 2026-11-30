$ErrorActionPreference = 'Stop'

$repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$stateFile = Join-Path $PSScriptRoot 'synthetic-ui-processes.json'
if (-not (Test-Path -LiteralPath $stateFile)) { throw 'Synthetic UI process record not found.' }
$state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
$dataPath = [IO.Path]::GetFullPath([string]$state.dataPath)
$leaf = [IO.Path]::GetFileName($dataPath)
if (-not $dataPath.StartsWith($repoRoot, [StringComparison]::OrdinalIgnoreCase) -or
    $leaf -notmatch '^mandela-ui-test-[a-z0-9]{12}$') {
  throw "Refusing to stop or remove an unverified synthetic path: $dataPath"
}

foreach ($processId in @([int]$state.webPid, [int]$state.apiPid)) {
  $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
  if ($process) { & taskkill.exe /PID $processId /T /F | Out-Null }
}
Start-Sleep -Seconds 2

foreach ($port in @([int]$state.webPort, [int]$state.apiPort, 55441)) {
  $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
  if ($listeners.Count -gt 0) {
    throw "Port $port still has a listener; preserving disposable database directory $dataPath."
  }
}

if (Test-Path -LiteralPath $dataPath) {
  $resolved = (Resolve-Path -LiteralPath $dataPath).Path
  if ($resolved -ne $dataPath -or
      -not $resolved.StartsWith($repoRoot, [StringComparison]::OrdinalIgnoreCase) -or
      [IO.Path]::GetFileName($resolved) -ne $leaf) {
    throw "Cleanup target failed safety verification; preserving $resolved."
  }
  Remove-Item -LiteralPath $resolved -Recurse -Force
}
Remove-Item -LiteralPath $stateFile -Force
Write-Output 'Synthetic API, web server, PostgreSQL, and owned temporary data are stopped and removed.'
