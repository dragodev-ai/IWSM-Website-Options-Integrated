<#
.SYNOPSIS
  Registers (or updates) the Windows Scheduled Task "IWSM-Morning-Market-Refresh"
  so IWSM Strategy Lab automatically fetches NSE UDiFF bhavcopies, rebuilds the 226+ stock
  F&O archive, refreshes 1-minute intraday option chains, and publishes fresh market caches
  every weekday morning (08:45 AM and 09:35 AM local IST time) without manual downloads.
#>
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
$PythonW = Join-Path $Root 'backend\aliceblue\.venv\Scripts\pythonw.exe'
if (-not (Test-Path $PythonW)) {
  $PythonW = Join-Path $Root 'backend\aliceblue\.venv\Scripts\python.exe'
}
$ScriptPath = Join-Path $Root 'tools\morning_market_refresh.py'

if (-not (Test-Path $PythonW)) { throw "Python executable not found at $PythonW" }
if (-not (Test-Path $ScriptPath)) { throw "Refresh script not found at $ScriptPath" }

$TaskName = 'IWSM-Morning-Market-Refresh'
$Action = New-ScheduledTaskAction `
  -Execute $PythonW `
  -Argument "`"$ScriptPath`" --push" `
  -WorkingDirectory $Root

# Run every Monday-Friday at 08:45 AM (pre-market bhavcopy sync) and 09:35 AM (fresh 1m intraday open)
$TriggerPreMarket = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At 08:45
$TriggerPostOpen  = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At 09:35

$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 20) `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $Action `
  -Trigger @($TriggerPreMarket, $TriggerPostOpen) `
  -Settings $Settings `
  -Description 'Automatically refreshes IWSM NSE F&O daily bhavcopies (226+ stocks) and 1-minute intraday option chains every weekday morning (08:45 & 09:35 IST).' `
  -Force | Out-Null

$Info = Get-ScheduledTaskInfo -TaskName $TaskName
Write-Host "Registered scheduled task: $TaskName"
Write-Host "Next scheduled run: $($Info.NextRunTime)"
