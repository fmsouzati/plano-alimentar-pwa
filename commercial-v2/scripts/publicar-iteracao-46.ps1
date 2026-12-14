# Publicar iteracao 46 (0.43.0) - privacidade e LGPD do Duke Personal
# Serve tambem se a iteracao 45 ainda nao foi publicada: aplica as migrations 0015 e 0016 e publica as duas.
# Como rodar (PowerShell, dentro da pasta commercial-v2):
#   powershell -ExecutionPolicy Bypass -File .\scripts\publicar-iteracao-46.ps1

$ErrorActionPreference = "Stop"
$App = Join-Path $env:USERPROFILE "Desktop\plano-alimentar-pwa\commercial-v2"
$Url = "https://athlete-platform-v2-staging.matos-felipe-a78.workers.dev"
Set-Location $App

function Passo($texto) { Write-Host ""; Write-Host "==> $texto" -ForegroundColor Cyan }
function Conferir($nome) { if ($LASTEXITCODE -ne 0) { Write-Host "PAROU: $nome falhou. Copie a mensagem acima e mande para o Claude." -ForegroundColor Red; exit 1 } }

Passo "0/9 Conferindo a versao do Node (o Wrangler exige 22.19 ou mais nova)"
$nodeTxt = (node --version) -replace "^v",""
$nv = [version]($nodeTxt -replace "[^0-9.].*$","")
if ($nv -lt [version]"22.19.0") {
  Write-Host "Seu Node e $nodeTxt. Atualize para a versao LTS em https://nodejs.org (botao LTS), feche e abra o PowerShell, e rode este script de novo." -ForegroundColor Red
  exit 1
}
Write-Host "OK - Node $nodeTxt"

Passo "1/9 Parando o node (se estiver rodando)"
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

Passo "2/9 Conferindo se os arquivos das iteracoes 45 e 46 estao na pasta"
$faltando = @("worker\security.ts","migrations\0015_security.sql","public\_headers","scripts\security-check.mjs","src\lib\password.ts","docs\COMPLIANCE-STATUS.md","worker\privacy.ts","migrations\0016_privacy.sql","src\lib\legal.tsx","src\pages\PrivacyPages.tsx") | Where-Object { -not (Test-Path $_) }
if ($faltando) { Write-Host "Faltam arquivos: $($faltando -join ', ')" -ForegroundColor Red; exit 1 }
$versao = (Get-Content package.json -Raw | ConvertFrom-Json).version
if ($versao -ne "0.43.0") { Write-Host "package.json esta na versao $versao (esperado 0.43.0)" -ForegroundColor Red; exit 1 }
Write-Host "OK - versao $versao"

Passo "3/9 Conferindo que nenhum segredo vai para o Git"
$rastreados = git ls-files -- .dev.vars .env
if ($rastreados) { Write-Host "ATENCAO: $rastreados esta no Git. Rode: git rm --cached .dev.vars  e troque as chaves no painel." -ForegroundColor Red; exit 1 }
$achados = git grep -nE "sk-[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{10,}|BOOTSTRAP_ADMIN_SECRET=[^t ]" -- . ":(exclude).dev.vars.example"
if ($achados) { Write-Host "ATENCAO: parece haver chave no codigo:" -ForegroundColor Red; $achados; exit 1 }
Write-Host "OK - nenhum segredo no Git"

Passo "4/9 Instalando bibliotecas (versoes fixas, atualizadas)"
npm.cmd install --no-fund; Conferir "npm install"

Passo "5/9 Auditoria das bibliotecas"
npm.cmd audit --audit-level=high; Conferir "npm audit"

Passo "6/9 Typecheck e build"
npm.cmd run typecheck; Conferir "typecheck"
npm.cmd run build; Conferir "build"

Passo "7/9 Migrations pendentes (0015 e/ou 0016) no banco (staging) e deploy"
npx.cmd wrangler d1 migrations apply athlete-platform-v2-staging --remote; Conferir "migration"
npx.cmd wrangler deploy; Conferir "deploy"

Passo "8/9 Teste de seguranca no site publicado (cria e apaga contas de teste)"
Start-Sleep -Seconds 8
node scripts\security-check.mjs $Url; Conferir "teste de seguranca"

Passo "9/9 Commit e push"
Set-Location (Join-Path $App "..")
git add -A commercial-v2
git commit -m "v0.43.0 - iteracoes 45 e 46: seguranca tecnica e privacidade LGPD (aceite dos termos, autorizacao de dados de saude, baixar e excluir dados)"; Conferir "commit"
git push; Conferir "push"

Write-Host ""
Write-Host "Pronto! Versao 0.43.0 publicada em $Url" -ForegroundColor Green
Write-Host "Ao entrar no app, voce (e cada usuario) vai ver uma vez a tela de aceite dos Termos." -ForegroundColor Yellow
