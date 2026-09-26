<#
  Phase 0 local closeout evidence (read-only). Run from anywhere:
    powershell -ExecutionPolicy Bypass -File D:\tripper-ticket-platform\scripts\verify-phase0.ps1
  Prints PASS/FAIL per check and exits 1 on any failure. Changes nothing.
#>
param(
  [string]$Repo = "D:\tripper-ticket-platform",
  [string]$LogoSource = "C:\Users\Administrator\Documents\Codex\2026-09-22\lg\outputs\Tripper-Ticket-Logo-D1",
  [string]$ExpectedPhase0Commit = ""   # optional: SHA of the approved closeout commit
)
$ErrorActionPreference = "Stop"
$fail = 0
function Check([bool]$ok, [string]$label) {
  if ($ok) { Write-Host "PASS  $label" } else { Write-Host "FAIL  $label" -ForegroundColor Red; $script:fail++ }
}
$logos = @("tripper-ticket_stacked_fullcolor.svg", "tripper-ticket_bilingual_on-blue.svg")

Check (Test-Path "$Repo\.git") "1 canonical repository exists at $Repo"
Set-Location $Repo
$head = (git rev-parse HEAD).Trim()
Write-Host "      HEAD = $head   branch = $((git rev-parse --abbrev-ref HEAD).Trim())"
if ($ExpectedPhase0Commit) {
  git merge-base --is-ancestor $ExpectedPhase0Commit HEAD
  Check ($LASTEXITCODE -eq 0) "2 approved Phase-0 commit $ExpectedPhase0Commit is in HEAD history"
}
Check (Test-Path "proofs\phase0\run.sh") "2 Phase-0 patch series present (proofs/phase0 exists)"
Check ((Select-String -Path "docs\decisions\DECISION-LOG.md" -Pattern "Owner decisions \(answered by the owner on 2026-09-26\)" -Quiet)) "8 owner decisions recorded in DECISION-LOG"

$attr = git check-attr binary text -- "brand/logo/$($logos[0])"
Check (($attr -match "binary: set") -and ($attr -match "text: unset")) "5 .gitattributes treats brand/logo/** as binary"

$manifest = @{}
if (Test-Path "brand\MANIFEST.sha256") {
  Get-Content "brand\MANIFEST.sha256" | ForEach-Object {
    if ($_ -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') { $manifest[(Split-Path $Matches[2].Trim() -Leaf)] = $Matches[1].ToLower() } }
}
Check ($manifest.Count -ge 2) "6 brand/MANIFEST.sha256 exists with at least the two logo entries"

foreach ($f in $logos) {
  $src = Join-Path $LogoSource $f; $wt = "brand\logo\$f"
  Check (Test-Path $src) "4 original present: $f"
  Check (Test-Path $wt) "4 repo copy present: $wt"
  if ((Test-Path $src) -and (Test-Path $wt)) {
    $hSrc = (Get-FileHash $src -Algorithm SHA256).Hash.ToLower()
    $hWt  = (Get-FileHash $wt  -Algorithm SHA256).Hash.ToLower()
    $blobSrc = (git hash-object --no-filters $src).Trim()
    $blobHead = (git rev-parse "HEAD:brand/logo/$f" 2>$null)
    Check ($hSrc -eq $hWt) "4 working copy byte-identical to original: $f"
    Check ($blobSrc -eq "$blobHead".Trim()) "4 committed blob byte-identical to original: $f"
    Check ($manifest[$f] -eq $hSrc) "6 manifest hash matches original: $f"
  }
}
$dirty = git status --porcelain
Check ([string]::IsNullOrWhiteSpace(($dirty -join ""))) "7 working tree is clean"
if ($dirty) { $dirty | ForEach-Object { Write-Host "      $_" } }
$remote = (git remote -v) -join " "
Write-Host "      remotes: $remote"
if ($fail -gt 0) { Write-Host "RESULT: BLOCK ($fail failed)" -ForegroundColor Red; exit 1 }
Write-Host "RESULT: local Phase-0 evidence PASS (items 3 and 9 are proven by review records)"
