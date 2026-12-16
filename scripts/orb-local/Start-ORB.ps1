# Start only the local historical paper desk in the existing integration checkout.
$ErrorActionPreference = "Stop"
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$runtime = Join-Path (Split-Path -Parent $repo) 'integration-runtime'
if (!(Test-Path -LiteralPath $runtime -PathType Container)) { throw 'Missing sibling integration-runtime folder. See docs/fable/ORB_PUBLICATION.md.' }
$python = 'D:\TrendForge\.venv\Scripts\python.exe'
if (!(Test-Path -LiteralPath "$repo\apps\web\src\components\orb-integration\OrbDesk.tsx")) { throw "Integration checkout unavailable." }
if (!(Test-Path -LiteralPath $python)) { throw "Existing Python environment unavailable." }
function Test-OrbListener([int]$port) {
    $sock = [System.Net.Sockets.TcpClient]::new()
    try { $sock.Connect('127.0.0.1',$port); return $true } catch {return $false} finally { $sock.Dispose() }
}
try { & (Join-Path $PSScriptRoot 'Start-Dhan.ps1') } catch { Write-Warning 'Dhan unavailable. Continuing in offline mode.' }
$apiReady = Test-OrbListener 8017
$webReady = Test-OrbListener 5197
if ($apiReady -and $webReady) {
    $mode = Invoke-RestMethod -Uri 'http://127.0.0.1:5197/api/system/mode' -TimeoutSec 6
    $registry = Invoke-RestMethod -Uri 'http://127.0.0.1:5197/orb-feature-registry.json' -TimeoutSec 6
    if ($mode.data.mode -ne 'MOCK' -or !$registry.features) { throw 'Ports in use. Verify local services first.' }
    Write-Output 'Desk already available at http://127.0.0.1:5197/#orb'
    return
}
if ($apiReady -or $webReady) { throw 'One port is occupied. Check the current process before starting a second service.' }
$env:TRADEVISION_STATE_DB=Join-Path $runtime 'desk.db'
$env:TRADEVISION_PAPER_GUIDANCE_DATA_ROOT=Join-Path $runtime 'desk-paper'
$env:PYTHONPATH=Join-Path $repo 'apps\api'
$env:TRADEVISION_API_PROXY='http://127.0.0.1:8017'
$env:VITE_API_BASE=''
$py=Start-Process -FilePath $python -WorkingDirectory $repo -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8017' -WindowStyle Hidden -PassThru -RedirectStandardError "$runtime\api-start.log"
$web=Start-Process -FilePath 'node.exe' -WorkingDirectory "$repo\apps\web" -ArgumentList '../../node_modules/vite/bin/vite.js','--config','vite.config.mjs','--configLoader','native','--host','127.0.0.1','--port','5197','--strictPort' -WindowStyle Hidden -PassThru -RedirectStandardError "$runtime\web-start.log"
for ($i=0;$i -lt 60;$i++) {
    if ($py.HasExited -or $web.HasExited) { throw 'Startup failed. See api-start.log and web-start.log in work\integration-runtime.' }
    if ((Test-OrbListener 8017) -and (Test-OrbListener 5197)) {
        $mode=Invoke-RestMethod -Uri 'http://127.0.0.1:5197/api/system/mode' -TimeoutSec 8
        if ($mode.data.mode -ne 'MOCK') {throw 'Expected the local practice backend.'}
        Write-Output 'Ready at http://127.0.0.1:5197/#orb'
        return
    }
    Start-Sleep -Milliseconds 500
}
throw 'Startup timed out. See work\integration-runtime.'

