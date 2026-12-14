# Packs a built bytebroom.exe into an MSIX for the Microsoft Store. Windows only.
#   cargo features: --no-default-features --features msstore
# The identity values come from Partner Center > Product management > Product identity.
# The package is not signed: Partner Center signs it after upload.
# The only restricted capability is runFullTrust. Do not add unvirtualizedResources:
# the Store denied it, and the msstore build does not need it.
# Keep this file ASCII (Windows PowerShell 5.1 reads BOM-less scripts as ANSI).
param(
  [Parameter(Mandatory = $true)][string]$IdentityName,
  [Parameter(Mandatory = $true)][string]$Publisher,
  [Parameter(Mandatory = $true)][string]$PublisherDisplayName,
  [Parameter(Mandatory = $true)][string]$Version,
  [string]$DisplayName = 'ByteBroom Disk Cleaner',
  [string]$ExePath = 'src-tauri\target\release\bytebroom.exe'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if ($Version -notmatch '^[1-9]\d*\.\d+\.\d+$') { throw "Version must be x.y.z (got $Version)." }
if ($Publisher -notmatch '^CN=') { throw "Publisher must start with CN= (got $Publisher)." }
$exe = Join-Path $root $ExePath
if (-not (Test-Path -LiteralPath $exe)) { throw "Exe not found: $exe" }
$makeappx = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin' -Recurse -Filter makeappx.exe |
  Where-Object { $_.FullName -match '\\x64\\' } | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $makeappx) { throw 'makeappx.exe not found (install the Windows SDK).' }

$work = Join-Path $root 'src-tauri\target\msix'
if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
New-Item -ItemType Directory -Path "$work\Assets" -Force | Out-Null
Copy-Item -LiteralPath $exe -Destination "$work\bytebroom.exe"
foreach ($i in 'StoreLogo', 'Square44x44Logo', 'Square71x71Logo', 'Square150x150Logo') {
  Copy-Item -LiteralPath "$root\src-tauri\icons\$i.png" -Destination "$work\Assets\$i.png"
}

$esc = { param($s) [Security.SecurityElement]::Escape($s) }
# MinVersion 18362 (Windows 10 1903): older versions redirect deletes under AppData
# to a private copy, so cleaning caches would free nothing there.
$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
         xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
         xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
         IgnorableNamespaces="uap rescap">
  <Identity Name="$(& $esc $IdentityName)" Publisher="$(& $esc $Publisher)" Version="$Version.0" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>$(& $esc $DisplayName)</DisplayName>
    <PublisherDisplayName>$(& $esc $PublisherDisplayName)</PublisherDisplayName>
    <Logo>Assets\StoreLogo.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.18362.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources>
    <Resource Language="en-US" />
    <Resource Language="tr-TR" />
    <Resource Language="de-DE" />
    <Resource Language="es-ES" />
    <Resource Language="fr-FR" />
  </Resources>
  <Applications>
    <Application Id="ByteBroom" Executable="bytebroom.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="$(& $esc $DisplayName)" Description="Find large files, junk and duplicates" BackgroundColor="transparent"
                          Square150x150Logo="Assets\Square150x150Logo.png" Square44x44Logo="Assets\Square44x44Logo.png">
        <uap:DefaultTile Square71x71Logo="Assets\Square71x71Logo.png" />
      </uap:VisualElements>
    </Application>
  </Applications>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
"@
[IO.File]::WriteAllText("$work\AppxManifest.xml", $manifest, (New-Object Text.UTF8Encoding($false)))

$out = Join-Path $root 'out'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$msix = Join-Path $out "ByteBroom-$Version-x64.msix"
& $makeappx.FullName pack /d $work /p $msix /o | Out-Host
if ($LASTEXITCODE -ne 0) { throw 'makeappx pack failed.' }
Write-Output "MSIX ready: $msix"
