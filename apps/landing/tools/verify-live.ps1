#Requires -Version 5.1
<#
Verifies a DEPLOYED Tripper Ticket landing page against the release manifest (SHA256SUMS).
Windows PowerShell 5.1 compatible (also runs on PowerShell 7). ASCII-only source. Read-only: it only
downloads public pages. Nothing is written anywhere.

  powershell -ExecutionPolicy Bypass -File .\verify-live.ps1
  powershell -ExecutionPolicy Bypass -File .\verify-live.ps1 -Base https://tripperticket.com -Manifest .\SHA256SUMS

-Local skips the HTTPS and redirect checks (for a rehearsal against a local test server).
Exit code 0 only if every check passes. The printed result is the deployment evidence.
#>
[CmdletBinding()]
param(
  [string]$Base = 'https://tripperticket.com',
  [string]$Manifest = '',
  [switch]$Local
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
try {
  [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12
} catch {
  Write-Verbose 'TLS 1.2 setting not applicable on this runtime'
}

if ($Manifest -eq '') {
  $here = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
  $Manifest = Join-Path $here 'SHA256SUMS'
}
$Base = $Base.TrimEnd('/')
$hostName = ([System.Uri]$Base).Host
$script:Failures = 0

function Write-TvResult([bool]$Ok, [string]$Name, [string]$Detail) {
  $tag = if ($Ok) { 'PASS' } else { 'FAIL' }
  if (-not $Ok) { $script:Failures++ }
  $line = $tag + '  ' + $Name
  if ($Detail -ne '') { $line = $line + '  ' + $Detail }
  Write-Host $line
}

# One GET without following redirects. Never throws: network problems come back in .Error.
function Invoke-TvRequest([string]$Url) {
  $r = [pscustomobject]@{ Status = 0; Location = ''; Headers = @{}; Bytes = (New-Object byte[] 0); Error = '' }
  $resp = $null
  try {
    $req = [System.Net.HttpWebRequest][System.Net.WebRequest]::Create($Url)
    $req.AllowAutoRedirect = $false
    $req.Method = 'GET'
    $req.UserAgent = 'tripper-ticket-verify/1'
    $req.Timeout = 30000
    $req.Headers.Add('Cache-Control', 'no-cache')
    try {
      $resp = $req.GetResponse()
    } catch [System.Net.WebException] {
      $resp = $_.Exception.Response
      if ($null -eq $resp) { throw }
    }
    $ms = New-Object System.IO.MemoryStream
    $stream = $resp.GetResponseStream()
    $stream.CopyTo($ms)
    $stream.Dispose()
    $r.Bytes = $ms.ToArray()
    $r.Status = [int]$resp.StatusCode
    foreach ($k in $resp.Headers.AllKeys) { $r.Headers[$k.ToLowerInvariant()] = [string]$resp.Headers[$k] }
    if ($r.Headers.ContainsKey('location')) { $r.Location = $r.Headers['location'] }
  } catch {
    $r.Error = $_.Exception.Message
  } finally {
    if ($null -ne $resp) { $resp.Close() }
  }
  return $r
}

function Get-TvSha256([byte[]]$Bytes) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  return ([System.BitConverter]::ToString($sha.ComputeHash($Bytes)) -replace '-', '').ToLowerInvariant()
}

if (-not (Test-Path -LiteralPath $Manifest -PathType Leaf)) {
  Write-Host ('STOP: manifest not found: ' + $Manifest) -ForegroundColor Red
  exit 1
}

# 1. every public file is byte-identical to the released artifact
$entries = @()
foreach ($line in [System.IO.File]::ReadAllLines($Manifest)) {
  if ($line.Trim() -eq '') { continue }
  $idx = $line.IndexOf('  ')
  if ($idx -lt 64) { continue }
  $entries += [pscustomobject]@{ Hash = $line.Substring(0, $idx).ToLowerInvariant(); Path = $line.Substring($idx + 2) }
}
foreach ($e in $entries) {
  if ($e.Path -eq '.htaccess' -or $e.Path.StartsWith('api/') -or $e.Path.EndsWith('.zip')) { continue }
  if ($e.Path -eq 'index.html') { $url = '/' }
  elseif ($e.Path.EndsWith('/index.html')) { $url = '/' + $e.Path.Substring(0, $e.Path.Length - 'index.html'.Length) }
  else { $url = '/' + $e.Path }
  $res = Invoke-TvRequest ($Base + $url)
  if ($res.Error -ne '') { Write-TvResult $false ('file ' + $e.Path) $res.Error; continue }
  $actual = Get-TvSha256 $res.Bytes
  $ok = ($res.Status -eq 200 -and $actual -eq $e.Hash)
  $detail = ''
  if ($res.Status -ne 200) { $detail = 'HTTP ' + $res.Status } elseif ($actual -ne $e.Hash) { $detail = 'HASH MISMATCH' }
  Write-TvResult $ok ('file ' + $e.Path) $detail
}

# 2. real 404 with the custom page
$nf = Invoke-TvRequest ($Base + '/__tt-not-found__')
$nfBody = if ($nf.Error -eq '') { [System.Text.Encoding]::UTF8.GetString($nf.Bytes) } else { '' }
Write-TvResult ($nf.Status -eq 404 -and $nfBody.Contains('This page does not exist')) 'unknown URL returns a real 404 with the custom page' ('HTTP ' + $nf.Status + ' ' + $nf.Error)

# 3. security headers on the home page
$home1 = Invoke-TvRequest ($Base + '/')
if ($home1.Error -ne '') {
  Write-TvResult $false 'home page readable for header checks' $home1.Error
} else {
  $csp = [string]$home1.Headers['content-security-policy']
  Write-TvResult ($csp.Contains("default-src 'none'")) 'Content-Security-Policy present' ''
  Write-TvResult (([string]$home1.Headers['x-content-type-options']) -eq 'nosniff') 'X-Content-Type-Options: nosniff' ''
  if (-not $Local) {
    $hsts = [string]$home1.Headers['strict-transport-security']
    Write-TvResult ($hsts -match 'max-age=\d+') 'Strict-Transport-Security present' ''
  }
}

# 4. HTTPS and host canonicalisation (production only)
if (-not $Local) {
  Write-TvResult ($Base.StartsWith('https://')) 'base URL uses https (certificate validated by the TLS stack)' ''
  $expect = 'https://' + $hostName + '/'
  foreach ($url in @(('http://' + $hostName + '/'), ('https://www.' + $hostName + '/'), ('http://www.' + $hostName + '/'))) {
    $r = Invoke-TvRequest $url
    $ok = ($r.Status -eq 301 -and $r.Location -eq $expect)
    Write-TvResult $ok ($url + ' redirects 301 to ' + $expect) ([string]$r.Status + ' ' + $r.Location + ' ' + $r.Error)
  }
}

Write-Host ''
if ($script:Failures -eq 0) { Write-Host 'ALL CHECKS PASSED' } else { Write-Host ([string]$script:Failures + ' check(s) FAILED') }
exit $(if ($script:Failures -eq 0) { 0 } else { 1 })
