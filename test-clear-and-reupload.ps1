# Test Script: Clear Index and Re-upload Document
# This script will:
# 1. Check current index status
# 2. Clear the index
# 3. Verify index is empty
# 4. Re-upload document with cleaned text

$baseUrl = "http://localhost:7071/api"

Write-Host "`n=== Step 1: Check Current Index Status ===" -ForegroundColor Cyan
try {
    $status = Invoke-RestMethod -Uri "$baseUrl/documents/status" -Method Get
    Write-Host "Current documents in index: $($status.totalDocuments)" -ForegroundColor Yellow
    Write-Host "Unique files: $($status.uniqueFiles.Count)" -ForegroundColor Yellow
    if ($status.uniqueFiles.Count -gt 0) {
        Write-Host "Files in index:" -ForegroundColor Yellow
        $status.uniqueFiles | ForEach-Object { Write-Host "  - $_" }
    }
} catch {
    Write-Host "Error getting status: $_" -ForegroundColor Red
    exit 1
}

Write-Host "`n=== Step 2: Clear Index ===" -ForegroundColor Cyan
try {
    $clearResult = Invoke-RestMethod -Uri "$baseUrl/documents/clear" -Method Delete
    Write-Host "Clear result: $($clearResult.message)" -ForegroundColor Green
} catch {
    Write-Host "Error clearing index: $_" -ForegroundColor Red
    exit 1
}

# Wait a moment for deletion to propagate
Start-Sleep -Seconds 3

Write-Host "`n=== Step 3: Verify Index is Empty ===" -ForegroundColor Cyan
try {
    $status = Invoke-RestMethod -Uri "$baseUrl/documents/status" -Method Get
    Write-Host "Documents in index after clear: $($status.totalDocuments)" -ForegroundColor Yellow
    if ($status.totalDocuments -eq 0) {
        Write-Host "[OK] Index successfully cleared!" -ForegroundColor Green
    } else {
        Write-Host "[WARNING] Index still has $($status.totalDocuments) documents" -ForegroundColor Yellow
    }
} catch {
    Write-Host "Error verifying clear: $_" -ForegroundColor Red
    exit 1
}

Write-Host "`n=== Ready for Document Upload ===" -ForegroundColor Cyan
Write-Host "Now upload your PDF document through the web interface at:" -ForegroundColor White
Write-Host "http://localhost:7071/api/index" -ForegroundColor Cyan
Write-Host "`nAfter uploading, test with a query like:" -ForegroundColor White
Write-Host '  Invoke-RestMethod -Uri "$baseUrl/chat" -Method Post -ContentType "application/json" -Body (ConvertTo-Json @{query="Was ist MatelioGreenComply?"})' -ForegroundColor Gray
