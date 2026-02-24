# Test MCP Server

Write-Host "🧪 Testing Matelio RAG MCP Server..." -ForegroundColor Cyan
Write-Host ""

# 1. Check Node.js
Write-Host "1️⃣  Checking Node.js..." -ForegroundColor Yellow
$nodeVersion = node --version 2>$null
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✅ Node.js $nodeVersion installed" -ForegroundColor Green
} else {
    Write-Host "   ❌ Node.js not found! Install from https://nodejs.org" -ForegroundColor Red
    exit 1
}

# 2. Check if built
Write-Host "2️⃣  Checking if MCP server is built..." -ForegroundColor Yellow
if (Test-Path ".\dist\index.js") {
    Write-Host "   ✅ dist/index.js found" -ForegroundColor Green
} else {
    Write-Host "   ❌ dist/index.js not found! Run: npm run build" -ForegroundColor Red
    exit 1
}

# 3. Check .env
Write-Host "3️⃣  Checking configuration..." -ForegroundColor Yellow
if (Test-Path ".\.env") {
    Write-Host "   ✅ .env file found" -ForegroundColor Green
} else {
    Write-Host "   ⚠️  .env file not found, using defaults" -ForegroundColor Yellow
}

# 4. Test MCP Server start
Write-Host "4️⃣  Testing MCP server start..." -ForegroundColor Yellow
$process = Start-Process -FilePath "node" -ArgumentList "dist\index.js" -PassThru -NoNewWindow -RedirectStandardError "test-output.log" 2>$null
Start-Sleep -Seconds 2

if (!$process.HasExited) {
    Write-Host "   ✅ MCP server started successfully" -ForegroundColor Green
    $process.Kill()
    
    # Check logs
    if (Test-Path "test-output.log") {
        $logs = Get-Content "test-output.log" -Raw
        if ($logs -match "MCP Server running and ready") {
            Write-Host "   ✅ Server initialized correctly" -ForegroundColor Green
        } else {
            Write-Host "   ⚠️  Check logs for issues" -ForegroundColor Yellow
        }
        Remove-Item "test-output.log" -ErrorAction SilentlyContinue
    }
} else {
    Write-Host "   ❌ MCP server failed to start" -ForegroundColor Red
    if (Test-Path "test-output.log") {
        Write-Host ""
        Write-Host "Error log:" -ForegroundColor Red
        Get-Content "test-output.log"
        Remove-Item "test-output.log" -ErrorAction SilentlyContinue
    }
    exit 1
}

# 5. Check Azure Functions
Write-Host "5️⃣  Checking Azure Functions..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:7071/api" -TimeoutSec 2 -ErrorAction Stop 2>$null
    Write-Host "   ✅ Azure Functions running on port 7071" -ForegroundColor Green
} catch {
    Write-Host "   ⚠️  Azure Functions not running. Start with: func start --port 7071" -ForegroundColor Yellow
}

# 6. Check Repository
Write-Host "6️⃣  Checking repository access..." -ForegroundColor Yellow
$repoPath = "c:\DEV\Matelio.RAG.Helix"
if (Test-Path $repoPath) {
    Write-Host "   ✅ Repository found at $repoPath" -ForegroundColor Green
    
    # Check for DOCUMENT_INTELLIGENCE_SETUP.md
    if (Test-Path "$repoPath\DOCUMENT_INTELLIGENCE_SETUP.md") {
        Write-Host "   ✅ DOCUMENT_INTELLIGENCE_SETUP.md found" -ForegroundColor Green
    } else {
        Write-Host "   ⚠️  DOCUMENT_INTELLIGENCE_SETUP.md not found" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ⚠️  Repository not found. Update REPO_PATH in .env" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host "✅ MCP Server is ready!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Configure Claude Desktop (see CLAUDE_DESKTOP_SETUP.md)"
Write-Host "2. Start Azure Functions: func start --port 7071"
Write-Host "3. Restart Claude Desktop"
Write-Host ""
Write-Host "Test in Claude Desktop:"
Write-Host '  "Zeig mir die Projekt-Struktur"' -ForegroundColor Yellow
Write-Host '  "Lies die Datei DOCUMENT_INTELLIGENCE_SETUP.md"' -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
