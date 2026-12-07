param(
  [string]$ConfigDir = (Join-Path $env:USERPROFILE ".config\opencode")
)

$ErrorActionPreference = "Continue"

$Repo = "https://github.com/vamsikrishna726/opencode-go-allowance-meter.git"
$PluginName = "go-allowance-meter"
$Entry = "./plugins/$PluginName"

$PluginsDir = Join-Path $ConfigDir "plugins"
$Target = Join-Path $PluginsDir $PluginName
$ConfigPath = Join-Path $ConfigDir "opencode.json"
$JsoncPath = Join-Path $ConfigDir "opencode.jsonc"

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "git is required. Install Git, then run this installer again."
  exit 1
}

function Invoke-Git {
  & git @args 2>&1 | ForEach-Object { Write-Host $_ }
  if ($LASTEXITCODE -ne 0) {
    throw "git $($args -join ' ') failed with exit code $LASTEXITCODE."
  }
}

New-Item -ItemType Directory -Force -Path $PluginsDir | Out-Null

if (Test-Path (Join-Path $Target ".git")) {
  Write-Host "Updating $Target"
  Invoke-Git -C $Target pull --ff-only
} elseif (Test-Path $Target) {
  $Temp = Join-Path ([IO.Path]::GetTempPath()) ("opencode-plugin-" + [guid]::NewGuid().ToString("N"))
  Write-Host "Installing into existing $Target"
  Invoke-Git clone --depth 1 $Repo $Temp
  Get-ChildItem -Force $Temp | Copy-Item -Destination $Target -Recurse -Force
  Remove-Item $Temp -Recurse -Force
} else {
  Write-Host "Installing to $Target"
  Invoke-Git clone --depth 1 $Repo $Target
}

if (-not (Test-Path $ConfigPath) -and (Test-Path $JsoncPath)) {
  Write-Host ""
  Write-Host "Found $JsoncPath."
  Write-Host "Add `"$Entry`" to its plugins array manually, then run /reload in OpenCode."
  exit 0
}

if (Test-Path $ConfigPath) {
  $Raw = Get-Content $ConfigPath -Raw
  if ([string]::IsNullOrWhiteSpace($Raw)) {
    $Config = [pscustomobject]@{ '$schema' = 'https://opencode.ai/config.json' }
  } else {
    try {
      $Config = $Raw | ConvertFrom-Json
    } catch {
      Write-Host ""
      Write-Host "Could not parse $ConfigPath."
      Write-Host "Add `"$Entry`" to its plugins array manually, then run /reload in OpenCode."
      exit 1
    }
  }
} else {
  $Config = [pscustomobject]@{ '$schema' = 'https://opencode.ai/config.json' }
}

$Plugins = @()
if ($Config.PSObject.Properties.Name -contains "plugins") {
  $Plugins = @($Config.plugins)
}
$Already = $false
foreach ($Plugin in $Plugins) {
  if ($Plugin -is [string]) {
    if ($Plugin -eq $Entry -or $Plugin -match "opencode-go-allowance-meter") { $Already = $true }
  } elseif ($Plugin -and $Plugin.package -match "opencode-go-allowance-meter") {
    $Already = $true
  }
}
if (-not $Already) {
  $Plugins += $Entry
}
$Config | Add-Member -NotePropertyName "plugins" -NotePropertyValue $Plugins -Force

$Json = ($Config | ConvertTo-Json -Depth 100) + "`n"
[IO.File]::WriteAllText($ConfigPath, $Json, (New-Object System.Text.UTF8Encoding($false)))

Write-Host ""
Write-Host "Installed Go Allowance Meter."
Write-Host "OpenCode reloads plugins automatically; run /reload if it does not appear."
