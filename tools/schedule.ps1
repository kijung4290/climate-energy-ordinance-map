# 자동 갱신 예약: 해마다 6월 28일과 12월 28일 오전 10시. PC가 꺼져 있었으면 켠 뒤에 실행한다.
# 등록  powershell -ExecutionPolicy Bypass -File tools\schedule.ps1
# 해제  powershell -ExecutionPolicy Bypass -File tools\schedule.ps1 -Remove
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$name = 'ClimateOrdinanceMap-Update'
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false; "Removed: $name"; return }
$root = Split-Path $PSScriptRoot -Parent
$node = (Get-Command node.exe).Source
$esc = { param($s) [Security.SecurityElement]::Escape($s) }
$psArgs = "-NoProfile -WindowStyle Hidden -Command `"& '$node' '$root\tools\auto-update.mjs'; exit `$LASTEXITCODE`""
$xml = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers><CalendarTrigger><StartBoundary>2027-01-01T10:00:00</StartBoundary><Enabled>true</Enabled>
    <ScheduleByMonth><DaysOfMonth><Day>28</Day></DaysOfMonth><Months><June /><December /></Months></ScheduleByMonth>
  </CalendarTrigger></Triggers>
  <Principals><Principal id="Author"><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings><StartWhenAvailable>true</StartWhenAvailable><RunOnlyIfNetworkAvailable>true</RunOnlyIfNetworkAvailable>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><ExecutionTimeLimit>PT3H</ExecutionTimeLimit></Settings>
  <Actions Context="Author"><Exec><Command>powershell.exe</Command><Arguments>$(& $esc $psArgs)</Arguments><WorkingDirectory>$(& $esc $root)</WorkingDirectory></Exec></Actions>
</Task>
"@
Register-ScheduledTask -TaskName $name -Xml $xml -Force | Out-Null
Get-ScheduledTaskInfo -TaskName $name | Select-Object TaskName, NextRunTime | Format-List
