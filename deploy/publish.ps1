<#
.SYNOPSIS
  Builds DevPath for production (API + Angular app in one site) and, with -Deploy, publishes it to
  MonsterASP.NET (or any IIS host) with Web Deploy, then smoke-tests the live site.

.DESCRIPTION
  1. Reads deploy/production.env (copy production.env.example and fill it in; it is git-ignored).
  2. Optionally runs the backend and frontend tests.
  3. Builds the Angular app and publishes the API with the app in wwwroot.
  4. Checks the production settings with the published app (`--check-config`).
  5. Writes the app settings into the published web.config as environment variables (never into the repo).
  6. Writes an idempotent SQL migration script to deploy/out/migrations.sql (the app also migrates on start-up).
  7. With -Deploy: syncs deploy/out/publish to the site with msdeploy and checks /api/health and the home page.

  Secrets are never printed. The publish folder contains them in web.config, so don't share deploy/out.

.EXAMPLE
  ./deploy/publish.ps1                 # build and check only
  ./deploy/publish.ps1 -Deploy         # build, check and publish to the live site
#>
[CmdletBinding()]
param(
    [string]$EnvFile = (Join-Path $PSScriptRoot 'production.env'),
    [switch]$Deploy,
    [switch]$SkipTests,
    # Default: framework-dependent, using the host's .NET 10 runtime; works whether the IIS app pool is 32- or 64-bit
    # (MonsterASP.NET's free sites run 32-bit). -SelfContained bundles a 64-bit runtime for hosts without .NET 10.
    [switch]$SelfContained
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$api = Join-Path $root 'backend\DevPath.Api'
$frontend = Join-Path $root 'frontend'
$out = Join-Path $PSScriptRoot 'out'
$publishDir = Join-Path $out 'publish'

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }

function Invoke-Checked([string]$what, [scriptblock]$command) {
    # Native tools (npm, dotnet, msdeploy) write progress to stderr; only their exit code decides success.
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { & $command } finally { $ErrorActionPreference = $previous }
    if ($LASTEXITCODE -ne 0) { throw "$what failed (exit code $LASTEXITCODE)." }
}

function Read-EnvFile([string]$path) {
    $values = [ordered]@{}
    foreach ($line in Get-Content -LiteralPath $path -Encoding UTF8) {
        $trimmed = $line.Trim()
        if ($trimmed -eq '' -or $trimmed.StartsWith('#')) { continue }
        $eq = $trimmed.IndexOf('=')
        if ($eq -lt 1) { throw "Invalid line in $(Split-Path $path -Leaf): expected NAME=value." }
        $name = $trimmed.Substring(0, $eq).Trim()
        $value = $trimmed.Substring($eq + 1).Trim()
        if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
            $value = $value.Substring(1, $value.Length - 2)
        }
        $values[$name] = $value
    }
    return $values
}

# ---------- 1. Settings ----------
Step 'Reading production settings'
if (-not (Test-Path -LiteralPath $EnvFile)) {
    throw "Missing $EnvFile. Copy deploy/production.env.example to deploy/production.env and fill it in."
}
$all = Read-EnvFile $EnvFile
$appSettings = [ordered]@{}
foreach ($key in $all.Keys) { if (-not $key.StartsWith('DEPLOY_') -and $all[$key] -ne '') { $appSettings[$key] = $all[$key] } }
foreach ($key in $all.Keys) {
    # Web Deploy details are only needed with -Deploy, so "build and check" works before you have them.
    if ($key.StartsWith('DEPLOY_') -and -not $Deploy) { continue }
    if ($all[$key] -match 'CHANGE_ME') { throw "$key in $(Split-Path $EnvFile -Leaf) still contains a placeholder." }
}
Write-Host "Loaded $($appSettings.Count) app settings (values not shown)."

# ---------- 2. Tests ----------
if (-not $SkipTests) {
    Step 'Running backend tests'
    Invoke-Checked 'Backend tests' { dotnet test (Join-Path $root 'backend\DevPath.Api.Tests') --nologo --verbosity minimal --blame-hang-timeout 5m --blame-hang-dump-type none }
    Step 'Running frontend tests'
    Push-Location $frontend
    try {
        Invoke-Checked 'Frontend tests' { npx ng test --watch=false }
        Invoke-Checked 'Practice Lab exercises' { npm run verify:exercises }
    } finally { Pop-Location }
}

# ---------- 3. Build ----------
Step 'Building the Angular app'
Push-Location $frontend
try {
    if (-not (Test-Path 'node_modules')) { Invoke-Checked 'npm ci' { npm ci --no-audit --no-fund } }
    # The in-browser code runners (C# on WebAssembly, the Angular preview's packages) are generated, not committed.
    Invoke-Checked 'Code runners' { npm run build:runners }
    Invoke-Checked 'Angular build' { npx ng build --configuration production }
    Invoke-Checked 'Brotli copies' { npm run precompress }
} finally { Pop-Location }
$browserDir = Join-Path $frontend 'dist\frontend\browser'
if (-not (Test-Path (Join-Path $browserDir 'index.html'))) { throw "The Angular build output wasn't found in $browserDir." }

# ---------- 3b. The app's code to Cloudflare Pages ----------
# The host sends about 20 KB/s; Cloudflare 50 times more. Only with -Deploy and the two Cloudflare secrets
# (CLOUDFLARE_API_TOKEN with "Cloudflare Pages: Edit", CLOUDFLARE_ACCOUNT_ID). The upload gets an address of its own
# (https://<id>.<project>.pages.dev) that never changes, and the site's index.html points at it
# (Frontend__CdnOrigin, backend Services/CdnAssets.cs). Any failure here only means the site serves its own copies, as before.
if ($Deploy -and $env:CLOUDFLARE_API_TOKEN -and $env:CLOUDFLARE_ACCOUNT_ID) {
    Step 'Uploading the app''s code to Cloudflare Pages'
    $cdnProject = if ($env:CDN_PROJECT) { $env:CDN_PROJECT } else { 'devpath-cdn' }
    $cdnDir = Join-Path $out 'cdn'
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        Push-Location $frontend
        try {
            node scripts/cdn-stage.mjs $browserDir $cdnDir
            if ($LASTEXITCODE -ne 0) { throw 'Preparing the CDN folder failed.' }
            # Creates the project on the first deploy; afterwards this only reports that it exists.
            npx --yes wrangler@4 pages project create $cdnProject --production-branch main 2>&1 | Out-Null
            $upload = (npx --yes wrangler@4 pages deploy $cdnDir --project-name $cdnProject --branch main --commit-dirty=true 2>&1 | Out-String)
            $uploadExit = $LASTEXITCODE
        } finally { Pop-Location }
        Write-Host $upload
        if ($uploadExit -ne 0) { throw "wrangler pages deploy failed (exit code $uploadExit)." }
        # The upload's own address ("Take a peek over at …"), not the branch alias wrangler prints after it.
        $found = [regex]::Match($upload, 'peek over at (https://[a-z0-9]+\.[a-z0-9-]+\.pages\.dev)')
        if (-not $found.Success) { throw 'The upload''s address was not in the wrangler output.' }
        $cdn = $found.Groups[1].Value
        # The browser loads the bundles cross-origin: check one arrives, with the CORS header.
        $main = [regex]::Match((Get-Content -Raw (Join-Path $browserDir 'index.html')), 'main-[\w-]+\.js').Value
        $ok = $false
        for ($attempt = 1; $attempt -le 6 -and -not $ok; $attempt++) {
            try {
                $check = Invoke-WebRequest -Uri "$cdn/$main" -Headers @{ Origin = 'https://example.com' } -UseBasicParsing -TimeoutSec 30
                $ok = $check.StatusCode -eq 200 -and $check.Headers['Access-Control-Allow-Origin'] -eq '*'
            } catch { }
            if (-not $ok) { Start-Sleep -Seconds 5 }
        }
        if (-not $ok) { throw "$cdn/$main did not answer 200 with Access-Control-Allow-Origin: *." }
        $appSettings['Frontend__CdnOrigin'] = $cdn
        Write-Host "The app's code is served from $cdn" -ForegroundColor Green
    } catch {
        Write-Warning "Cloudflare Pages: $($_.Exception.Message) The site serves its own copies of the app's code."
        Write-Host "::warning title=CDN not used::$($_.Exception.Message)"
    } finally { $ErrorActionPreference = $previous }
}

Step 'Publishing the API'
if (Test-Path $publishDir) { Get-ChildItem -LiteralPath $publishDir -Force | Remove-Item -Recurse -Force }
$publishArgs = @('publish', $api, '-c', 'Release', '-o', $publishDir, '--nologo')
if ($SelfContained) { $publishArgs += @('-r', 'win-x64', '--self-contained', 'true') } else { $publishArgs += @('--no-self-contained') }
Invoke-Checked 'dotnet publish' { dotnet @publishArgs }

$wwwroot = Join-Path $publishDir 'wwwroot'
New-Item -ItemType Directory -Force $wwwroot | Out-Null
Copy-Item -Path (Join-Path $browserDir '*') -Destination $wwwroot -Recurse -Force
# Netlify-only file from an earlier hosting setup; IIS doesn't use it.
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $wwwroot '_redirects')

# ---------- 4. Configuration check ----------
Step 'Checking the production configuration'
$previous = @{}
foreach ($key in @($appSettings.Keys) + 'ASPNETCORE_ENVIRONMENT') { $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process') }
try {
    foreach ($key in $appSettings.Keys) { [Environment]::SetEnvironmentVariable($key, $appSettings[$key], 'Process') }
    [Environment]::SetEnvironmentVariable('ASPNETCORE_ENVIRONMENT', 'Production', 'Process')
    Push-Location $publishDir
    try {
        Invoke-Checked 'The configuration check (fix the settings listed above in production.env)' {
            if ($SelfContained) { & '.\DevPath.Api.exe' --check-config } else { & dotnet '.\DevPath.Api.dll' --check-config }
        }
    } finally { Pop-Location }
} finally {
    foreach ($key in $previous.Keys) { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
}

# ---------- 5. Secrets into the published web.config ----------
Step 'Writing settings into the published web.config'
$webConfigPath = Join-Path $publishDir 'web.config'
[xml]$webConfig = Get-Content -LiteralPath $webConfigPath -Raw
$aspNetCore = $webConfig.SelectSingleNode('//aspNetCore')
# A self-contained app starts from DevPath.Api.exe directly and takes no DLL argument.
if ($SelfContained) { $aspNetCore.SetAttribute('arguments', '') }
$variables = $aspNetCore.SelectSingleNode('environmentVariables')
if (-not $variables) { $variables = $aspNetCore.AppendChild($webConfig.CreateElement('environmentVariables')) }
foreach ($key in $appSettings.Keys) {
    foreach ($existing in @($variables.SelectNodes("environmentVariable[@name='$key']"))) { [void]$variables.RemoveChild($existing) }
    $element = $webConfig.CreateElement('environmentVariable')
    $element.SetAttribute('name', $key)
    $element.SetAttribute('value', $appSettings[$key])
    [void]$variables.AppendChild($element)
}
$webConfig.Save($webConfigPath)
Write-Host "web.config now sets ASPNETCORE_ENVIRONMENT=Production and $($appSettings.Count) settings."

# ---------- 6. Migration script ----------
Step 'Writing the idempotent migration script'
Invoke-Checked 'Migration script' { dotnet ef migrations script --idempotent --configuration Release --project $api --output (Join-Path $out 'migrations.sql') }
Write-Host "deploy/out/migrations.sql (the app also applies pending migrations when it starts)."

if (-not $Deploy) {
    Step 'Done'
    Write-Host "Built and checked: $publishDir"
    Write-Host 'Run again with -Deploy to publish it to the live site.'
    return
}

# ---------- 7. Deploy with Web Deploy ----------
Step 'Deploying with Web Deploy'
foreach ($key in 'DEPLOY_SITE', 'DEPLOY_SERVER', 'DEPLOY_USERNAME', 'DEPLOY_PASSWORD') {
    if (-not $all[$key]) { throw "$key is missing from $(Split-Path $EnvFile -Leaf)." }
}
$msdeploy = @(
    "$env:ProgramFiles\IIS\Microsoft Web Deploy V3\msdeploy.exe",
    "${env:ProgramFiles(x86)}\IIS\Microsoft Web Deploy V3\msdeploy.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $msdeploy) { throw 'Web Deploy (msdeploy.exe) is not installed. Install "Web Deploy 4.0" from Microsoft, or run: choco install webdeploy' }

$site = $all['DEPLOY_SITE']
$dest = "contentPath=$site,computerName=https://$($all['DEPLOY_SERVER']):8172/msdeploy.axd?site=$site," +
        "userName=$($all['DEPLOY_USERNAME']),password=$($all['DEPLOY_PASSWORD']),authtype=Basic,includeAcls=False"
$msArgs = @(
    '-verb:sync', "-source:contentPath=$publishDir", "-dest:$dest",
    '-allowUntrusted', '-enableRule:AppOffline',
    '-disableLink:AppPoolExtension', '-disableLink:ContentExtension', '-disableLink:CertificateExtension',
    '-skip:objectName=dirPath,absolutePath=\\logs$'
)
# The command line contains the deployment password, so it is never echoed.
Invoke-Checked 'Web Deploy (check the site name, server and credentials)' { & $msdeploy @msArgs }

# ---------- 8. Smoke test ----------
Step 'Checking the live site'
$baseUrl = $appSettings['Frontend__BaseUrl'].TrimEnd('/')
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$healthy = $false
for ($attempt = 1; $attempt -le 10 -and -not $healthy; $attempt++) {
    try {
        $health = Invoke-RestMethod -Uri "$baseUrl/api/health" -TimeoutSec 60
        $healthy = $health.status -eq 'ok'
    } catch {
        Write-Host "Waiting for the site to start (attempt $attempt)..."
        Start-Sleep -Seconds 6
    }
}
if (-not $healthy) { throw "$baseUrl/api/health did not report ok. Check the site's logs in the control panel." }
$page = Invoke-WebRequest -Uri "$baseUrl/sign-in" -UseBasicParsing -TimeoutSec 60
if ($page.Content -notmatch '<app-root') { throw "$baseUrl/sign-in did not return the Angular app." }
if ($appSettings['Frontend__CdnOrigin'] -and $page.Content -notmatch [regex]::Escape($appSettings['Frontend__CdnOrigin'])) {
    Write-Host "::warning title=CDN not in the page::$baseUrl/sign-in doesn't name $($appSettings['Frontend__CdnOrigin'])"
}
Write-Host "Live: $baseUrl (health ok, app served)." -ForegroundColor Green
