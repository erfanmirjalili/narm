#Requires -Version 5.1
<#
  One-time local database setup for the Narm project.

  What it does:
    1. Asks for the PostgreSQL password (masked while typing).
    2. Writes web/.env with a correctly URL-encoded connection string.
    3. Applies Prisma migrations to the local "narm" database.
    4. Runs the seed (one System Design course + two lessons).

  Usage (from the repository root):
    .\scripts\setup-db.ps1

  If PowerShell blocks the script:
    powershell -executionpolicy bypass -file .\scripts\setup-db.ps1

  The password is never printed and never committed (.env is gitignored).
#>

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$webDir = Join-Path $root "web"
$envFile = Join-Path $webDir ".env"

if (-not (Test-Path $webDir)) {
  throw "web/ not found next to the scripts folder. Run this from the repository checkout."
}

# --- read password without echoing it -------------------------------------
$secure = Read-Host -AsSecureString "PostgreSQL password for user 'postgres'"

$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
}
finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ([string]::IsNullOrWhiteSpace($plain)) {
  throw "Empty password. Nothing was changed."
}

# Encode so characters like @ : / # ? & % survive inside the URL.
$encoded = [uri]::EscapeDataString($plain)

$lines = @(
  "# Local development environment. This file is gitignored.",
  "DATABASE_URL=`"postgresql://postgres:$encoded@localhost:5432/narm?schema=public`"",
  "NEXT_PUBLIC_APP_URL=`"http://localhost:3000`""
)

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllLines($envFile, $lines, $utf8NoBom)
Write-Host "Wrote web/.env" -ForegroundColor Green

# --- apply schema and seed ------------------------------------------------
Push-Location $webDir
try {
  Write-Host "`nApplying migrations..." -ForegroundColor Cyan
  npx prisma migrate deploy
  if ($LASTEXITCODE -ne 0) {
    throw "prisma migrate deploy failed. Check that PostgreSQL is running and the password is correct."
  }

  Write-Host "`nSeeding content..." -ForegroundColor Cyan
  npm run db:seed
  if ($LASTEXITCODE -ne 0) {
    throw "Seed failed. See the output above."
  }
}
finally {
  Pop-Location
}

Write-Host "`nDone. Next:" -ForegroundColor Green
Write-Host "  cd web"
Write-Host "  npm run dev"
Write-Host "  open http://localhost:3000/api/health"
