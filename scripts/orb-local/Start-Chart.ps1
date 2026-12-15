# Local historical ORB desk with the Stock App chart. No installs.
$ErrorActionPreference="Stop"
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$runtime = Join-Path (Split-Path -Parent $repo) 'integration-runtime'
if (!(Test-Path -LiteralPath $runtime -PathType Container)) { throw 'Missing sibling integration-runtime folder. See docs/fable/ORB_PUBLICATION.md.' }
$stock=if ($env:STOCK_APP_HOME) {$env:STOCK_APP_HOME} else {'D:\Projects\trading-platforms\stock-app'}
$python=Join-Path $stock '.venv\Scripts\python.exe'
if (!(Test-Path -LiteralPath $python)) {throw "Stock App environment missing at $stock"}
$assets=@{'lwc420.js'='46fc69534ec098f095bbcd1d9a26d693d39a8b9eeff7343536765b3dd28c2bdf';'tw3417.js'='176e894661aa9cdc9a5cba6c720044cbbf7b8bd80d1c9a142a7c24b1b6c50d15'}
foreach ($name in $assets.Keys) {
    if ((Get-FileHash -LiteralPath (Join-Path $runtime $name)).Hash -ne $assets[$name]) {throw "Chart dependency changed. Verify $name before continuing."}
}
& (Join-Path $PSScriptRoot 'Start-ORB.ps1')
$client=[System.Net.Sockets.TcpClient]::new()
try { $client.Connect('127.0.0.1',8766);$listening=$true } catch {$listening=$false} finally {$client.Dispose()}
if (!$listening) {
    $chart=Start-Process -FilePath $python -ArgumentList 'scripts/stock_chart_service.py' -WorkingDirectory $repo -WindowStyle Hidden -PassThru -RedirectStandardError "$runtime\chart-start.log"
    for($i=0;$i -lt 35;$i++) {
        if ($chart.HasExited) {throw 'Chart host failed. Check integration-runtime\chart-start.log.'}
        try { $null=Invoke-RestMethod 'http://127.0.0.1:8766/orb/menu' -TimeoutSec 2; break } catch {Start-Sleep -Milliseconds 500}
    }
}
$menu=Invoke-RestMethod 'http://127.0.0.1:8766/orb/menu' -TimeoutSec 4
if ($menu.source.chart_sha256 -ne '2fd47bfb9848dd2e0fdc7fef6731911e65d86bf1d4dd5400889e42fc464592d0') {throw 'Unexpected service on port 8766. No process was stopped.'}
$frame=Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:8766/orb' -TimeoutSec 5
if ($frame.Content -notmatch 'orbSeek') {throw 'Stock App chart bridge missing.'}
Write-Output 'Open http://127.0.0.1:5197/#orb and select Run paper guidance.'
