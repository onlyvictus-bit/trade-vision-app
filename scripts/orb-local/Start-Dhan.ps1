# Isolated loopback service. Starting it does not connect to Dhan.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$runtime = Join-Path (Split-Path -Parent $repo) 'integration-runtime'
$python = 'D:\TrendForge\.venv\Scripts\python.exe'
function Test-DhanStatus {
    try {
        $status = Invoke-RestMethod -Uri 'http://127.0.0.1:8771/market/status' -Method Post -ContentType 'application/json' -Headers @{'Origin'='http://127.0.0.1:5197';'X-Trade-Vision'='market-data'} -Body '{}' -TimeoutSec 4
        return ($status.trading_enabled -eq $false -and $null -ne $status.saved)
    } catch {return $false}
}
if (!(Test-DhanStatus)) {
    $oldPath=$env:PYTHONPATH
    try {
        $env:PYTHONPATH=Join-Path $repo 'apps\api'
        $listener=Start-Process -FilePath $python -WorkingDirectory $repo -ArgumentList '-m','app.dhan_service' -WindowStyle Hidden -PassThru -RedirectStandardError "$runtime\dhan-service.log"
    } finally {$env:PYTHONPATH=$oldPath}
    for ($i=0; $i -lt 12; $i++) {
        if ($listener.HasExited) {throw 'Check port 8771 and integration-runtime\dhan-service.log.'}
        if (Test-DhanStatus) {break}
        Start-Sleep -Milliseconds 500
    }
    if (!(Test-DhanStatus)) {throw 'Dhan data service unavailable. Check Windows credentials and port 8771.'}
}
Write-Output 'Local Dhan data service ready. Real orders disabled.'
