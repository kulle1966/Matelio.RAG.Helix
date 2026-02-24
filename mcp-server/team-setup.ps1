# Quick Setup Script für neue Teammitglieder
# Führt alle Schritte automatisch aus

param(
    [string]$BackendUrl = "https://matelio-rag-dev.azurewebsites.net/api",
    [string]$RepoPath = "C:/DEV/Matelio.RAG.Helix"
)

Write-Host "🚀 Matelio RAG MCP Server - Team Setup" -ForegroundColor Cyan
Write-Host ""

# 1. Check Node.js
Write-Host "1️⃣ Checking Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "   ✅ Node.js $nodeVersion installed" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Node.js not found! Install from https://nodejs.org" -ForegroundColor Red
    exit 1
}

# 2. Check if in correct directory
Write-Host "2️⃣ Checking directory..." -ForegroundColor Yellow
if (!(Test-Path "package.json")) {
    Write-Host "   ❌ Not in mcp-server directory! Run from: $RepoPath\mcp-server" -ForegroundColor Red
    exit 1
}
Write-Host "   ✅ Correct directory" -ForegroundColor Green

# 3. Install dependencies
Write-Host "3️⃣ Installing dependencies..." -ForegroundColor Yellow
npm install --silent
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✅ Dependencies installed" -ForegroundColor Green
} else {
    Write-Host "   ❌ npm install failed" -ForegroundColor Red
    exit 1
}

# 4. Build
Write-Host "4️⃣ Building TypeScript..." -ForegroundColor Yellow
npm run build --silent
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✅ Build successful" -ForegroundColor Green
} else {
    Write-Host "   ❌ Build failed" -ForegroundColor Red
    exit 1
}

# 5. Create .env
Write-Host "5️⃣ Creating .env file..." -ForegroundColor Yellow
$envContent = @"
AZURE_FUNCTIONS_URL=$BackendUrl
REPO_PATH=$RepoPath
DEFAULT_TENANT_ID=default
"@
$envContent | Out-File -FilePath .env -Encoding utf8
Write-Host "   ✅ .env created" -ForegroundColor Green

# 6. Test server
Write-Host "6️⃣ Testing MCP server..." -ForegroundColor Yellow
$testProcess = Start-Process -FilePath "node" -ArgumentList "dist/index.js" -PassThru -RedirectStandardError "test-error.log" -RedirectStandardOutput "test-output.log" -NoNewWindow
Start-Sleep -Seconds 2

if ($testProcess.HasExited) {
    Write-Host "   ❌ Server failed to start! Check test-error.log" -ForegroundColor Red
    Get-Content "test-error.log"
    exit 1
} else {
    Stop-Process -Id $testProcess.Id -Force
    Write-Host "   ✅ Server starts successfully" -ForegroundColor Green
}

# 7. Claude Desktop config
Write-Host "7️⃣ Creating Claude Desktop config..." -ForegroundColor Yellow
$claudeConfigDir = "$env:APPDATA\Claude"
$claudeConfigFile = "$claudeConfigDir\claude_desktop_config.json"

if (!(Test-Path $claudeConfigDir)) {
    New-Item -ItemType Directory -Path $claudeConfigDir -Force | Out-Null
}

$claudeConfig = @{
    mcpServers = @{
        "matelio-rag" = @{
            command = "node"
            args = @("$RepoPath/mcp-server/dist/index.js")
            env = @{
                AZURE_FUNCTIONS_URL = $BackendUrl
                REPO_PATH = $RepoPath
            }
        }
    }
} | ConvertTo-Json -Depth 10

$claudeConfig | Out-File -FilePath $claudeConfigFile -Encoding utf8
Write-Host "   ✅ Claude Desktop config created at:" -ForegroundColor Green
Write-Host "      $claudeConfigFile" -ForegroundColor Gray

# 8. Summary
Write-Host ""
Write-Host "=" * 60 -ForegroundColor Cyan
Write-Host "✅ Setup Complete!" -ForegroundColor Green
Write-Host "=" * 60 -ForegroundColor Cyan
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Yellow
Write-Host "1. Download Claude Desktop: https://claude.ai/download" -ForegroundColor White
Write-Host "2. Install and create an account" -ForegroundColor White
Write-Host "3. Restart Claude Desktop" -ForegroundColor White
Write-Host "4. Test with: 'Zeig mir die Projekt-Struktur'" -ForegroundColor White
Write-Host ""
Write-Host "Configuration:" -ForegroundColor Yellow
Write-Host "- Backend: $BackendUrl" -ForegroundColor Gray
Write-Host "- Repository: $RepoPath" -ForegroundColor Gray
Write-Host "- Claude Config: $claudeConfigFile" -ForegroundColor Gray
Write-Host ""
Write-Host "Need help? Check TEAM_SETUP.md" -ForegroundColor Cyan
