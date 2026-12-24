# Builds the Microsoft Store package (MSIX) of Alfred Cliente from the Flutter
# release folder of the Windows build.
#
#   build-msix.ps1 -Source .\rustdesk -Arch x86_64 -Version 1.5.5 -Out .\SignOutput\Alfred-Cliente-1.5.5-x86_64.msix
#
# Identity values (from Partner Center > Product identity) come from the environment:
#   MSIX_IDENTITY_NAME, MSIX_PUBLISHER, MSIX_PUBLISHER_DISPLAY_NAME, MSIX_DISPLAY_NAME (optional)
# Without them a placeholder identity is used: the package then only works for testing,
# Partner Center rejects it.
#
# The package is not signed: the Store signs it after certification.
param(
  [Parameter(Mandatory)] [string] $Source,
  [Parameter(Mandatory)] [ValidateSet('x86_64', 'aarch64')] [string] $Arch,
  [Parameter(Mandatory)] [string] $Version,
  [Parameter(Mandatory)] [string] $Out
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

function Get-Setting([string] $name, [string] $fallback) {
  $v = [Environment]::GetEnvironmentVariable($name)
  if ([string]::IsNullOrWhiteSpace($v)) {
    Write-Output "::warning::$name is not set: the package uses a placeholder value and cannot be submitted to the Store."
    return $fallback
  }
  return $v.Trim()
}
$identity = Get-Setting 'MSIX_IDENTITY_NAME' 'AlfredCliente.Test'
$publisher = Get-Setting 'MSIX_PUBLISHER' 'CN=00000000-0000-0000-0000-000000000000'
$publisherName = Get-Setting 'MSIX_PUBLISHER_DISPLAY_NAME' 'Bric Studio'
$displayName = [Environment]::GetEnvironmentVariable('MSIX_DISPLAY_NAME')
if ([string]::IsNullOrWhiteSpace($displayName)) { $displayName = 'Alfred Cliente' }

# The Store wants four numbers with the last one at 0 (it is reserved for the Store),
# and each new package higher than the last: MSIX_VERSION (a.b.c) overrides the app version.
$override = [Environment]::GetEnvironmentVariable('MSIX_VERSION')
if (-not [string]::IsNullOrWhiteSpace($override)) { $Version = $override.Trim() }
$parts = @($Version.Split('-')[0].Split('.') | ForEach-Object { [int]$_ })
while ($parts.Count -lt 3) { $parts += 0 }
$msixVersion = '{0}.{1}.{2}.0' -f $parts[0], $parts[1], $parts[2]
$msixArch = if ($Arch -eq 'aarch64') { 'arm64' } else { 'x64' }

$stage = Join-Path ([IO.Path]::GetTempPath()) "alfred-msix-$Arch"
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
Copy-Item -Recurse $Source $stage
# Drivers cannot be installed from a Store package, and the receive-only variant
# installs nothing: leave out the virtual display and printer drivers.
foreach ($d in 'usbmmidd_v2', 'drivers') {
  $p = Join-Path $stage $d
  if (Test-Path $p) { Remove-Item -Recurse -Force $p }
}
Move-Item (Join-Path $stage 'rustdesk.exe') (Join-Path $stage 'Alfred-Cliente.exe')
Copy-Item -Recurse (Join-Path $here 'Assets') (Join-Path $stage 'Assets')

function Escape-Xml([string] $s) { [Security.SecurityElement]::Escape($s) }
$manifest = Get-Content -Raw (Join-Path $here 'AppxManifest.xml')
$manifest = $manifest.Replace('@IDENTITY_NAME@', (Escape-Xml $identity)).
  Replace('@PUBLISHER@', (Escape-Xml $publisher)).
  Replace('@PUBLISHER_DISPLAY_NAME@', (Escape-Xml $publisherName)).
  Replace('@DISPLAY_NAME@', (Escape-Xml $displayName)).
  Replace('@VERSION@', $msixVersion).
  Replace('@ARCH@', $msixArch)
[IO.File]::WriteAllText((Join-Path $stage 'AppxManifest.xml'), $manifest, (New-Object Text.UTF8Encoding $false))

$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" |
  Sort-Object { [version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
if (-not $makeappx) { throw 'makeappx.exe not found (Windows SDK)' }
New-Item -ItemType Directory -Force (Split-Path -Parent $Out) | Out-Null
& $makeappx.FullName pack /o /d $stage /p $Out
if ($LASTEXITCODE -ne 0) { throw "makeappx failed with exit code $LASTEXITCODE" }
Write-Output "Built $Out (identity $identity, version $msixVersion, $msixArch)"
