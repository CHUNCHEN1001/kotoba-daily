$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Invoke-CheckedCommand {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
gh auth status
if ($LASTEXITCODE -ne 0) { Invoke-CheckedCommand gh @('auth','login','--web','--git-protocol','https') }
$owner = gh api user --jq .login
if ($owner -ne 'CHUNCHEN1001') { throw 'Select CHUNCHEN1001 in GitHub CLI first.' }
if (Test-Path .git) { throw 'Use a freshly extracted project folder.' }
Invoke-CheckedCommand git @('init','-b','main')
Invoke-CheckedCommand git @('add','README.md','main.ts','voice.ts','pitch.json','pitch.py','voice-test.mjs','template.html','test.mjs','worker.js','build.mjs','package.json','package-lock.json','public','docs','.gitignore','deploy.ps1')
Invoke-CheckedCommand git @('-c','user.name=CHUNCHEN1001','-c','user.email=280481071+CHUNCHEN1001@users.noreply.github.com','commit','-m','Build Kotoba Daily vocabulary PWA')
Invoke-CheckedCommand gh @('repo','create','CHUNCHEN1001/kotoba-daily','--public','--source=.','--remote=origin','--push')
Invoke-CheckedCommand gh @('api','--method','POST','repos/CHUNCHEN1001/kotoba-daily/pages','-f','source[branch]=main','-f','source[path]=/docs')
Write-Host 'https://chunchen1001.github.io/kotoba-daily/'
