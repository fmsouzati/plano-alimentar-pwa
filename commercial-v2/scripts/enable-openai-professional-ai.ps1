$ErrorActionPreference = "Stop"
$configPath = Join-Path (Get-Location) "wrangler.jsonc"
if (!(Test-Path $configPath)) { throw "Execute este script na pasta commercial-v2." }

$config = [System.IO.File]::ReadAllText($configPath)
$config = [regex]::Replace($config, '"AI_PROVIDER"\s*:\s*"[^"]+"', '"AI_PROVIDER": "openai"')
$config = [regex]::Replace($config, '"TRANSCRIPTION_PROVIDER"\s*:\s*"[^"]+"', '"TRANSCRIPTION_PROVIDER": "openai"')
$config = [regex]::Replace($config, '"OPENAI_MODEL"\s*:\s*"[^"]+"', '"OPENAI_MODEL": "gpt-6.2-sol"')
$config = [regex]::Replace($config, '"OPENAI_TRANSCRIBE_MODEL"\s*:\s*"[^"]+"', '"OPENAI_TRANSCRIBE_MODEL": "gpt-transcribe"')

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($configPath, $config, $utf8NoBom)

Write-Host "Providers atualizados para OpenAI sem alterar o database_id." -ForegroundColor Green
Write-Host "Agora configure OPENAI_API_KEY como secret no Wrangler e faça deploy." -ForegroundColor Yellow
