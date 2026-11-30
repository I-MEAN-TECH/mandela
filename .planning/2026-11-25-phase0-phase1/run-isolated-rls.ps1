$ErrorActionPreference = 'Stop'

$repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$suffix = [guid]::NewGuid().ToString('N').Substring(0, 12)
$slug = "rlstest$suffix"
$dataLeaf = "mandela-rls-test-$suffix"
$dataPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $dataLeaf))
$controlDb = "mandela_rls_control_$suffix"
$portProbe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
try {
  $portProbe.Start()
  $port = ([Net.IPEndPoint]$portProbe.LocalEndpoint).Port
} finally {
  $portProbe.Stop()
}
$result = 1

if (-not $dataPath.StartsWith($repoRoot, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Disposable PostgreSQL directory escaped the workspace.'
}
if (Test-Path -LiteralPath $dataPath) {
  throw "Refusing to reuse an existing disposable directory: $dataPath"
}
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
try { $listener.Start() } finally { $listener.Stop() }

$env:NODE_ENV = 'test'
$env:POSTGRES_HOST = ''
$env:POSTGRES_CONTROL_DB = $controlDb
$env:POSTGRES_USER = 'mandela'
$env:POSTGRES_PASSWORD = 'mandela_rls_disposable_pw'
$env:DEV_PG_DATA = $dataPath
$env:DEV_PG_PORT = [string]$port
$env:RLS_TEST_DISPOSABLE = 'yes'
$env:RLS_TEST_SCHOOL_SLUG = $slug

try {
  & pnpm --filter @mandela/api test:rls
  if ($LASTEXITCODE -ne 0) { throw 'Isolated RLS assertions failed.' }
  $result = 0
} catch {
  Write-Error $_
  $result = 1
} finally {
  $client = [Net.Sockets.TcpClient]::new()
  $serverRunning = $false
  try {
    $connect = $client.ConnectAsync([Net.IPAddress]::Loopback, $port)
    $serverRunning = $connect.Wait(700) -and $client.Connected
  } catch {
    $serverRunning = $false
  } finally {
    $client.Dispose()
  }

  if ($serverRunning) {
    Write-Error "Postgres still listens on $port; preserving disposable data at $dataPath."
    $result = 1
  } elseif (Test-Path -LiteralPath $dataPath) {
    $resolved = (Resolve-Path -LiteralPath $dataPath).Path
    $expectedLeaf = [IO.Path]::GetFileName($dataPath)
    if ($resolved -ne $dataPath -or
        -not $resolved.StartsWith($repoRoot, [StringComparison]::OrdinalIgnoreCase) -or
        [IO.Path]::GetFileName($resolved) -ne $expectedLeaf -or
        $expectedLeaf -notmatch '^mandela-rls-test-[a-z0-9]{12}$') {
      Write-Error "Cleanup target failed safety checks; preserving $resolved."
      $result = 1
    } else {
      Remove-Item -LiteralPath $resolved -Recurse -Force
      if (Test-Path -LiteralPath $resolved) {
        Write-Error 'Disposable PostgreSQL data directory cleanup failed.'
        $result = 1
      } else {
        Write-Output 'Disposable PostgreSQL stopped and its owned data directory was removed.'
      }
    }
  }

  Remove-Item Env:NODE_ENV, Env:POSTGRES_HOST, Env:POSTGRES_CONTROL_DB, Env:POSTGRES_USER,
    Env:POSTGRES_PASSWORD, Env:DEV_PG_DATA, Env:DEV_PG_PORT, Env:RLS_TEST_DISPOSABLE,
    Env:RLS_TEST_SCHOOL_SLUG -ErrorAction SilentlyContinue
}

exit $result
