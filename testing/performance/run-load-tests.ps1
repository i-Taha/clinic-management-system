<#
.SYNOPSIS
  Performance test runner for the Clinic Management System (JMeter + NBomber). Owner: Performance Tester.

.DESCRIPTION
  Starts its OWN isolated app instance (temp data dir, port 4190, synthetic data only, loopback only), runs a profile,
  samples app process memory/CPU every 5 s, writes reports under testing\performance\reports\, stops the instance.
  Every run starts from a pristine copy of the prepared database (baseline) so booking slots and invoices never collide
  between runs. The app, src\, database\, dist\ and the root package.json are never modified.

  Rate limits: login is limited to 5/min and the API to 300/min per client in production mode. The supported switch
  RATE_LIMIT_ENABLED=false (src/shared/config) is set ONLY on the test instance, because all virtual users share 127.0.0.1.
  NODE_ENV stays "production" (real PBKDF2 600,000 iterations), so login cost is realistic.

.EXAMPLE
  .\run-load-tests.ps1 -Action Prepare            # one-time: temp DB + migrations + seed + 10,000 synthetic patients + feeders
  .\run-load-tests.ps1 -Action ColdStart          # cold start x5 and idle memory
  .\run-load-tests.ps1 -Action JMeterSmoke        # 1 user per scenario, 60 s
  .\run-load-tests.ps1 -Action JMeterLoad         # PF-01..PF-05,PF-07 each alone at 25 users, then the mixed day (PF-06)
  .\run-load-tests.ps1 -Action JMeterSpike        # 0 -> 100 users in 10 s, hold 60 s
  .\run-load-tests.ps1 -Action JMeterStress       # 0 -> 200 users in 10 min (breaking point)
  .\run-load-tests.ps1 -Action JMeterSoak -SoakMinutes 10
  .\run-load-tests.ps1 -Action NBomber            # ramp, constant 25, spike, stress, soak (NBomber)
  .\run-load-tests.ps1 -Action Cleanup            # stop instance, delete temp data
#>
param(
  [ValidateSet('Prepare', 'ColdStart', 'JMeterSmoke', 'JMeterLoad', 'JMeterSpike', 'JMeterStress', 'JMeterSoak', 'NBomber', 'Cleanup')]
  [string]$Action = 'JMeterSmoke',
  [int]$Port = 4190,
  [int]$SoakMinutes = 10,
  [int]$LoadSeconds = 150,
  [string[]]$Only = @(),   # JMeterLoad: limit to some profiles, e.g. -Only pf03,mixed
  [string[]]$Stages = @('smoke', 'ramp', 'constant25', 'spike', 'stress', 'soak'),
  [string]$JavaHome = 'C:\Program Files\Eclipse Adoptium\jdk-17.0.21.9-hotspot',
  [string]$JMeterHome = 'C:\Users\GZ\tools\apache-jmeter-5.6.3',
  [string]$Work = (Join-Path $env:TEMP 'clinic-perf')
)
$ErrorActionPreference = 'Stop'
$Perf = $PSScriptRoot
$Root = (Resolve-Path (Join-Path $Perf '..\..')).Path
$Baseline = Join-Path $Work 'baseline'
$RunDir = Join-Path $Work 'run'
$DataCsv = Join-Path $Perf 'data'
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$script:AppProc = $null

function Stop-App {
  $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if ($c) { Stop-Process -Id ($c | Select-Object -First 1).OwningProcess -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2 }
}

function Set-AppEnv([string]$DataDir) {
  $env:NODE_ENV = 'production'; $env:PORT = "$Port"; $env:DATA_DIR = $DataDir
  $env:RATE_LIMIT_ENABLED = 'false'; $env:OPEN_BROWSER = 'false'
}

function Start-App {
  # returns cold start seconds (process spawn -> login page HTML served AND /api/health ok)
  Stop-App
  if (Test-Path $RunDir) { Remove-Item $RunDir -Recurse -Force }
  Copy-Item $Baseline $RunDir -Recurse
  Set-AppEnv $RunDir
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $script:AppProc = Start-Process node -ArgumentList @('dist/server/launcher.cjs', '--no-open') -WorkingDirectory $Root -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $Work 'app.out.log') -RedirectStandardError (Join-Path $Work 'app.err.log') -PassThru
  $ok = $false
  while ($sw.Elapsed.TotalSeconds -lt 60) {
    try {
      $h = Invoke-WebRequest "http://127.0.0.1:$Port/api/health" -UseBasicParsing -TimeoutSec 2
      $p = Invoke-WebRequest "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 2
      if ($h.StatusCode -eq 200 -and $p.StatusCode -eq 200) { $ok = $true; break }
    } catch { Start-Sleep -Milliseconds 50 }
  }
  $sw.Stop()
  if (-not $ok) { throw 'app did not start within 60 s (see app.err.log)' }
  return [math]::Round($sw.Elapsed.TotalSeconds, 2)
}

function Get-AppProcess { $c = Get-NetTCPConnection -LocalPort $Port -State Listen; return Get-Process -Id ($c | Select-Object -First 1).OwningProcess }

function Start-Sampler([string]$OutDir) {
  $flag = Join-Path $OutDir 'stop.flag'
  if (Test-Path $flag) { Remove-Item $flag }
  $argStr = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Port {1} -OutFile "{2}" -IntervalSec 5 -StopFile "{3}"' -f (Join-Path $Perf 'scripts\sample-process.ps1'), $Port, (Join-Path $OutDir 'process-samples.csv'), $flag
  $p = Start-Process powershell -WindowStyle Hidden -PassThru -ArgumentList $argStr
  return $flag
}
function Stop-Sampler([string]$Flag) { New-Item -ItemType File -Path $Flag -Force | Out-Null; Start-Sleep -Seconds 7 }

function Invoke-JMeter([string]$Name, [hashtable]$Props) {
  $out = Join-Path $Perf "reports\jmeter-$Name-$Stamp"
  New-Item -ItemType Directory -Path $out -Force | Out-Null
  $cold = Start-App
  "cold start (spawn to login page + health): $cold s" | Out-File -Encoding ascii (Join-Path $out 'notes.txt')
  $flag = Start-Sampler $out
  $env:JAVA_HOME = $JavaHome; $env:PATH = (Join-Path $JavaHome 'bin') + ';' + $env:PATH
  $env:JVM_ARGS = '-Xms512m -Xmx1g'
  $argsList = @('-n', '-t', (Join-Path $Perf 'jmeter\clinic-load.jmx'), '-l', (Join-Path $out 'results.jtl'), '-e', '-o', (Join-Path $out 'html'),
    "-Jdatadir=$($DataCsv -replace '\\','/')", "-Jjmeter.reportgenerator.overall_granularity=5000", '-Jjmeter.save.saveservice.output_format=csv')
  foreach ($k in $Props.Keys) { $argsList += "-J$k=$($Props[$k])" }
  & (Join-Path $JMeterHome 'bin\jmeter.bat') @argsList 2>&1 | Out-File -Encoding utf8 (Join-Path $out 'jmeter-console.log')
  Stop-Sampler $flag
  $peakWs = (Get-AppProcess).WorkingSet64 / 1MB
  node (Join-Path $Perf 'scripts\analyze-jtl.mjs') (Join-Path $out 'results.jtl') --mem (Join-Path $out 'process-samples.csv') --out (Join-Path $out 'summary') | Out-Null
  Stop-App
  Write-Host "[$Name] done -> $out"
}

$MixPct = @{ 'pf02.threads' = 10; 'pf03.threads' = 6; 'pf07.threads' = 4; 'pf04.threads' = 3; 'pf05.threads' = 2 } # 25 VUs, PF-06 mix
function Scale-Mix([double]$k) { $h = @{}; foreach ($key in $MixPct.Keys) { $h[$key] = [int][math]::Round($MixPct[$key] * $k) }; return $h }

switch ($Action) {
  'Prepare' {
    Stop-App
    if (Test-Path $Work) { Remove-Item $Work -Recurse -Force }
    New-Item -ItemType Directory -Path $RunDir -Force | Out-Null
    Push-Location $Root
    Set-AppEnv $RunDir
    Remove-Item Env:RATE_LIMIT_ENABLED
    npm run migrate; npm run seed
    npx tsx testing/performance/data/generate-bulk-data.ts
    Pop-Location
    Copy-Item $RunDir $Baseline -Recurse
    Write-Host "baseline ready: $Baseline"
  }
  'ColdStart' {
    $out = Join-Path $Perf "reports\coldstart-$Stamp"; New-Item -ItemType Directory -Path $out -Force | Out-Null
    $rows = @('run,coldStartSec,idleWsMBafter30s')
    1..5 | ForEach-Object {
      $s = Start-App
      Start-Sleep -Seconds 30
      $ws = [math]::Round((Get-AppProcess).WorkingSet64 / 1MB, 1)
      $rows += "$_,$s,$ws"
      Stop-App
    }
    $rows | Out-File (Join-Path $out 'coldstart.csv') -Encoding ascii
    $rows
  }
  'JMeterSmoke' {
    Invoke-JMeter 'smoke' @{ 'pf01.threads' = 1; 'pf02.threads' = 1; 'pf03.threads' = 1; 'pf04.threads' = 1; 'pf05.threads' = 1; 'pf07.threads' = 1; rampup = 1; duration = 60; think = 500 }
  }
  'JMeterLoad' {
    foreach ($pf in 'pf01', 'pf02', 'pf03', 'pf04', 'pf05', 'pf07') {
      if ($Only.Count -gt 0 -and $Only -notcontains $pf) { continue }
      Invoke-JMeter "load25-$pf" @{ "$pf.threads" = 25; rampup = 30; duration = $LoadSeconds; think = 1000 }
    }
    if ($Only.Count -eq 0 -or $Only -contains 'mixed') {
      $mix = Scale-Mix 1; $mix['rampup'] = 30; $mix['duration'] = $LoadSeconds * 2; $mix['think'] = 1000
      Invoke-JMeter 'mixed25-pf06' $mix
    }
  }
  'JMeterSpike' { $mix = Scale-Mix 4; $mix['rampup'] = 10; $mix['duration'] = 70; $mix['think'] = 500; Invoke-JMeter 'spike100' $mix }
  'JMeterStress' { $mix = Scale-Mix 8; $mix['rampup'] = 600; $mix['duration'] = 660; $mix['think'] = 500; Invoke-JMeter 'stress200' $mix }
  'JMeterSoak' { $mix = Scale-Mix 1; $mix['rampup'] = 30; $mix['duration'] = $SoakMinutes * 60; $mix['think'] = 1000; Invoke-JMeter "soak25-${SoakMinutes}min" $mix }
  'NBomber' {
    # each stage runs from a pristine DB copy (fresh app instance), with process sampling; -Stages limits the list
    $proj = Join-Path $Perf 'nbomber/ClinicLoadTests'
    $out = Join-Path $Perf "reports/nbomber-$Stamp"; New-Item -ItemType Directory -Path $out -Force | Out-Null
    Push-Location $proj; dotnet build -c Release --nologo -v q; Pop-Location
    foreach ($stage in ($Stages -split "[, ]+" | Where-Object { $_ })) {
      $cold = Start-App
      $stageOut = Join-Path $out $stage; New-Item -ItemType Directory -Path $stageOut -Force | Out-Null
      "cold start: $cold s" | Out-File -Encoding ascii (Join-Path $stageOut 'notes.txt')
      $flag = Start-Sampler $stageOut
      $env:PERF_BASE_URL = "http://127.0.0.1:$Port"; $env:PERF_DATA_DIR = $DataCsv; $env:PERF_REPORT_DIR = $stageOut; $env:PERF_SOAK_MINUTES = "$SoakMinutes"
      Push-Location $proj
      dotnet run -c Release --no-build -- --stage $stage 2>&1 | Out-File -Encoding utf8 (Join-Path $stageOut 'nbomber-console.log')
      Pop-Location
      Stop-Sampler $flag
      node (Join-Path $Perf 'scripts/analyze-jtl.mjs') (Join-Path $stageOut 'results.jtl') --mem (Join-Path $stageOut 'process-samples.csv') --out (Join-Path $stageOut 'summary') | Out-Null
      Stop-App
      Write-Host "[nbomber $stage] done -> $stageOut"
    }
  }
  'Cleanup' {
    Stop-App
    if (Test-Path $Work) { Remove-Item $Work -Recurse -Force }
    Write-Host 'app stopped, temp data removed'
  }
}
