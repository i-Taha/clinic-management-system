<#
  Samples memory (working set, private bytes) and CPU of the app process that owns a TCP port, every N seconds, to CSV.
  Usage: powershell -File sample-process.ps1 -Port 4190 -OutFile mem.csv [-IntervalSec 5] [-StopFile stop.flag]
  Stops when StopFile appears (or after MaxMinutes). CPU% is normalised to the whole machine (100% = all logical CPUs).
#>
param(
  [int]$Port = 4190,
  [Parameter(Mandatory = $true)][string]$OutFile,
  [int]$IntervalSec = 5,
  [string]$StopFile = '',
  [int]$MaxMinutes = 120
)
$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop | Select-Object -First 1
$procId = $conn.OwningProcess
$logical = [Environment]::ProcessorCount
"timestamp,elapsedSec,pid,workingSetMB,privateMB,cpuPctOfMachine,cpuPctOfOneCore,threads,handles" | Out-File -Encoding ascii $OutFile
$start = Get-Date
$prev = (Get-Process -Id $procId).TotalProcessorTime.TotalSeconds
$prevT = Get-Date
while ($true) {
  Start-Sleep -Seconds $IntervalSec
  if ($StopFile -and (Test-Path $StopFile)) { break }
  if (((Get-Date) - $start).TotalMinutes -gt $MaxMinutes) { break }
  $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
  if (-not $p) { break }
  $now = Get-Date
  $cpu = $p.TotalProcessorTime.TotalSeconds
  $dt = ($now - $prevT).TotalSeconds
  $oneCore = if ($dt -gt 0) { 100.0 * ($cpu - $prev) / $dt } else { 0 }
  $prev = $cpu; $prevT = $now
  $line = "{0},{1:N0},{2},{3:N1},{4:N1},{5:N1},{6:N1},{7},{8}" -f $now.ToString('s'), ($now - $start).TotalSeconds, $procId, ($p.WorkingSet64 / 1MB), ($p.PrivateMemorySize64 / 1MB), ($oneCore / $logical), $oneCore, $p.Threads.Count, $p.HandleCount
  $line | Out-File -Encoding ascii -Append $OutFile
}
