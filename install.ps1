<#
.SYNOPSIS
    Installs discord-rice on Windows: the theme and the plugins, for Vencord, Vesktop, BetterDiscord and,
    on Discord Phoenix, Sunbird.

.DESCRIPTION
    Run it from a copy of the repo, or straight from GitHub:

        irm https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.ps1 | iex

    It first asks which Discord to set up (Sunbird, Vencord, BetterDiscord) and then shows what it can install
    for that one, the theme and each plugin, to tick with the arrow keys and Space. Nothing is downloaded or
    changed before that. What isn't picked is left as it is, never removed. A window that can't do arrow keys
    gets one list to pick from by number. With -ThemeOnly, -Plugins or -Phoenix nothing is asked.

    What it does with what you picked:
      1. Copies the theme into the themes folder of every mod it finds (Vencord, Vesktop, BetterDiscord).
      2. BetterDiscord: also copies its plugins (the settings window, folder looks, the code block button
         and the updater). They are single files, so there is nothing more to it.
      3. The Vencord plugins: Vencord only takes extra plugins when it is built
         from its source, so this finds your source build or downloads one (git clone), copies the plugin
         folders into it, builds it, and points Discord at the build with Vencord's own installer.
         That needs Git and Node.js. If one is missing, the script offers to install it with winget, the
         installer that comes with Windows, and does so only if you say yes.
         Orion, in the same menu, is somebody else's plugin (see -Orion).
      4. Discord Phoenix, if Sunbird is there (it comes before step 3): copies the Phoenix theme with its
         wallpaper and fonts, and the rice plugin, into Sunbird's folders. The wallpaper is drawn by
         Sunbird's own shader-background plugin; if that is missing, it can be downloaded from
         Sunbird's plugin registry, checked against the checksum listed there. Sunbird itself asks you
         before that plugin may run. This script does not install Sunbird.
         Also in the menu: discord-quests (github.com/Plyxen/discord-quests), a quest board for Sunbird. Its
         newest release is downloaded from GitHub and checked against the checksum GitHub lists. Its
         automation stays off unless you tick it: Auto-accept, Auto-complete and Auto-claim are three lines, set
         the way you tick them (see -QuestAutomation).
         hide-channel, also in the menu, is a small plugin of this project that hides single channels.
         Automatic updates: adds this project's list to Sunbird's plugin repositories, so Sunbird gets newer
         versions of these plugins when Discord starts. The theme file it can't update.

    Run it again whenever you like: it replaces what it installed and leaves everything else alone. A
    theme file you edited yourself is kept next to the new one as .bak.

.PARAMETER ThemeOnly
    The theme only, without asking about the plugins. BetterDiscord still gets the updater plugin, so the
    theme keeps itself up to date.

.PARAMETER Plugins
    Everything, step 3 included, without the menu.

.PARAMETER InstallTools
    With the plugins, install Git and Node.js with winget without asking, if they are missing.

.PARAMETER Orion
    With the plugins, also add Orion (github.com/nyxxbit/discord-quest-completer) without asking, or update
    it if this script added it before. Orion completes Discord Quests without playing them. It is not part
    of discord-rice: its newest code is downloaded from its own repo into the same Vencord build, and its
    README warns that Discord has been restricting accounts for quest automation since April 2026.

.PARAMETER QuestAutomation
    On Discord Phoenix, turn on discord-quests' Auto-accept, Auto-complete and Auto-claim without asking. They
    take Orb quests and complete them without you playing or watching, by telling Discord that you did.
    Discord has been restricting accounts for quest automation since April 2026. Discord has to be closed for
    this, because Sunbird writes the same settings file while it runs.

.PARAMETER VencordDir
    Where the Vencord source is, or where to download it to. Default: the build Discord already uses if
    there is one, otherwise a "Vencord" folder in your user folder.

.PARAMETER NoInject
    Build Vencord with the plugins, but don't point Discord at the build.

.PARAMETER Phoenix
    Only Discord Phoenix: step 4 and nothing else, without the menu, and without quest automation. With -Uninstall,
    removes only what is in Sunbird's folders.

.PARAMETER Uninstall
    Remove what this script installed: the theme files, the BetterDiscord plugins, the files in Sunbird's
    folders, and the Vencord plugin folders (Vencord is rebuilt without them). Vencord, BetterDiscord,
    Sunbird and its shader-background plugin stay.

.EXAMPLE
    .\install.ps1 -Plugins

.EXAMPLE
    & ([scriptblock]::Create((irm https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.ps1))) -ThemeOnly
#>
[CmdletBinding()]
param(
    [switch]$ThemeOnly,
    [switch]$Plugins,
    [switch]$InstallTools,
    [switch]$Orion,
    [switch]$QuestAutomation,
    [string]$VencordDir,
    [switch]$NoInject,
    [switch]$Phoenix,
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue' # the download bar makes Windows PowerShell crawl

$Repo = 'Plyxen/discord-rice'
$ThemeFile = 'discord-rice.theme.css'
$BdUpdater = 'DiscordRiceUpdater.plugin.js' # the one BetterDiscord plugin that also goes in with -ThemeOnly
$VencordRepo = 'https://github.com/Vendicated/Vencord'
$TempDir = $null
$BuiltDir = $null # the Vencord folder, once the plugins are in and built
$OrionRepo = 'https://github.com/nyxxbit/discord-quest-completer'
$OrionFolder = 'discord-quest-completer' # the folder name Orion's own guide uses
$OrionState = $null # 'added' or 'updated' when this run brought Orion in, 'present' when it was there already
$OrionDir = $null
$OrionBefore = $null # the commit Orion was at before this run updated it
$PhoenixPlugin = 'discord-rice.js'
$HidePlugin = 'hide-channel.js'
$PhoenixWallpaper = 'discord-rice-wallpaper.jpg'
$ShaderPlugin = 'shader-background' # Sunbird's own plugin that draws a theme's wallpaper
$SunbirdRegistry = 'https://plugins.sunbird.tools'
$QuestsRepo = 'Plyxen/discord-quests' # the quest board for Sunbird
$QuestsPlugin = 'discord-quests'
# discord-quests' automation: the key in the menu, and the switch in the plugin's settings
$QuestSwitches = [ordered]@{
    'phoenix:autoaccept'   = 'auto_accept'
    'phoenix:autocomplete' = 'auto_complete'
    'phoenix:autoclaim'    = 'auto_claim'
}
# The list of plugins Sunbird can update from, and which of them it is asked to
$PluginIndex = "https://raw.githubusercontent.com/$Repo/main/phoenix/sunbird-plugins.json"

# The plugins as the list shows them, by their file (BetterDiscord) or folder (Vencord) in the repo. A new
# plugin has to be added here and in install.sh.
$BdPlugins = [ordered]@{
    'DiscordRice'        = 'DiscordRice: the settings window'
    'FolderPictures'     = 'FolderPictures: folder looks'
    'CodeBlockButton'    = 'CodeBlockButton: a code block button in the chat bar'
    'DiscordRiceUpdater' = 'DiscordRiceUpdater: keeps the theme and the plugins up to date'
}
$VencordPlugins = [ordered]@{
    'discordRice'         = 'DiscordRice: the settings window'
    'folderPictures'      = 'FolderPictures: folder looks'
    'codeBlockButton'     = 'CodeBlockButton: a code block button in the chat bar'
    'riceUpdater.desktop' = 'RiceUpdater: keeps the theme and the plugins up to date'
}
$RiskyPicks = @('orion') + $QuestSwitches.Keys # never ticked without being asked for one by one
$Picks = @() # the keys of what is to be installed, from Get-Items
$Chosen = $false # true when they were picked in the menu, so nothing needs asking again

function Step([string]$Text) { Write-Host "`n> $Text" -ForegroundColor Cyan }
function Info([string]$Text) { Write-Host "  $Text" }
function Warn([string]$Text) { Write-Host "  ! $Text" -ForegroundColor Yellow }
# The program file behind a command name (git.exe, npx.cmd), or nothing. Only real programs count: npm also
# ships .ps1 wrappers (npx.ps1, pnpm.ps1) that re-read the command line as it was typed, which goes wrong
# when a script calls them.
function Find-Tool([string]$Command) {
    $found = Get-Command $Command -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($found) { return $found.Source }
    return $null
}
function Have([string]$Command) { [bool](Find-Tool $Command) }

# Asks a yes/no question. $Default is the answer to just pressing Enter. Without a keyboard to ask (a
# script, a scheduled run) the answer is $Unattended, which is no unless said otherwise.
function Ask([string]$Question, [bool]$Default = $false, [bool]$Unattended = $false) {
    $hint = '[y/N]'
    if ($Default) { $hint = '[Y/n]' }
    try { $answer = Read-Host "$Question $hint" } catch { return $Unattended }
    if ([string]::IsNullOrWhiteSpace($answer)) { return $Default }
    return $answer.Trim() -match '^(y|yes)$'
}

# What the plugins need besides Vencord: the command to look for, the name to show, its winget id.
$Tools = @(
    [pscustomobject]@{ Command = 'git'; Name = 'Git'; Id = 'Git.Git'; Link = 'https://git-scm.com' },
    [pscustomobject]@{ Command = 'node'; Name = 'Node.js'; Id = 'OpenJS.NodeJS.LTS'; Link = 'https://nodejs.org' }
)

# A program installed a moment ago is on the PATH Windows keeps, but not yet on this window's copy of it.
function Update-Path {
    $fresh = @([Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User')) -join ';'
    $known = $env:Path -split ';'
    $added = $fresh -split ';' | Where-Object { $_ -and ($known -notcontains $_) }
    if ($added) { $env:Path = ($env:Path.TrimEnd(';') + ';' + ($added -join ';')) }
}

# Installs the given tools with winget, after asking. True if it went and tried.
function Install-Tools($Wanted) {
    $names = ($Wanted | ForEach-Object { $_.Name }) -join ' and '
    if (-not (Have winget)) { return $false }
    if (-not $InstallTools) {
        Info "The plugins need $names, which this PC doesn't have yet (or has too old)."
        Info 'It can be installed now with winget, the installer that comes with Windows. Windows will ask'
        Info 'for your permission while it does.'
        if (-not (Ask "  Install $names now?" $true $false)) { return $false }
    }
    foreach ($tool in $Wanted) {
        Info "Installing $($tool.Name) ..."
        & (Find-Tool winget) install --id $tool.Id --exact --source winget --silent | Out-Host
        if ($LASTEXITCODE -ne 0) { Warn "winget did not finish installing $($tool.Name) (exit code $LASTEXITCODE)." }
    }
    Update-Path
    return $true
}

# Runs a program in a folder and stops the script if it fails.
function Invoke-Tool([string]$Dir, [string]$Exe, [string[]]$Arguments) {
    $program = Find-Tool $Exe
    if (-not $program) { throw "$Exe was not found." }
    Push-Location $Dir
    try {
        & $program @Arguments
        if ($LASTEXITCODE -ne 0) { throw "$Exe $($Arguments -join ' ') failed (exit code $LASTEXITCODE)." }
    } finally {
        Pop-Location
    }
}

# The discord-rice files: the folder this script is in, or a fresh download of the repo.
function Get-Source {
    if ($PSScriptRoot -and (Test-Path (Join-Path $PSScriptRoot $ThemeFile))) { return $PSScriptRoot }
    Info "Downloading github.com/$Repo ..."
    $script:TempDir = Join-Path ([IO.Path]::GetTempPath()) ('discord-rice-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path $script:TempDir | Out-Null
    $zip = Join-Path $script:TempDir 'main.zip'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$Repo/archive/refs/heads/main.zip" -OutFile $zip
    Expand-Archive -Path $zip -DestinationPath $script:TempDir
    return (Join-Path $script:TempDir 'discord-rice-main')
}

# The mods that are installed, by their data folder.
function Get-Mods {
    foreach ($mod in @(@('Vencord', 'Vencord'), @('Vesktop', 'vesktop'), @('BetterDiscord', 'BetterDiscord'))) {
        $dir = Join-Path $env:APPDATA $mod[1]
        if (Test-Path $dir) { [pscustomobject]@{ Name = $mod[0]; Dir = $dir } }
    }
}

function Test-VencordSource([string]$Dir) {
    return [bool]$Dir -and (Test-Path (Join-Path $Dir 'scripts\build\build.mjs')) -and (Test-Path (Join-Path $Dir 'package.json'))
}

# Discord is pointed at Vencord by a tiny file that says require("...\dist\patcher.js"). Returns that path.
function Get-PatcherTarget([string]$File) {
    if (-not $File -or -not (Test-Path $File) -or (Get-Item $File).Length -gt 4096) { return $null }
    $text = [IO.File]::ReadAllText($File)
    if ($text -match 'require\("([^"]+?patcher\.js)"\)') { return ($Matches[1] -replace '\\\\', '\' -replace '/', '\') }
    return $null
}

function Get-DiscordFolders {
    foreach ($branch in @('Discord', 'DiscordPTB', 'DiscordCanary', 'DiscordDevelopment')) {
        $root = Join-Path $env:LOCALAPPDATA $branch
        if (Test-Path $root) { $root }
    }
}

# A Vencord source build that is already in use: the one Discord loads, or the one Vesktop is set to.
function Find-VencordInUse {
    foreach ($root in Get-DiscordFolders) {
        $app = Get-ChildItem $root -Directory -Filter 'app-*' | Sort-Object LastWriteTime | Select-Object -Last 1
        if (-not $app) { continue }
        $target = Get-PatcherTarget (Join-Path $app.FullName 'resources\app.asar')
        # the file it names may itself only pass on to another build, so follow it once
        for ($i = 0; $target -and $i -lt 2; $i++) {
            $dir = Split-Path (Split-Path $target -Parent) -Parent
            if (Test-VencordSource $dir) { return $dir }
            $target = Get-PatcherTarget $target
        }
    }
    $settings = Join-Path $env:APPDATA 'vesktop\settings.json'
    if (Test-Path $settings) {
        try {
            $dist = (Get-Content $settings -Raw | ConvertFrom-Json).vencordDir
            if ($dist) {
                $dir = Split-Path $dist -Parent
                if (Test-VencordSource $dir) { return $dir }
            }
        } catch { }
    }
    return $null
}

# pnpm, however it can be had: installed, or fetched for this one run by npx (which comes with Node.js), in
# the version Vencord asks for. Node's corepack is the last resort: older ones can't run newer pnpm.
function Invoke-Pnpm([string]$Dir, [string[]]$Arguments) {
    if (Have pnpm) { Invoke-Tool $Dir 'pnpm' $Arguments; return }
    if (Have npx) {
        $wanted = 'pnpm'
        try {
            $manager = (Get-Content (Join-Path $Dir 'package.json') -Raw | ConvertFrom-Json).packageManager
            if ($manager -match '^pnpm@[\d.]+$') { $wanted = $manager }
        } catch { }
        Invoke-Tool $Dir 'npx' (@('--yes', $wanted) + $Arguments)
        return
    }
    Invoke-Tool $Dir 'corepack' (@('pnpm') + $Arguments)
}

function Build-Vencord([string]$Dir) {
    Invoke-Tool $Dir 'node' @('--require=./scripts/suppressExperimentalWarnings.js', 'scripts/build/build.mjs')
}

# The id git gives a file's contents. Windows line ends count as plain ones, as they do in the repo.
function Get-GitId([string]$File) {
    $bytes = [Text.Encoding]::GetEncoding(28591) # one character per byte, so nothing changes on the way
    $data = $bytes.GetBytes(($bytes.GetString([IO.File]::ReadAllBytes($File)) -replace "`r`n", "`n"))
    $sha = [Security.Cryptography.SHA1]::Create()
    try {
        $hash = $sha.ComputeHash([byte[]]([Text.Encoding]::ASCII.GetBytes("blob $($data.Length)`0") + $data))
        return [BitConverter]::ToString($hash).Replace('-', '').ToLower()
    } finally {
        $sha.Dispose()
    }
}

# Whether a file with this id is one of the versions the repo has had: 'yes', 'no', or 'unknown' when
# GitHub can't be asked. Only the id goes to GitHub, nothing of the file itself.
function Test-RepoVersion([string]$Id) {
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -UseBasicParsing -Method Head -TimeoutSec 15 -UserAgent 'discord-rice-installer' -Uri "https://api.github.com/repos/$Repo/git/blobs/$Id" | Out-Null
        return 'yes'
    } catch {
        $code = 0
        try { $code = [int]$_.Exception.Response.StatusCode } catch { }
        if ($code -eq 404) { return 'no' }
        return 'unknown'
    }
}

# A file that is about to be replaced and is not one of the repo's own versions was changed by hand, so it
# is kept next to the new one as .bak. When GitHub can't say, it is kept to be safe.
$AskedIds = @{}
function Backup-Edited([string]$File, [string]$NewId, [string]$ModName, [string]$What = 'theme file') {
    if (-not (Test-Path $File)) { return }
    $id = Get-GitId $File
    if ($id -eq $NewId) { return }
    if (-not $AskedIds.ContainsKey($id)) { $AskedIds[$id] = Test-RepoVersion $id }
    if ($AskedIds[$id] -eq 'yes') { return }
    Copy-Item -Path $File -Destination "$File.bak" -Force
    $kept = "$(Split-Path $File -Leaf).bak"
    if ($AskedIds[$id] -eq 'no') {
        Warn "$($ModName): the $What here was edited. Your version is kept next to the new one as $kept."
        Info '  Changes made in the discord-rice window, QuickCSS or Custom CSS are not in that file and stay as they are.'
    } else {
        Info "$($ModName): GitHub couldn't say whether the $What here was edited, so it is kept as $kept."
    }
}

function Install-Theme([string]$Source, $Mods) {
    if (-not ($Picks -match '^(theme|bd):')) { return }
    Step 'Theme'
    $newId = Get-GitId (Join-Path $Source $ThemeFile)
    foreach ($mod in $Mods) {
        if (Test-Picked "theme:$($mod.Name)") {
            $themes = Join-Path $mod.Dir 'themes'
            New-Item -ItemType Directory -Force -Path $themes | Out-Null
            Backup-Edited (Join-Path $themes $ThemeFile) $newId $mod.Name
            Copy-Item -Path (Join-Path $Source $ThemeFile) -Destination $themes -Force
            Info "$($mod.Name): $themes"
        }
        if ($mod.Name -eq 'BetterDiscord') {
            $plugins = Join-Path $mod.Dir 'plugins'
            New-Item -ItemType Directory -Force -Path $plugins | Out-Null
            foreach ($plugin in Get-ChildItem (Join-Path $Source 'betterdiscord') -Filter '*.plugin.js') {
                if (-not (Test-Picked "bd:$($plugin.BaseName -replace '\.plugin$', '')")) { continue }
                Copy-Item -Path $plugin.FullName -Destination $plugins -Force
                Info "$($mod.Name): plugin $($plugin.BaseName -replace '\.plugin$', '')"
            }
        }
    }
}

# Sunbird's folders. It keeps one next to the data of each Phoenix it runs in: the early access app's, and
# those of Discord's own installs, whose newer builds keep their data in <name>-PhoenixData.
function Get-SunbirdHomes {
    $dirs = @()
    if ($env:PHOENIX_HOME) { $dirs += $env:PHOENIX_HOME }
    $dirs += Join-Path $env:LOCALAPPDATA 'DiscordPhoenix\sunbird'
    foreach ($branch in @('Discord', 'DiscordPTB', 'DiscordCanary', 'DiscordDevelopment')) {
        $moved = Join-Path $env:LOCALAPPDATA "$branch-PhoenixData"
        if (Test-Path $moved) { $dirs += Join-Path $moved 'sunbird' } else { $dirs += Join-Path $env:LOCALAPPDATA "$branch\phoenix\sunbird" }
    }
    $dirs | Where-Object { Test-Path $_ -PathType Container } | Select-Object -Unique
}

# Copies a file unless the same one is there already: Discord keeps the fonts it uses open.
function Copy-IfNew([string]$From, [string]$To) {
    if ((Test-Path $To) -and (Get-FileHash $From).Hash -eq (Get-FileHash $To).Hash) { return }
    try {
        Copy-Item -Path $From -Destination $To -Force
    } catch {
        Warn "Couldn't replace $(Split-Path $To -Leaf). Quit Discord (from the icon next to the clock too) and run this again."
    }
}

# Downloads the newest shader-background from Sunbird's plugin registry into $To, the way Sunbird's catalog
# does: the registry lists a checksum for each version, and a file that doesn't match it is not kept.
function Get-ShaderPlugin([string]$To) {
    $temp = "$To.download"
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $index = Invoke-RestMethod -UseBasicParsing -TimeoutSec 30 -Uri "$SunbirdRegistry/index.json"
        $newest = $index.plugins |
            Where-Object { $_.name -eq $ShaderPlugin -and $_.format -eq 'wasm' -and $_.platform -contains 'windows-x86_64' -and $_.version -match '^\d+\.\d+\.\d+$' -and $_.sha256 -match '^[0-9a-fA-F]{64}$' } |
            Sort-Object { [version]$_.version } | Select-Object -Last 1
        if (-not $newest) { throw 'it is not listed there' }
        Invoke-WebRequest -UseBasicParsing -TimeoutSec 60 -Uri "$SunbirdRegistry/$ShaderPlugin/$($newest.version)/plugin.wasm" -OutFile $temp
        if ((Get-FileHash $temp -Algorithm SHA256).Hash -ne $newest.sha256) { throw 'the download does not match the checksum listed there' }
        Move-Item $temp $To -Force
        Info "plugin: $ShaderPlugin $($newest.version), from $SunbirdRegistry"
        return $true
    } catch {
        Remove-Item $temp -Force -ErrorAction SilentlyContinue
        Warn "$ShaderPlugin could not be downloaded from $SunbirdRegistry ($($_.Exception.Message))."
        return $false
    }
}

# Downloads the newest release of discord-quests into $To, unless that is the one that is there. GitHub lists a
# checksum for each file of a release, and a file that doesn't match it is not kept.
function Get-QuestsPlugin([string]$To) {
    $temp = "$To.download"
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $release = Invoke-RestMethod -UseBasicParsing -TimeoutSec 30 -Uri "https://api.github.com/repos/$QuestsRepo/releases/latest"
        $asset = $release.assets | Where-Object { $_.name -eq "$QuestsPlugin.wasm" } | Select-Object -First 1
        if (-not $asset -or $asset.digest -notmatch '^sha256:([0-9a-fA-F]{64})$') { throw 'the release has no file with a checksum' }
        $sum = $Matches[1]
        if ((Test-Path $To) -and (Get-FileHash $To -Algorithm SHA256).Hash -eq $sum) {
            Info "Sunbird: plugin $QuestsPlugin is the newest already ($($release.tag_name))"
            return
        }
        Invoke-WebRequest -UseBasicParsing -TimeoutSec 60 -Uri "https://github.com/$QuestsRepo/releases/download/$($release.tag_name)/$QuestsPlugin.wasm" -OutFile $temp
        if ((Get-FileHash $temp -Algorithm SHA256).Hash -ne $sum) { throw 'the download does not match the checksum listed there' }
        Move-Item $temp $To -Force
        Info "Sunbird: plugin $QuestsPlugin $($release.tag_name), from github.com/$QuestsRepo"
    } catch {
        Remove-Item $temp -Force -ErrorAction SilentlyContinue
        Warn "$QuestsPlugin could not be downloaded from github.com/$QuestsRepo ($($_.Exception.Message))."
    }
}

function Ask-QuestAutomation([string]$Key) {
    Write-Host ''
    switch ($Key) {
        'phoenix:autoaccept' { Info "Auto-accept in $($QuestsPlugin): it accepts new Orb quests for you." }
        'phoenix:autocomplete' {
            Info "Auto-complete in $($QuestsPlugin): it completes the Orb quests you have accepted without you playing or"
            Info 'watching, by telling Discord that you did.'
        }
        'phoenix:autoclaim' { Info "Auto-claim in $($QuestsPlugin): it claims the reward when an Orb quest is done." }
    }
    Warn 'Discord has been restricting accounts for quest automation since April 2026. The risk is yours.'
    return (Ask '  Turn it on?')
}

function Test-PhoenixRunning {
    return [bool](Get-Process -Name 'Discord*' -ErrorAction SilentlyContinue | Where-Object { $_.Path -match '\\DiscordPhoenix\\|\\phoenix-\d' })
}

# The text of Sunbird's plugins.json with the quest switches as ticked: $Wanted holds 'true' or 'false' for each.
# Only that spot is changed, so everything else in the file stays as Sunbird wrote it. The name with a colon is
# only ever its entry under "settings".
function Get-QuestSettings([string]$Text, $Wanted) {
    $entry = [regex]::Match($Text, "`"$QuestsPlugin`"\s*:\s*\{([^{}]*)\}")
    if ($entry.Success) {
        $body = $entry.Groups[1]
        $new = $body.Value
        foreach ($key in $Wanted.Keys) {
            $value = $Wanted[$key]
            $switch = [regex]"(`"$key`"\s*:\s*)(true|false)"
            if ($switch.IsMatch($new)) { $new = $switch.Replace($new, "`${1}$value") }
            elseif ($new.Trim()) { $new = "$new,`"$key`":$value" }
            else { $new = "`"$key`":$value" }
        }
        return $Text.Substring(0, $body.Index) + $new + $Text.Substring($body.Index + $body.Length)
    }
    $new = "`"$QuestsPlugin`":{" + (($Wanted.Keys | ForEach-Object { "`"$_`":$($Wanted[$_])" }) -join ',') + '}'
    $open = [regex]::Match($Text, '"settings"\s*:\s*\{')
    if (-not $open.Success) {
        $open = [regex]::Match($Text, '^\s*\{')
        $new = "`"settings`":{$new}"
    }
    if (-not $open.Success) { throw 'it is not what was expected' }
    $rest = $Text.Substring($open.Index + $open.Length)
    if ($rest -notmatch '^\s*\}') { $new += ',' }
    return $Text.Substring(0, $open.Index + $open.Length) + $new + $rest
}

# Sets the three switches the way they were ticked, the ones left out to off.
function Set-QuestAutomation($Homes) {
    $wanted = [ordered]@{}
    foreach ($key in $QuestSwitches.Keys) { $wanted[$QuestSwitches[$key]] = if (Test-Picked $key) { 'true' } else { 'false' } }
    if (Test-PhoenixRunning) {
        Warn 'Discord is running, and would undo this. Quit it first: right-click its icon next to the clock > Quit Discord.'
        try { Read-Host '  Press Enter when it is closed' | Out-Null } catch { }
    }
    $done = $false
    $problem = 'Discord is still running'
    if (-not (Test-PhoenixRunning)) {
        foreach ($sunbird in $Homes) {
            $file = Join-Path $sunbird 'plugins.json'
            if (-not (Test-Path (Join-Path $sunbird "plugins\$QuestsPlugin.wasm"))) { $problem = 'the plugin is not there'; continue }
            if (-not (Test-Path $file)) { $problem = 'Sunbird has not run yet, so it has no settings'; continue }
            try {
                $text = Get-QuestSettings ([IO.File]::ReadAllText($file)) $wanted
                $now = ($text | ConvertFrom-Json).settings.$QuestsPlugin
                foreach ($key in $wanted.Keys) { if ([string]$now.$key -ne $wanted[$key]) { throw 'it is not what was expected' } }
                [IO.File]::WriteAllText("$file.rice-new", $text, (New-Object Text.UTF8Encoding $false))
                Move-Item "$file.rice-new" $file -Force
                $done = $true
            } catch {
                $problem = "plugins.json could not be changed: $($_.Exception.Message)"
            }
        }
    }
    if ($done) {
        $state = foreach ($key in $wanted.Keys) { "$($key.Replace('auto_', 'auto-')) $(if ($wanted[$key] -eq 'true') { 'on' } else { 'off' })" }
        Info "Sunbird: $($QuestsPlugin): $($state -join ', ')"
    } else {
        Warn "The quest automation was not set ($problem)."
        Info 'Set it yourself under Settings > Sunbird > Plugins > Discord Quests.'
    }
}

# Changes one of the small JSON files Sunbird keeps in its folder. $Change gets the text and returns the new one,
# which has to be JSON still.
function Edit-SunbirdFile([string]$File, [string]$Empty, [scriptblock]$Change) {
    $text = $Empty
    if (Test-Path $File) { $text = [IO.File]::ReadAllText($File) }
    $new = & $Change $text
    if ($new -ceq $text) { return }
    [void]($new | ConvertFrom-Json)
    [IO.File]::WriteAllText("$File.rice-new", $new, (New-Object Text.UTF8Encoding $false))
    Move-Item "$File.rice-new" $File -Force
}

# $Text with $New as the first thing inside its outer [ ] or { }.
function Add-JsonEntry([string]$Text, [string]$New) {
    if ($Text -notmatch '^\s*[\[{]') { throw 'it is not what was expected' }
    $at = $Text.IndexOfAny([char[]]'[{') + 1
    $rest = $Text.Substring($at)
    if ($rest -notmatch '^\s*[\]}]') { $New += ',' }
    return $Text.Substring(0, $at) + "`n  $New" + $rest
}

# Whether Sunbird has this project's list among its plugin repositories.
function Test-Updates([string]$Sunbird) {
    $file = Join-Path $Sunbird 'repos.json'
    return (Test-Path $file) -and [IO.File]::ReadAllText($file).Contains("`"$PluginIndex`"")
}

# Adds this project's list to Sunbird's plugin repositories, and notes that the plugins that are here came from
# it. Sunbird does the updating itself, when Discord starts. The same as Add Repository in its Plugin Catalog.
function Add-Updates([string]$Sunbird) {
    $names = @()
    if (Test-Path (Join-Path $Sunbird "plugins\$PhoenixPlugin")) { $names += 'discord-rice' }
    if (Test-Path (Join-Path $Sunbird "plugins\$HidePlugin")) { $names += 'hide-channel' }
    if (Test-Path (Join-Path $Sunbird "plugins\$QuestsPlugin.wasm")) { $names += $QuestsPlugin }
    if (-not $names) { return }
    try {
        Edit-SunbirdFile (Join-Path $Sunbird 'repos.json') "[`n]" {
            param($Text)
            if ($Text.Contains("`"$PluginIndex`"")) { $Text } else { Add-JsonEntry $Text "`"$PluginIndex`"" }
        }
        Edit-SunbirdFile (Join-Path $Sunbird 'plugin-sources.json') "{`n}" {
            param($Text)
            foreach ($name in $names) {
                $entry = [regex]"(`"$name`"\s*:\s*`")[^`"]*`""
                if ($entry.IsMatch($Text)) { $Text = $entry.Replace($Text, "`${1}$PluginIndex`"") }
                else { $Text = Add-JsonEntry $Text "`"$name`": `"$PluginIndex`"" }
            }
            $Text
        }
        Info "Sunbird: keeps $($names -join ' and ') up to date from github.com/$Repo"
    } catch {
        Warn "Automatic updates could not be set up ($($_.Exception.Message))."
        Info 'Add the list yourself under Settings > Sunbird > Plugin Catalog > Add Repository:'
        Info "  $PluginIndex"
    }
}

function Remove-Updates([string]$Sunbird) {
    $index = '"' + [regex]::Escape($PluginIndex) + '"'
    foreach ($spot in @(@('repos.json', $index), @('plugin-sources.json', "`"[^`"]*`"\s*:\s*$index"))) {
        $file = Join-Path $Sunbird $spot[0]
        if (-not (Test-Path $file)) { continue }
        try {
            Edit-SunbirdFile $file '' {
                param($Text)
                ($Text -replace ",\s*$($spot[1])", '') -replace "$($spot[1])\s*,?", ''
            }
            # nothing else in it: Sunbird makes a new one when it needs it
            if ([IO.File]::ReadAllText($file) -match '^\s*(\[\s*\]|\{\s*\})\s*$') { Remove-Item $file -Force }
        } catch { Warn "Couldn't take this project's list out of $file." }
    }
}

# Sets $NoShader when a Sunbird is left without shader-background, and $HasPhoenixPlugin when the rice plugin
# is in one.
function Install-Phoenix([string]$Source, $Homes) {
    $script:NoShader = $false
    $script:HasPhoenixPlugin = $false
    if (-not ($Picks -like 'phoenix:*')) { return }
    Step 'Discord Phoenix (Sunbird)'
    $from = Join-Path $Source 'phoenix'
    $wanted = $null
    foreach ($sunbird in $Homes) {
        $themes = Join-Path $sunbird 'themes'
        $plugins = Join-Path $sunbird 'plugins'
        New-Item -ItemType Directory -Force -Path (Join-Path $themes 'fonts'), $plugins | Out-Null

        if (Test-Picked 'phoenix:theme') {
            # the fonts and the picture first: Sunbird rereads the theme file as soon as it changes
            foreach ($font in Get-ChildItem (Join-Path $from 'fonts') -Filter '*.ttf') {
                Copy-IfNew $font.FullName (Join-Path $themes "fonts\$($font.Name)")
            }
            $wallpaper = Join-Path $themes $PhoenixWallpaper
            if (-not (Test-Path $wallpaper)) {
                Copy-Item -Path (Join-Path $from $PhoenixWallpaper) -Destination $wallpaper
            } elseif ((Get-FileHash $wallpaper).Hash -ne (Get-FileHash (Join-Path $from $PhoenixWallpaper)).Hash) {
                Info "Sunbird: $PhoenixWallpaper is a picture of your own and stays."
            }
            $theme = Join-Path $from $ThemeFile
            Backup-Edited (Join-Path $themes $ThemeFile) (Get-GitId $theme) 'Sunbird'
            Copy-Item -Path $theme -Destination $themes -Force
            Info "Sunbird: $themes"
        }
        if (Test-Picked 'phoenix:plugin') {
            $plugin = Join-Path $from $PhoenixPlugin
            Backup-Edited (Join-Path $plugins $PhoenixPlugin) (Get-GitId $plugin) 'Sunbird' 'plugin'
            Copy-Item -Path $plugin -Destination $plugins -Force
            Info 'Sunbird: plugin discord-rice'
        }
        if (Test-Picked 'phoenix:hide') {
            $plugin = Join-Path $from $HidePlugin
            Backup-Edited (Join-Path $plugins $HidePlugin) (Get-GitId $plugin) 'Sunbird' 'plugin'
            Copy-Item -Path $plugin -Destination $plugins -Force
            Info 'Sunbird: plugin hide-channel'
        }
        if (Test-Path (Join-Path $plugins $PhoenixPlugin)) { $script:HasPhoenixPlugin = $true }
        if (Test-Picked 'phoenix:quests') { Get-QuestsPlugin (Join-Path $plugins "$QuestsPlugin.wasm") }
        if (Test-Picked 'phoenix:updates') { Add-Updates $sunbird }

        $shader = Join-Path $plugins "$ShaderPlugin.wasm"
        if (Test-Path $shader) { continue } # Sunbird keeps it up to date itself
        if ($null -eq $wanted) {
            $wanted = Test-Picked 'phoenix:shader'
            if (-not $wanted -and -not $Chosen -and -not $ThemeOnly) {
                Info "The wallpaper is drawn by $ShaderPlugin, a plugin of Sunbird's own, which isn't there yet."
                Info "It runs native code in Discord; Sunbird asks you about that itself when Discord starts."
                $wanted = Ask '  Download it from Sunbird''s plugin registry?' $true
            }
        }
        if (-not $wanted -or -not (Get-ShaderPlugin $shader)) { $script:NoShader = $true }
    }
    if ($QuestSwitches.Keys | Where-Object { Test-Picked $_ }) { Set-QuestAutomation $Homes }
}

function Show-PhoenixHelp {
    if (-not ($Picks -like 'phoenix:*')) { return }
    Info 'Discord Phoenix: quit Discord (from the icon next to the clock too) and start it through Sunbird.'
    if (-not $script:HasPhoenixPlugin) {
        Info 'Then turn on discord-rice under Settings > Sunbird > Themes.'
    } else {
        Info 'The look is on by itself; the discord-rice button in the channel header opens the settings.'
    }
    if ($script:NoShader) {
        Info "For the wallpaper, install $ShaderPlugin under Settings > Sunbird > Plugin Catalog. Without it (or"
        Info 'desktop-themes) Sunbird shows no Themes tab, and the window is plain dark.'
    } else {
        Info "If Sunbird asks whether $ShaderPlugin may run native code, that is what draws the wallpaper."
    }
    if ($sunbirds | Where-Object { Test-Updates $_ }) {
        Info 'When Discord starts, Sunbird looks for newer versions of the plugins. Sunbird 0.8.7 and older ask first.'
        Info 'It cannot update the theme file: the plugin tells you when to run this installer again for that.'
    } else {
        Info 'Nothing updates the Phoenix version by itself: run this installer again for a newer one.'
    }
}

function Uninstall-Phoenix([string]$Source, $Homes) {
    foreach ($sunbird in $Homes) {
        $themes = Join-Path $sunbird 'themes'
        $files = @("themes\$ThemeFile", "themes\$ThemeFile.bak", "plugins\$PhoenixPlugin", "plugins\$PhoenixPlugin.bak", "plugins\$HidePlugin", "plugins\$HidePlugin.bak", "plugins\$QuestsPlugin.wasm", 'storage\discord-rice.json', 'storage\hide-channel.json')
        $files += Get-ChildItem (Join-Path $Source 'phoenix\fonts') -Filter '*.ttf' | ForEach-Object { "themes\fonts\$($_.Name)" }
        $wallpaper = Join-Path $themes $PhoenixWallpaper
        if (Test-Path $wallpaper) {
            if ((Get-FileHash $wallpaper).Hash -eq (Get-FileHash (Join-Path $Source "phoenix\$PhoenixWallpaper")).Hash) {
                $files += "themes\$PhoenixWallpaper"
            } else {
                Info "$wallpaper is a picture of your own and stays."
            }
        }
        foreach ($file in $files) {
            $path = Join-Path $sunbird $file
            if (-not (Test-Path $path)) { continue }
            try { Remove-Item $path -Force; Info "removed $path" } catch { Warn "Couldn't remove $path. Quit Discord and run this again." }
        }
        Remove-Updates $sunbird
        $fonts = Join-Path $themes 'fonts'
        if ((Test-Path $fonts) -and -not (Get-ChildItem $fonts -Force | Select-Object -First 1)) { Remove-Item $fonts }
        if (Test-Path (Join-Path $sunbird "plugins\$ShaderPlugin.wasm")) {
            Info "$ShaderPlugin is Sunbird's own plugin and stays. Uninstall it in Sunbird's Plugins tab if you don't need it."
        }
        $config = Join-Path $sunbird 'themes.json'
        if ((Test-Path $config) -and ([IO.File]::ReadAllText($config) -match '@name discord-rice wallpaper')) {
            Info "The wallpaper block is still in $config. With Discord closed, delete its quick_css line."
        }
        Info 'Restart Discord to finish.'
    }
}

# The folder of Orion in a Vencord build's userplugins, whatever it is called there, or nothing.
function Find-Orion([string]$Userplugins) {
    if (-not (Test-Path $Userplugins)) { return $null }
    foreach ($folder in Get-ChildItem $Userplugins -Directory) {
        if ((Test-Path (Join-Path $folder.FullName 'orion.ts')) -and (Test-Path (Join-Path $folder.FullName 'index.tsx'))) { return $folder.FullName }
    }
    return $null
}

function Ask-Orion {
    Write-Host ''
    Info "Orion (github.com/nyxxbit/discord-quest-completer) is somebody else's Vencord plugin. It completes"
    Info 'Discord Quests without playing them. It is not part of discord-rice and not checked by it: saying'
    Info 'yes downloads its newest code from its own repo into this Vencord build.'
    Warn 'Its own README says Discord has been restricting accounts for quest automation since April 2026.'
    return (Ask '  Add Orion too?')
}

# Fetches Orion into the build, or updates the copy that is there. Sets $OrionState. Prints, returns nothing.
function Install-Orion([string]$Userplugins) {
    $existing = Find-Orion $Userplugins
    if ($existing -and (Test-Path (Join-Path $existing '.git'))) {
        Info "Orion: updating $existing ..."
        $script:OrionBefore = (& git -C $existing rev-parse HEAD)
        & git -C $existing pull --ff-only
        if ($LASTEXITCODE -eq 0) {
            $script:OrionState = 'updated'
            $script:OrionDir = $existing
        } else {
            Warn "Orion couldn't be updated (git pull failed). The copy that is there is kept."
            $script:OrionState = 'present'
        }
    } elseif ($existing) {
        Info "Orion is already in this build ($existing), not as a git download, so it is left as it is."
        $script:OrionState = 'present'
    } else {
        $target = Join-Path $Userplugins $OrionFolder
        Info "Orion: downloading $OrionRepo ..."
        & git clone --depth 1 $OrionRepo $target
        if ($LASTEXITCODE -ne 0) {
            Warn 'Orion could not be downloaded. Carrying on without it.'
            return
        }
        $script:OrionState = 'added'
        $script:OrionDir = $target
    }
}

# Vencord no longer builds, and this run brought Orion in or updated it: take that back. True if it did.
function Undo-Orion {
    if ($script:OrionState -eq 'added') {
        Warn "Vencord doesn't build with Orion in it, so Orion is taken out again."
        Remove-Item $script:OrionDir -Recurse -Force
    } elseif ($script:OrionState -eq 'updated' -and $script:OrionBefore) {
        Warn "Vencord doesn't build with the updated Orion, so Orion is put back to how it was."
        & git -C $script:OrionDir reset --hard $script:OrionBefore | Out-Host
    } else {
        return $false
    }
    $script:OrionState = $null
    return $true
}

# Sets $BuiltDir when the plugins are in and built. Returns nothing, so what git and the build print is shown.
function Install-Plugins([string]$Source) {
    Step 'Vencord plugins'

    $missing = @($Tools | Where-Object { -not (Have $_.Command) })
    if ($missing) {
        $tried = Install-Tools $missing
        $missing = @($Tools | Where-Object { -not (Have $_.Command) })
    }
    if ($missing) {
        if ($tried) {
            Warn 'Not everything is there yet. Windows may only show new programs to a new window.'
            Info 'Open a new PowerShell window and run this again.'
        } else {
            Warn 'The plugins need these, which are not installed (or not on PATH yet in this window):'
            $missing | ForEach-Object { Info "  - $($_.Name) ($($_.Link), or: winget install $($_.Id))" }
            Info 'Install them, open a new PowerShell window and run this again. Nothing was changed for the plugins.'
        }
        return
    }

    $inUse = Find-VencordInUse
    $dir = Get-VencordDir $inUse
    $userplugins = Join-Path $dir 'src\userplugins'

    # asked now, before the slow part, so the rest can run unattended
    $wantOrion = $Orion -or (Test-Picked 'orion')
    if (-not $wantOrion -and -not $Chosen -and -not (Find-Orion $userplugins)) { $wantOrion = Ask-Orion }

    if (Test-VencordSource $dir) {
        Info "Vencord source: $dir"
    } elseif ((Test-Path $dir) -and (Get-ChildItem $dir -Force | Select-Object -First 1)) {
        throw "$dir exists but isn't a Vencord source folder. Pass another one with -VencordDir."
    } else {
        Info "Downloading Vencord's source to $dir ..."
        & git clone $VencordRepo $dir
        if ($LASTEXITCODE -ne 0) { throw 'git clone failed.' }
    }

    $nodeMajor = [int](& node -p "process.versions.node.split('.')[0]")
    $needed = 18
    try {
        $engines = (Get-Content (Join-Path $dir 'package.json') -Raw | ConvertFrom-Json).engines.node
        if ($engines -match '(\d+)') { $needed = [int]$Matches[1] }
    } catch { }
    if ($nodeMajor -lt $needed) {
        # the newer one replaces the old one where it was installed the usual way
        if (Install-Tools @($Tools | Where-Object { $_.Command -eq 'node' })) {
            $nodeMajor = [int](& node -p "process.versions.node.split('.')[0]")
        }
    }
    if ($nodeMajor -lt $needed) {
        Warn "Vencord needs Node.js $needed or newer; this PC has $nodeMajor. Update Node.js (https://nodejs.org) and run this again."
        return
    }

    New-Item -ItemType Directory -Force -Path $userplugins | Out-Null
    foreach ($plugin in Get-ChildItem (Join-Path $Source 'vencord-plugins') -Directory) {
        if (-not (Test-Picked "vencord:$($plugin.Name)")) { continue }
        $target = Join-Path $userplugins $plugin.Name
        if (Test-Path $target) { Remove-Item $target -Recurse -Force }
        Copy-Item -Path $plugin.FullName -Destination $target -Recurse
        Info "plugin: $($plugin.Name)"
    }
    if ($wantOrion) {
        Install-Orion $userplugins
    } elseif (Find-Orion $userplugins) {
        Info "Orion is already in this build ($(Find-Orion $userplugins)) and stays as it is."
        $script:OrionState = 'present'
    }

    if (-not (Test-Path (Join-Path $dir 'node_modules'))) {
        Info "Fetching what Vencord's build needs (pnpm install) ..."
        Invoke-Pnpm $dir @('install', '--frozen-lockfile')
    }
    Info 'Building Vencord ...'
    try {
        Build-Vencord $dir
    } catch {
        # a Vencord checkout that was updated since its packages were last fetched
        Warn 'The build failed. Fetching packages again and retrying once ...'
        $problem = $null
        try {
            Invoke-Pnpm $dir @('install', '--frozen-lockfile')
            Build-Vencord $dir
        } catch {
            $problem = $_
        }
        if ($problem) {
            # still no build: if this run brought Orion in, see whether Vencord builds without it
            if (-not (Undo-Orion)) { throw $problem }
            Build-Vencord $dir
        }
    }

    $hasDiscord = [bool](Get-DiscordFolders)
    if ($inUse -and ($inUse.TrimEnd('\') -eq $dir.TrimEnd('\'))) {
        Info 'Discord (or Vesktop) already loads this build.'
    } elseif ($NoInject) {
        Info 'Not pointing Discord at the build (-NoInject).'
    } elseif ($hasDiscord) {
        $running = Get-Process -Name 'Discord', 'DiscordPTB', 'DiscordCanary', 'DiscordDevelopment' -ErrorAction SilentlyContinue
        if ($running) {
            Warn 'Discord is running. Quit it first: right-click its icon next to the clock > Quit Discord.'
            try { Read-Host '  Press Enter when it is closed' | Out-Null } catch { }
        }
        Info "Pointing Discord at the build with Vencord's installer ..."
        Invoke-Tool $dir 'node' @('scripts/runInstaller.mjs', '--', '--install', '--branch', 'auto')
        # Vencord's installer doesn't say whether it worked, so look
        $now = Find-VencordInUse
        if (-not $now -or ($now.TrimEnd('\') -ne $dir.TrimEnd('\'))) {
            Warn "Discord doesn't load this build yet. In $dir, run: node scripts/runInstaller.mjs -- --install"
        }
    }
    if (Test-Path (Join-Path $env:APPDATA 'vesktop')) {
        Info "Vesktop: set Settings > Vesktop Settings > Vencord Location to $(Join-Path $dir 'dist')"
    }
    $script:BuiltDir = $dir
}

# The folder of the Vencord source: the one asked for, the one in use, or where a new one goes.
function Get-VencordDir([string]$InUse) {
    $dir = $VencordDir
    if (-not $dir) { $dir = $InUse }
    if (-not $dir) { $dir = Join-Path $HOME 'Vencord' }
    return $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($dir)
}

function Test-Picked([string]$Key) { return $script:Picks -contains $Key }

# Everything that can be installed on this PC, with what is ticked to begin with. Where some of the rice is
# there already, that is what is there, so just pressing Enter updates it and brings nothing back that was
# left out. -ThemeOnly, -Plugins and -Phoenix say what is ticked themselves.
function Get-Items($Homes, $Mods, [bool]$NewVencord) {
    $none = $ThemeOnly -or $Plugins -or $Phoenix # no list, so nothing here depends on what is there
    $items = New-Object System.Collections.ArrayList
    function Add-Item([string]$Key, [string]$Group, [string]$Text, [bool]$On) {
        [void]$items.Add([pscustomobject]@{ Key = $Key; Group = $Group; Text = $Text; On = $On; Dead = $false })
    }

    if ($Homes) {
        $group = 'Discord Phoenix (Sunbird)'
        $theme = [bool]($Homes | Where-Object { Test-Path (Join-Path $_ "themes\$ThemeFile") })
        $plugin = [bool]($Homes | Where-Object { Test-Path (Join-Path $_ "plugins\$PhoenixPlugin") })
        $first = $none -or -not ($theme -or $plugin)
        Add-Item 'phoenix:theme' $group 'Theme, with its wallpaper and fonts' ($first -or $theme)
        Add-Item 'phoenix:plugin' $group 'discord-rice plugin: applies the look, and the settings window' (($first -or $plugin) -and -not $ThemeOnly)
        if ($Homes | Where-Object { -not (Test-Path (Join-Path $_ "plugins\$ShaderPlugin.wasm")) }) {
            $on = if ($none) { $Phoenix -and -not $ThemeOnly } else { $first }
            Add-Item 'phoenix:shader' $group "$($ShaderPlugin): draws the wallpaper. Sunbird's own plugin, from its registry; it runs`n          native code in Discord, and Sunbird asks you about that itself" $on
        }
        $quests = [bool]($Homes | Where-Object { Test-Path (Join-Path $_ "plugins\$QuestsPlugin.wasm") })
        Add-Item 'phoenix:quests' $group "$($QuestsPlugin): a quest board, opens with /quests" (($first -or $quests) -and -not $ThemeOnly)
        $hide = [bool]($Homes | Where-Object { Test-Path (Join-Path $_ "plugins\$HidePlugin") })
        Add-Item 'phoenix:hide' $group 'hide-channel: right-click a channel to hide it from the list' (($first -or $hide) -and -not $ThemeOnly)
        # a plugin from before 0.10 was installed when this could not be picked yet, so it was not left out
        $old = [bool]($Homes | Where-Object { (Test-Path (Join-Path $_ "plugins\$PhoenixPlugin")) -and (Get-Content (Join-Path $_ "plugins\$PhoenixPlugin") -TotalCount 5) -match '^// @version 0\.\d\.' })
        $on = ($first -or $old -or [bool]($Homes | Where-Object { Test-Updates $_ })) -and -not $ThemeOnly
        Add-Item 'phoenix:updates' $group "Automatic updates: Sunbird gets newer versions of these plugins from`n          this project's list on GitHub when Discord starts" $on
        Add-Item 'phoenix:autoaccept' $group "Auto-accept: $QuestsPlugin accepts Orb quests for you. Risky for your account" ($QuestAutomation -and -not $ThemeOnly)
        Add-Item 'phoenix:autocomplete' $group 'Auto-complete: it completes them without you playing. Risky for your account' ($QuestAutomation -and -not $ThemeOnly)
        Add-Item 'phoenix:autoclaim' $group 'Auto-claim: it claims the reward when one is done. Risky for your account' ($QuestAutomation -and -not $ThemeOnly)
    }

    # the rice's plugins without the theme file: the theme was left out, or comes by the online link
    $userplugins = Join-Path (Get-VencordDir (Find-VencordInUse)) 'src\userplugins'
    $built = -not $none -and [bool]($VencordPlugins.Keys | Where-Object { Test-Path (Join-Path $userplugins $_) })
    foreach ($mod in $Mods) {
        $theme = Test-Path (Join-Path $mod.Dir "themes\$ThemeFile")
        if ($mod.Name -ne 'BetterDiscord') {
            Add-Item "theme:$($mod.Name)" $mod.Name 'Theme' ($theme -or -not $built)
            continue
        }
        $there = @($BdPlugins.Keys | Where-Object { Test-Path (Join-Path $mod.Dir "plugins\$_.plugin.js") })
        $first = $none -or -not ($theme -or $there)
        Add-Item 'theme:BetterDiscord' $mod.Name 'Theme' ($first -or $theme)
        foreach ($name in $BdPlugins.Keys) {
            $on = ($first -or $there -contains $name) -and (-not $ThemeOnly -or "$name.plugin.js" -eq $BdUpdater)
            Add-Item "bd:$name" $mod.Name $BdPlugins[$name] $on
        }
    }

    if ($Phoenix -or $ThemeOnly) { return $items }
    if ($NewVencord) {
        $group = "Vencord (not here yet: it is downloaded and built from its source, which needs Git and Node.js)"
        Add-Item 'theme:Vencord' $group 'Vencord itself, with the theme' $true
    } elseif ($Plugins -or ($Mods | Where-Object { $_.Name -ne 'BetterDiscord' })) {
        $group = 'Vencord plugins (Vencord is built from its source for these, which needs Git and Node.js)'
    } else {
        return $items
    }
    foreach ($name in $VencordPlugins.Keys) {
        Add-Item "vencord:$name" $group $VencordPlugins[$name] ($Plugins -or $NewVencord -or (Test-Path (Join-Path $userplugins $name)))
    }
    $text = "Orion: somebody else's plugin, completes Discord Quests by itself. Risky for your account"
    if (Find-Orion $userplugins) { $text = "Orion, somebody else's plugin, is there already: update it" }
    Add-Item 'orion' $group $text ([bool]$Orion)
    return $items
}

# Whether ticking this needs a warning and a yes first.
function Test-NeedsYes($Item) {
    return -not $Item.On -and $Item.Key -in $RiskyPicks -and $Item.Text -notlike '*there already*'
}

function Switch-Item($Item) {
    if (-not (Test-NeedsYes $Item)) { $Item.On = -not $Item.On }
    elseif ($Item.Key -eq 'orion') { $Item.On = Ask-Orion }
    else { $Item.On = Ask-QuestAutomation $Item.Key }
}

# Whether this window can show the menu: a real console with a keyboard. PowerShell ISE has neither.
function Test-Menu {
    try {
        if ($Host.Name -ne 'ConsoleHost' -or [Console]::IsInputRedirected -or [Console]::IsOutputRedirected) { return $false }
        [void][Console]::KeyAvailable
        return [Console]::WindowWidth -ge 50
    } catch { return $false }
}

# Text broken into lines that fit the window: the first starts with $Start, the others are indented as far.
function Split-Line([string]$Start, [string]$Text, [int]$Width) {
    $line = $Start
    $empty = $true
    foreach ($word in ($Text -split '\s+' | Where-Object { $_ })) {
        if (-not $empty -and $line.Length + 1 + $word.Length -gt $Width) {
            $line
            $line = ' ' * $Start.Length
            $empty = $true
        }
        if (-not $empty) { $line += ' ' }
        $line += $word
        $empty = $false
    }
    $line
}

# One screen of the menu. Rows have Text, On, Group (a heading, or nothing) and Dead (can't be picked). Up and
# Down move, Space ticks. Returns 'next' (Enter), 'back', 'quit', or 'small' when the window has too few lines.
# The row the marker is on is left in $MenuAt.
$MenuAt = 0
function Show-Menu([string]$Title, $Rows, [string[]]$Help, [int]$At = 0) {
    $live = @(0..($Rows.Count - 1) | Where-Object { -not $Rows[$_].Dead })
    $script:MenuAt = if ($live -contains $At) { $At } else { $live[0] }
    $height = 0 # how many lines are on screen now
    $width = 0
    $write = {
        param($Lines)
        # over the lines that are there, and blanks over what is left of them
        if ($height) { [Console]::SetCursorPosition(0, [Math]::Max(0, [Console]::CursorTop - $height)) }
        foreach ($line in $Lines) { Write-Host $line.Text.PadRight($width) -ForegroundColor $line.Colour }
        for ($i = $Lines.Count; $i -lt $height; $i++) { Write-Host (' ' * $width) }
        if ($Lines.Count -lt $height) { [Console]::SetCursorPosition(0, [Console]::CursorTop - ($height - $Lines.Count)) }
    }
    # an Enter from pasting the command must not answer the menu
    while ([Console]::KeyAvailable) { [void][Console]::ReadKey($true) }
    try {
        [Console]::CursorVisible = $false
        while ($true) {
            if ($width -and $width -ne [Console]::WindowWidth - 1) { $height = 0 } # resized: draw it anew below
            $width = [Console]::WindowWidth - 1
            $lines = New-Object System.Collections.ArrayList
            $add = { param($Text, $Colour) foreach ($one in $Text) { [void]$lines.Add([pscustomobject]@{ Text = $one; Colour = $Colour }) } }
            & $add '' Gray
            & $add @(Split-Line '> ' $Title $width) Cyan
            $group = $null
            # the headings are only for a screen with more than one
            $headings = @($Rows | ForEach-Object { $_.Group } | Select-Object -Unique).Count -gt 1
            if (-not $headings) { & $add '' Gray }
            for ($i = 0; $i -lt $Rows.Count; $i++) {
                $row = $Rows[$i]
                if ($headings -and $row.Group -ne $group) {
                    $group = $row.Group
                    & $add '' Gray
                    & $add @(Split-Line '  ' $group $width) White
                }
                $start = if ($i -eq $MenuAt) { '  > ' } else { '    ' }
                $start += if ($row.Dead) { '    ' } elseif ($row.On) { '[x] ' } else { '[ ] ' }
                $colour = if ($row.Dead) { 'DarkGray' } elseif ($i -eq $MenuAt) { 'Cyan' } else { 'Gray' }
                & $add @(Split-Line $start $row.Text $width) $colour
            }
            & $add '' Gray
            foreach ($text in $Help) { & $add @(Split-Line '  ' $text $width) DarkGray }
            if ($lines.Count -ge [Console]::WindowHeight) {
                if ($height) { & $write @() }
                return 'small'
            }
            & $write $lines
            $height = $lines.Count

            $place = [array]::IndexOf($live, $MenuAt)
            $done = $null
            switch ([Console]::ReadKey($true).Key) {
                'UpArrow' { $script:MenuAt = $live[($place - 1 + $live.Count) % $live.Count] }
                'DownArrow' { $script:MenuAt = $live[($place + 1) % $live.Count] }
                'Home' { $script:MenuAt = $live[0] }
                'End' { $script:MenuAt = $live[-1] }
                'A' { foreach ($i in $live) { if ($Rows[$i].Key -notin $RiskyPicks) { $Rows[$i].On = $true } } }
                'N' { foreach ($i in $live) { $Rows[$i].On = $false } }
                'Enter' { $done = 'next' }
                { $_ -in 'LeftArrow', 'Backspace', 'Escape' } { $done = 'back' }
                'Q' { $done = 'quit' }
                'Spacebar' {
                    if (Test-NeedsYes $Rows[$MenuAt]) {
                        # the question takes the menu's place
                        & $write @()
                        $height = 0
                        [Console]::CursorVisible = $true
                        Switch-Item $Rows[$MenuAt]
                        [Console]::CursorVisible = $false
                    } else {
                        Switch-Item $Rows[$MenuAt]
                    }
                }
            }
            if ($done) {
                & $write @()
                return $done
            }
        }
    } finally {
        [Console]::CursorVisible = $true
    }
}

# Which Discord something in the list is for.
function Get-Section([string]$Key) {
    if ($Key -like 'phoenix:*') { return 'phoenix' }
    if ($Key -like 'bd:*' -or $Key -eq 'theme:BetterDiscord') { return 'bd' }
    return 'vencord' # Vesktop too: it takes the same plugins
}

# The menu: first which Discord, then a screen with what there is for each one picked. Returns what
# Select-Items does, or 'small' when the window has too few lines for it.
function Select-ByMenu($Items, [bool]$NewVencord) {
    $vencord = if ($NewVencord) { 'Vencord - not here yet, so it is downloaded and built from its source. That needs Git and Node.js' } elseif ($Items | Where-Object { $_.Key -eq 'theme:Vesktop' }) { 'Vencord and Vesktop' } else { 'Vencord' }
    $sections = foreach ($section in @(
            @('phoenix', 'Sunbird, for Discord Phoenix', 'github.com/sunbird-tools/sunbird'),
            @('vencord', $vencord, 'vencord.dev'),
            @('bd', 'BetterDiscord', 'betterdiscord.app'))) {
        $has = @($Items | Where-Object { (Get-Section $_.Key) -eq $section[0] })
        $text = $section[1]
        if (-not $has) { $text = "$text - not on this PC. Get it from $($section[2]) first" }
        # something risky is only on this early when an option asked for it
        $on = [bool]($has | Where-Object { $_.On -and $_.Key -in $RiskyPicks })
        [pscustomobject]@{ Key = $section[0]; Text = $text; On = $on; Group = $null; Dead = -not $has; Items = $has }
    }
    $all = if ($Items | Where-Object { $_.Key -in $RiskyPicks }) { 'A = all but the risky ones' } else { 'A = all' }
    $pages = @()
    $page = -1
    $at = 0
    while ($true) {
        if ($page -lt 0) {
            $answer = Show-Menu 'Which Discord do you want to set up?' $sections @(
                'Up/Down = move, Enter = next, Q = quit',
                'More than one: tick them with Space first.') $at
            $at = $MenuAt
            if ($answer -eq 'back') { $answer = 'quit' }
            $pages = @($sections | Where-Object { $_.On })
            if (-not $pages) { $pages = @($sections[$at]) }
        } else {
            $now = $pages[$page]
            $title = $now.Text
            if ($pages.Count -gt 1) { $title += " ($($page + 1) of $($pages.Count))" }
            $enter = if ($page -eq $pages.Count - 1) { 'Enter = install' } else { 'Enter = next' }
            $answer = Show-Menu $title $now.Items @(
                "Up/Down = move, Space = tick, $all, N = none",
                "$enter, Left = back, Q = quit",
                'What is not ticked is left as it is; nothing is removed.')
        }
        if ($answer -in 'quit', 'small') { return $answer }
        if ($answer -eq 'back') { $page--; continue }
        $page++
        if ($page -ge $pages.Count) { break }
    }
    foreach ($item in $Items) { if ((Get-Section $item.Key) -notin $pages.Key) { $item.On = $false } }
    foreach ($now in $pages) {
        $names = @($now.Items | Where-Object { $_.On } | ForEach-Object { ($_.Text -split '[:,]')[0] })
        if ($names) { Info "$($now.Text): $($names -join ', ')" }
    }
    return 'install'
}

# Shows everything as one list and lets the ticks be changed by number, for a window that can't show the menu.
# Returns 'install', 'quit', or 'nobody' when there is no keyboard to ask.
function Select-Items($Items) {
    $all = 'a = everything'
    if ($Items | Where-Object { $_.Key -in $RiskyPicks }) { $all = 'a = everything but the risky ones' }
    while ($true) {
        Step 'What do you want to install?'
        $group = $null
        for ($i = 0; $i -lt $Items.Count; $i++) {
            $item = $Items[$i]
            if ($item.Group -ne $group) { $group = $item.Group; Write-Host "`n  $group" -ForegroundColor White }
            $tick = if ($item.On) { 'x' } else { ' ' }
            Write-Host ('  {0,3}  [{1}] {2}' -f ($i + 1), $tick, $item.Text)
        }
        Write-Host ''
        Info 'What is not ticked is left as it is; nothing is removed.'
        Info "Type numbers to tick or untick (like 2 4), $all, n = nothing, q = quit."
        try { $answer = Read-Host '  Press Enter to install what is ticked' } catch { return 'nobody' }
        if ($null -eq $answer) { return 'nobody' }
        $words = @($answer.Trim().ToLowerInvariant() -split '[\s,;]+' | Where-Object { $_ })
        if (-not $words) { return 'install' }
        foreach ($word in $words) {
            if ($word -eq 'q') { return 'quit' }
            if ($word -eq 'a') { foreach ($item in $Items) { if ($item.Key -notin $RiskyPicks) { $item.On = $true } }; continue }
            if ($word -eq 'n') { foreach ($item in $Items) { $item.On = $false }; continue }
            if ($word -notmatch '^\d{1,3}$' -or [int]$word -lt 1 -or [int]$word -gt $Items.Count) {
                Warn "'$word' is not in the list."
                continue
            }
            Switch-Item $Items[[int]$word - 1]
        }
    }
}

function Uninstall-All([string]$Source) {
    Step 'Removing discord-rice'
    Uninstall-Phoenix $Source @(Get-SunbirdHomes)
    if ($Phoenix) { return }
    foreach ($mod in Get-Mods) {
        $files = @((Join-Path $mod.Dir "themes\$ThemeFile"), (Join-Path $mod.Dir "themes\$ThemeFile.bak"))
        if ($mod.Name -eq 'BetterDiscord') {
            foreach ($plugin in Get-ChildItem (Join-Path $Source 'betterdiscord') -Filter '*.plugin.js') {
                $name = $plugin.BaseName -replace '\.plugin$', ''
                $files += (Join-Path $mod.Dir "plugins\$($plugin.Name)"), (Join-Path $mod.Dir "plugins\$($plugin.Name).bak"), (Join-Path $mod.Dir "plugins\$name.config.json")
            }
        } else {
            $files += (Join-Path $mod.Dir 'discord-rice-updater.json')
        }
        foreach ($file in $files) {
            if (Test-Path $file) { Remove-Item $file -Force; Info "removed $file" }
        }
    }

    $dir = $VencordDir
    if (-not $dir) { $dir = Find-VencordInUse }
    if (-not $dir) { $dir = Join-Path $HOME 'Vencord' }
    if (-not (Test-VencordSource $dir)) { return }
    $removed = $false
    foreach ($plugin in Get-ChildItem (Join-Path $Source 'vencord-plugins') -Directory) {
        $target = Join-Path $dir "src\userplugins\$($plugin.Name)"
        if (Test-Path $target) { Remove-Item $target -Recurse -Force; Info "removed $target"; $removed = $true }
    }
    if ($removed -and (Have node) -and (Test-Path (Join-Path $dir 'node_modules'))) {
        Info 'Building Vencord without the plugins ...'
        Build-Vencord $dir
        Info 'Restart Discord to finish.'
    }
    $orionDir = Find-Orion (Join-Path $dir 'src\userplugins')
    if ($orionDir) { Info "Orion ($orionDir) is somebody else's plugin and stays. Delete that folder to remove it." }
}

try {
    Write-Host 'discord-rice installer' -ForegroundColor White
    if ($Uninstall) {
        Uninstall-All (Get-Source)
        return
    }

    $sunbirds = @(Get-SunbirdHomes)
    if ($Phoenix -and -not $sunbirds) {
        Warn 'Found no Sunbird on this PC, so nothing was installed.'
        Info 'Install it first (https://github.com/sunbird-tools/sunbird#install), start Discord through it once,'
        Info 'and run this again.'
        return
    }
    $mods = @()
    if (-not $Phoenix) { $mods = @(Get-Mods) }
    # Plain Discord with no mod yet: this script can bring Vencord itself, as the build the plugins need. Not
    # where there is Sunbird, unless asked for: Vencord doesn't load in Phoenix
    $newVencord = -not $mods -and -not $Phoenix -and -not $ThemeOnly -and ($Plugins -or -not $sunbirds)

    $items = @(Get-Items $sunbirds $mods $newVencord)
    $answer = 'install'
    if (-not ($ThemeOnly -or $Plugins -or $Phoenix)) {
        if ($newVencord) { Write-Host ''; Info 'Found no Vencord, Vesktop, BetterDiscord or Sunbird on this PC. This script can set Vencord up for you.' }
        $answer = 'small'
        if (Test-Menu) { $answer = Select-ByMenu $items $newVencord }
        if ($answer -eq 'small') { $answer = Select-Items $items }
        $script:Chosen = $answer -eq 'install'
        if ($answer -eq 'nobody') {
            # nobody to say yes: only copy files into the mods that are there
            foreach ($item in $items) {
                if ($newVencord -or $item.Key -like 'vencord:*' -or $item.Key -in @('orion', 'phoenix:shader', 'phoenix:quests', 'phoenix:updates')) { $item.On = $false }
            }
        }
    }
    if ($answer -ne 'quit') { $script:Picks = @($items | Where-Object { $_.On } | ForEach-Object { $_.Key }) }
    if (-not $Picks) {
        Write-Host ''
        Warn 'Nothing was installed.'
        if (-not $mods -and -not $sunbirds) {
            Info 'There is no Vencord, Vesktop or BetterDiscord here to put the theme in.'
            Info 'To set up Vencord with the theme and the plugins without being asked anything, run:'
            Info "  & ([scriptblock]::Create((irm https://raw.githubusercontent.com/$Repo/main/install.ps1))) -Plugins -InstallTools"
            Info 'Or install a mod yourself first (https://vencord.dev or https://betterdiscord.app) and run this again.'
            Info 'For Discord Phoenix that mod is Sunbird: https://github.com/sunbird-tools/sunbird#install'
        }
        return
    }
    if ((Test-Picked 'phoenix:plugin') -and -not (Test-Picked 'phoenix:theme') -and
        ($sunbirds | Where-Object { -not (Test-Path (Join-Path $_ "themes\$ThemeFile")) })) {
        Info 'The Phoenix plugin shows its look through the theme file, so that comes with it.'
        $script:Picks += 'phoenix:theme'
    }

    if (($QuestSwitches.Keys | Where-Object { Test-Picked $_ }) -and -not (Test-Picked 'phoenix:quests')) { $script:Picks += 'phoenix:quests' }

    $source = Get-Source
    if ($sunbirds) { Install-Phoenix $source $sunbirds }
    if ($newVencord) {
        # Vencord is about to be set up from source; its data folder is where the theme goes
        $mods = @([pscustomobject]@{ Name = 'Vencord'; Dir = (Join-Path $env:APPDATA 'Vencord') })
    }
    Install-Theme $source $mods
    if ($newVencord -or (Test-Picked 'orion') -or ($Picks -like 'vencord:*')) { Install-Plugins $source }
    $vencord = $script:BuiltDir

    Step 'Done'
    if ($vencord) {
        Info 'Fully restart Discord (quit it from the icon next to the clock, then start it again).'
        if (Test-Picked 'vencord:discordRice') { Info 'The plugins are on by default; the rice bowl button in the channel header opens the settings.' }
        if (Test-Picked 'vencord:riceUpdater.desktop') {
            Info 'RiceUpdater keeps the theme file and the plugins up to date from GitHub from now on. A plugin you'
            Info 'left out stays out.'
        }
        if ($script:OrionState -eq 'added' -or $script:OrionState -eq 'updated') {
            Info 'Orion: turn on OrionQuests under Settings > Vencord > Plugins. RiceUpdater leaves it alone;'
            Info 'run this installer again with -Orion to update it.'
        }
    }
    if ($newVencord -and -not $vencord) {
        Warn 'Vencord was not set up, so Discord looks the same as before. See the messages above, then run this again.'
    } elseif ((Test-Picked 'theme:Vencord') -or (Test-Picked 'theme:Vesktop')) {
        Info 'Vencord: turn the theme on under Settings > Vencord > Themes > discord-rice.'
        if (-not $vencord) {
            Info 'Without the plugins the theme file does not update itself. For that, use the online link'
            Info 'from the README instead of the file, or run this again with -Plugins.'
        }
    }
    if (Test-Picked 'theme:BetterDiscord') { Info 'BetterDiscord: turn on discord-rice under Settings > Themes.' }
    if ($Picks -like 'bd:*') { Info 'BetterDiscord: turn on the plugins you picked under Settings > Plugins.' }
    if (Test-Picked 'bd:DiscordRiceUpdater') { Info 'DiscordRiceUpdater is the one that keeps the theme and the others up to date.' }
    Show-PhoenixHelp
} finally {
    if ($TempDir -and (Test-Path $TempDir)) { Remove-Item $TempDir -Recurse -Force -ErrorAction SilentlyContinue }
}
