<#
  Creates an encrypted clinic backup through the supported path: the Admin API (POST /api/backups, permission backup.manage).
  The admin user name, password and backup passphrase are asked for here, kept only in memory and never written to disk.
  Called by scripts\backup-clinic.bat. The application must be running (scripts\start-clinic.bat).
#>
param([string]$BaseUrl = 'http://127.0.0.1:4173')
$ErrorActionPreference = 'Stop'

function Show-ManualSteps {
  Write-Host ''
  Write-Host 'Manual steps (same result, through the screen):'
  Write-Host "  1. Start the clinic with scripts\start-clinic.bat"
  Write-Host '  2. Sign in as an Administrator.'
  Write-Host '  3. Open Settings > Backup, choose Create backup, type a passphrase (12 characters or more).'
  Write-Host '  4. See docs\backup-restore-guide.md. Keep the passphrase and the key copy safe: without them a backup cannot be restored.'
}

function ConvertTo-PlainText([System.Security.SecureString]$secure) {
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

try {
  try { Invoke-RestMethod -Uri "$BaseUrl/api/health" -TimeoutSec 5 | Out-Null }
  catch {
    Write-Host "[ERROR] The clinic is not running at $BaseUrl. Start it with scripts\start-clinic.bat and run this script again."
    Show-ManualSteps
    try { Start-Process "$BaseUrl/" } catch { }
    exit 1
  }

  $userName = Read-Host 'Administrator user name'
  $password = ConvertTo-PlainText (Read-Host 'Administrator password' -AsSecureString)
  $passphrase = ConvertTo-PlainText (Read-Host 'Backup passphrase (12 characters or more)' -AsSecureString)
  if ($passphrase.Length -lt 12) { Write-Host '[ERROR] The passphrase must have at least 12 characters.'; exit 1 }

  $loginBody = @{ username = $userName; password = $password } | ConvertTo-Json
  $login = Invoke-RestMethod -Uri "$BaseUrl/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $loginBody -SessionVariable session
  $headers = @{ 'X-CSRF-Token' = $login.data.csrfToken }
  $backupBody = @{ passphrase = $passphrase } | ConvertTo-Json
  $created = Invoke-RestMethod -Uri "$BaseUrl/api/v1/backups" -Method Post -ContentType 'application/json' -Headers $headers -Body $backupBody -WebSession $session
  try { Invoke-RestMethod -Uri "$BaseUrl/api/v1/auth/logout" -Method Post -ContentType 'application/json' -Body '{}' -Headers $headers -WebSession $session | Out-Null } catch { }

  Write-Host ''
  Write-Host 'Backup created (encrypted):'
  $created.data | Format-List | Out-String | Write-Host
  Write-Host 'Verify it in the application: Settings > Backup > Verify. Copy it to a second drive.'
  exit 0
}
catch {
  Write-Host "[ERROR] The backup was not created: $($_.Exception.Message)"
  Write-Host 'Check the user name, password (Administrator role required) and passphrase.'
  Show-ManualSteps
  exit 1
}
finally {
  $password = $null; $passphrase = $null; $loginBody = $null; $backupBody = $null
}
