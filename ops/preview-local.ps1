# Run from a local Windows checkout with Go, PostgreSQL binaries and Node on PATH.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$preview = Join-Path (Get-Location) '.local-preview'
$env:DATABASE_URL_FILE = Join-Path $preview 'database_url'
$env:CIVORA_LISTEN = '127.0.0.1:8080'
$env:CIVORA_ORIGIN = 'http://127.0.0.1:8080'
$env:CIVORA_REGISTRATION = 'open'
$env:CIVORA_STATIC_DIR = Join-Path (Get-Location) 'frontend/dist-live'
$env:CIVORA_LOCAL_EXAMPLES = '1'
if ($env:DATABASE_URL) { throw 'Open a new shell without DATABASE_URL.' }
function Assert-PreviewSuccess {
    if ($LASTEXITCODE -ne 0) { throw "Preview step failed with exit code $LASTEXITCODE" }
}
$fresh = !(Test-Path $preview)
if ($fresh) {
    New-Item -ItemType Directory -Path $preview | Out-Null
    $password = [guid]::NewGuid().ToString('N')
    $password | Set-Content $env:DATABASE_URL_FILE -Encoding ascii
    initdb -D "$preview/db" -U postgres -A scram-sha-256 --pwfile=$env:DATABASE_URL_FILE -E UTF8 --locale=C
    Assert-PreviewSuccess
    "postgres://postgres:$password@127.0.0.1:55473/postgres?sslmode=disable" | Set-Content $env:DATABASE_URL_FILE -Encoding ascii
}
if ((Get-Content $env:DATABASE_URL_FILE -Raw).Trim() -notmatch '^postgres://postgres:[a-f0-9]{32}@127\.0\.0\.1:55473/postgres\?sslmode=disable$') {
    throw 'This preview requires its dedicated loopback database.'
}
pg_ctl -D "$preview/db" status
if ($LASTEXITCODE -ne 0) {
    pg_ctl -D "$preview/db" -l "$preview/pg.log" -o "-h 127.0.0.1 -p 55473" -w start
    Assert-PreviewSuccess
}
Set-Location backend
go build -o "$preview/civora.exe" ./cmd/civora
Assert-PreviewSuccess
go build -o "$preview/civoractl.exe" ./cmd/civoractl
Assert-PreviewSuccess
& "$preview/civoractl.exe" migrate
Assert-PreviewSuccess
if (!(Test-Path "$preview/accounts-ready")) {
    foreach ($role in 'warga','admin','komunitas','petugas','disdukcapil','dinkes','bapenda','dpmptsp','dishub','dlh','disperkim') {
        $flags = @('-role',$role,'-district','Semarang Tengah')
        if ($role -notin 'warga','admin','komunitas') {
            $agency = if ($role -eq 'petugas') { 'dpu' } else { $role }
            $flags = @('-role','petugas','-agency',$agency)
        }
        'CivoraDemo2026!' | & "$preview/civoractl.exe" create-user -username "$role.demo" -name "Demo $role" @flags
        Assert-PreviewSuccess
    }
    New-Item -ItemType File "$preview/accounts-ready" | Out-Null
}
Set-Location ../frontend
if (!(Test-Path node_modules)) {
    npm.cmd ci
    Assert-PreviewSuccess
}
npm.cmd run build:live -- --outDir dist-live
Assert-PreviewSuccess
Set-Location ..
$server = Start-Process "$preview/civora.exe" -PassThru -WindowStyle Hidden -RedirectStandardError "$preview/preview.log"
for ($attempt=0; $attempt -lt 40; $attempt++) {
    if ($server.HasExited) {throw 'Preview failed. See .local-preview/preview.log'}
    try {
        Invoke-WebRequest "$env:CIVORA_ORIGIN/readyz" -UseBasicParsing | Out-Null
        break
    } catch { Start-Sleep -Milliseconds 250 }
}
if ($server.HasExited -or $attempt -ge 40) {throw 'Preview is not ready.'}
if (!(Test-Path "$preview/seeded")) {
    node ops/seed-preview.cjs
    Assert-PreviewSuccess
    New-Item -ItemType File "$preview/seeded" | Out-Null
}
Write-Output 'http://127.0.0.1:8080/#masuk'
